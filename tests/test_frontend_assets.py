"""Pytest suite verifying frontend static assets, HTML DOM contracts, JS syntax, and FastAPI wiring."""

from __future__ import annotations

import shutil
import subprocess
from html.parser import HTMLParser
from pathlib import Path
from typing import Dict, List, Set, Tuple

import pytest
from fastapi.testclient import TestClient

ROOT_DIR = Path(__file__).resolve().parent.parent
STATIC_DIR = ROOT_DIR / "static"
INDEX_HTML = STATIC_DIR / "index.html"

JS_FILES = (
    "audio.js",
    "sprites.js",
    "minigames.js",
    "game.js",
)

STATIC_ASSET_ENDPOINTS: List[Tuple[str, str]] = [
    ("/", "text/html"),
    ("/static/css/style.css", "text/css"),
    ("/static/js/audio.js", "javascript"),
    ("/static/js/sprites.js", "javascript"),
    ("/static/js/minigames.js", "javascript"),
    ("/static/js/game.js", "javascript"),
]

CRITICAL_INTERACTIVE_IDS: Tuple[str, ...] = (
    "gameCanvas",
    "welcomeOverlay",
    "btnMap",
    "btnWelcome",
    "btnAudio",
    "btnCrt",
    "xpFill",
    "xpText",
    "zoneBannerText",
    "nextObjectiveHint",
    "fastTravelBar",
    "dialogueBox",
    "dialogueInspectBtn",
    "dialogueHintBtn",
    "dialogueMiniAppBtn",
    "modalBackdrop",
    "backendStatus",
)

SUPPORTING_DOM_IDS: Tuple[str, ...] = (
    "heroAvatar",
    "hudHeroName",
    "hudByteXl",
    "hudHeroTitle",
    "zoneBanner",
    "welcomeStartBtn",
    "welcomeResumeBtn",
    "dialogueSpeaker",
    "dialogueText",
    "dialogueCloseBtn",
    "touchInteractBtn",
    "modalTitle",
    "modalBody",
    "modalCloseBtn",
)


class _FrontendHTMLParser(HTMLParser):
    """Lightweight HTML parser extracting element IDs, static asset refs, and zone chips."""

    def __init__(self) -> None:
        super().__init__()
        self.ids: List[str] = []
        self.script_srcs: List[str] = []
        self.link_hrefs: List[str] = []
        self.data_zones: List[str] = []
        self.data_modals: List[str] = []

    def handle_starttag(self, tag: str, attrs: List[Tuple[str, str | None]]) -> None:
        attr_map: Dict[str, str] = {k: v for k, v in attrs if v is not None}
        if "id" in attr_map:
            self.ids.append(attr_map["id"])
        if tag == "script" and "src" in attr_map:
            self.script_srcs.append(attr_map["src"])
        if tag == "link" and "href" in attr_map:
            self.link_hrefs.append(attr_map["href"])
        if "data-zone" in attr_map:
            self.data_zones.append(attr_map["data-zone"])
        if "data-modal" in attr_map:
            self.data_modals.append(attr_map["data-modal"])


def _parse_index_html() -> _FrontendHTMLParser:
    """Parse static/index.html and return the populated HTML parser."""
    assert INDEX_HTML.is_file(), f"Missing {INDEX_HTML}"
    parser = _FrontendHTMLParser()
    parser.feed(INDEX_HTML.read_text(encoding="utf-8"))
    parser.close()
    return parser


@pytest.fixture()
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    """Create a FastAPI TestClient backed by an isolated temporary SQLite database."""
    monkeypatch.setenv("PORTFOLIO_DB_PATH", str(tmp_path / "test_frontend.db"))
    from app.main import app

    with TestClient(app) as test_client:
        yield test_client


@pytest.mark.parametrize(("endpoint", "expected_content_type"), STATIC_ASSET_ENDPOINTS)
def test_frontend_routes_return_200_and_non_empty_body(
    client: TestClient, endpoint: str, expected_content_type: str
) -> None:
    """Verify / and all static CSS/JS routes return HTTP 200 with non-empty bodies."""
    response = client.get(endpoint)
    assert response.status_code == 200
    assert len(response.content) > 0
    assert response.text.strip() != ""
    content_type = response.headers.get("content-type", "").lower()
    assert expected_content_type in content_type


def test_root_serves_exact_index_html(client: TestClient) -> None:
    """Verify GET / serves the exact static/index.html file."""
    response = client.get("/")
    assert response.status_code == 200
    assert response.content == INDEX_HTML.read_bytes()


def test_missing_static_asset_returns_404(client: TestClient) -> None:
    """Verify FastAPI static mount returns 404 for nonexistent assets."""
    response = client.get("/static/js/does_not_exist.js")
    assert response.status_code == 404


def test_index_html_contains_unique_critical_interactive_ids() -> None:
    """Parse static/index.html and verify all critical and supporting DOM IDs exist uniquely."""
    parsed = _parse_index_html()
    id_counts: Dict[str, int] = {}
    for element_id in parsed.ids:
        id_counts[element_id] = id_counts.get(element_id, 0) + 1

    duplicates = {k: v for k, v in id_counts.items() if v > 1}
    assert not duplicates, f"Duplicate DOM IDs found in index.html: {duplicates}"

    present_ids: Set[str] = set(parsed.ids)
    missing_critical = [eid for eid in CRITICAL_INTERACTIVE_IDS if eid not in present_ids]
    assert not missing_critical, f"Missing critical interactive IDs: {missing_critical}"

    missing_supporting = [eid for eid in SUPPORTING_DOM_IDS if eid not in present_ids]
    assert not missing_supporting, f"Missing supporting DOM IDs: {missing_supporting}"


def test_all_static_scripts_and_links_exist_on_disk_and_serve_200(
    client: TestClient,
) -> None:
    """Verify every /static/... script src and link href in index.html exists and is served."""
    parsed = _parse_index_html()

    static_scripts = [src for src in parsed.script_srcs if src.startswith("/static/")]
    static_links = [href for href in parsed.link_hrefs if href.startswith("/static/")]

    assert static_scripts == [f"/static/js/{name}" for name in JS_FILES]
    assert "/static/css/style.css" in static_links

    for asset_url in static_scripts + static_links:
        rel_path = asset_url.removeprefix("/static/")
        disk_path = STATIC_DIR / rel_path
        assert disk_path.is_file(), f"Referenced static asset missing on disk: {disk_path}"
        assert disk_path.stat().st_size > 0, f"Referenced static asset is empty: {disk_path}"

        res = client.get(asset_url)
        assert res.status_code == 200, f"Failed to serve {asset_url}"
        assert res.content == disk_path.read_bytes()


@pytest.mark.parametrize("js_filename", JS_FILES)
def test_js_files_pass_node_syntax_check(js_filename: str) -> None:
    """Run `node --check` on each frontend JS file to verify valid JavaScript syntax."""
    node_exe = shutil.which("node")
    if not node_exe:
        pytest.skip("Node.js executable not found in PATH; skipping JS syntax check.")

    js_path = STATIC_DIR / "js" / js_filename
    assert js_path.is_file(), f"Missing JS file: {js_path}"

    proc = subprocess.run(
        [node_exe, "--check", str(js_path)],
        capture_output=True,
        text=True,
        check=False,
    )
    assert proc.returncode == 0, (
        f"Syntax check failed for {js_filename}:\nSTDOUT: {proc.stdout}\nSTDERR: {proc.stderr}"
    )


def test_fast_travel_zones_and_xp_constants_match_backend(client: TestClient) -> None:
    """Verify frontend fast-travel zone chips and XP contract match FastAPI backend config."""
    from app.main import TOTAL_XP_POSSIBLE, VALID_ZONES

    parsed = _parse_index_html()
    assert set(parsed.data_zones) == set(VALID_ZONES)
    assert len(parsed.data_zones) == len(VALID_ZONES)

    html_text = INDEX_HTML.read_text(encoding="utf-8")
    assert f"0 / {TOTAL_XP_POSSIBLE} (0/{len(VALID_ZONES)})" in html_text

    # Verify each fast-travel zone chip can be posted to /api/progress
    session_id = "frontend_wiring_hero"
    for zone_id in parsed.data_zones:
        res = client.post(
            "/api/progress",
            json={"session_id": session_id, "zone_id": zone_id},
        )
        assert res.status_code == 200
        assert zone_id in res.json()["discovered_zones"]


def test_frontend_api_endpoints_are_wired(client: TestClient) -> None:
    """Verify the backend API routes invoked by game.js and minigames.js work end-to-end."""
    # Routes called on boot and gameplay in static/js/game.js and static/js/minigames.js
    assert client.get("/api/portfolio").status_code == 200
    assert client.get("/api/progress/frontend_test_session").status_code == 200
    assert client.get("/api/messages").status_code == 200

    quiz_res = client.get("/api/quiz")
    assert quiz_res.status_code == 200
    questions = quiz_res.json()
    assert len(questions) >= 1

    answer_res = client.post(
        "/api/quiz/answer",
        json={
            "session_id": "frontend_test_session",
            "question_id": questions[0]["id"],
            "selected_index": 0,
        },
    )
    assert answer_res.status_code == 200
    assert "total_xp" in answer_res.json()
