"""Dedicated pytest suite for the read and portfolio API endpoints in app/main.py."""

from __future__ import annotations

from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.schemas import PortfolioBundleOut, ProjectOut, QuizQuestionOut

SEEDED_PROJECTS = [
    ("aiot-vertical-farming", "AIoT Vertical Farming (AgriNeX)", "agrinex_tower"),
    ("indoor-air-quality-monitoring", "Indoor Air Quality Monitoring", "iot_lab"),
    ("arduino-radar-detection", "Arduino-Based Radar Detection", "radar_station"),
    ("freelance-cafe-website", "Freelance Cafe Website", "freelance_cafe"),
]


@pytest.fixture()
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    """Create an isolated TestClient backed by a temporary SQLite database."""
    db_file = tmp_path / "test_api_portfolio.db"
    monkeypatch.setenv("PORTFOLIO_DB_PATH", str(db_file))

    from app.main import app

    with TestClient(app) as test_client:
        assert db_file.exists()
        yield test_client


def test_health_endpoint(client: TestClient) -> None:
    """GET /api/health returns 200, status=='ok', and projects_loaded==4."""
    response = client.get("/api/health")
    assert response.status_code == 200

    payload = response.json()
    assert payload["status"] == "ok"
    assert payload["projects_loaded"] == 4
    assert isinstance(payload["projects_loaded"], int)


def test_portfolio_endpoint_structure_and_data(client: TestClient) -> None:
    """GET /api/portfolio returns valid profile, projects, skills, quests, and achievements."""
    response = client.get("/api/portfolio")
    assert response.status_code == 200

    payload = response.json()
    assert set(payload.keys()) == {
        "profile",
        "projects",
        "skills",
        "quests",
        "achievements",
    }

    # Validate full payload against the Pydantic response schema
    bundle = PortfolioBundleOut.model_validate(payload)

    # Profile checks
    profile = payload["profile"]
    assert set(profile.keys()) == {
        "name",
        "title",
        "email",
        "phone",
        "summary",
        "bytexl_score",
        "bytexl_rank",
        "github_url",
        "linkedin_url",
        "bytexl_url",
    }
    assert profile["name"] == "Konduri Sumiyonu"
    assert isinstance(profile["bytexl_score"], int)
    assert profile["bytexl_score"] > 0
    assert bundle.profile.bytexl_rank == "Rank 7 in QIS"
    for field in ("title", "email", "phone", "summary", "github_url", "linkedin_url", "bytexl_url"):
        assert isinstance(profile[field], str) and profile[field].strip()

    # Projects checks
    projects = payload["projects"]
    assert len(projects) == 4
    assert [p["slug"] for p in projects] == [slug for slug, _, _ in SEEDED_PROJECTS]
    for project in projects:
        assert set(project.keys()) == {
            "id",
            "slug",
            "title",
            "category",
            "period",
            "tech_stack",
            "live_url",
            "summary",
            "highlights",
            "zone_id",
        }
        assert isinstance(project["id"], int)
        assert isinstance(project["tech_stack"], list) and len(project["tech_stack"]) > 0
        assert isinstance(project["highlights"], list) and len(project["highlights"]) > 0

    # Skills checks
    skills = payload["skills"]
    assert len(skills) == 8
    for skill in skills:
        assert set(skill.keys()) == {
            "id",
            "name",
            "category",
            "rarity",
            "verified_on",
            "description",
            "icon_key",
            "level",
        }
        assert isinstance(skill["id"], int)
        assert isinstance(skill["level"], int) and 1 <= skill["level"] <= 100
        assert skill["name"].strip()
        assert skill["category"].strip()
        assert skill["rarity"].strip()

    # Quests checks
    quests = payload["quests"]
    assert len(quests) == 6
    for quest in quests:
        assert set(quest.keys()) == {
            "id",
            "title",
            "organization",
            "quest_type",
            "period",
            "location",
            "description",
            "rewards",
        }
        assert isinstance(quest["id"], int)
        assert isinstance(quest["rewards"], list) and len(quest["rewards"]) > 0
        assert quest["title"].strip()
        assert quest["organization"].strip()

    # Achievements checks
    achievements = payload["achievements"]
    assert len(achievements) == 4
    for achievement in achievements:
        assert set(achievement.keys()) == {
            "id",
            "title",
            "event_name",
            "rank_label",
            "icon_key",
        }
        assert isinstance(achievement["id"], int)
        assert achievement["title"].strip()
        assert achievement["event_name"].strip()
        assert achievement["rank_label"].strip()
        assert achievement["icon_key"].strip()


@pytest.mark.parametrize("slug,expected_title,expected_zone", SEEDED_PROJECTS)
def test_project_detail_seeded_slugs(
    client: TestClient,
    slug: str,
    expected_title: str,
    expected_zone: str,
) -> None:
    """GET /api/projects/{slug} returns 200 and non-empty tech_stack & highlights for every seeded slug."""
    response = client.get(f"/api/projects/{slug}")
    assert response.status_code == 200

    payload = response.json()
    project = ProjectOut.model_validate(payload)

    assert project.slug == slug
    assert project.title == expected_title
    assert project.zone_id == expected_zone
    assert project.summary.strip()
    assert project.category.strip()
    assert project.period.strip()
    assert len(project.tech_stack) > 0
    assert all(isinstance(item, str) and item.strip() for item in project.tech_stack)
    assert len(project.highlights) > 0
    assert all(isinstance(item, str) and item.strip() for item in project.highlights)


@pytest.mark.parametrize(
    "unknown_slug",
    [
        "unknown-project",
        "non-existent-slug",
        "agrinex",
    ],
)
def test_project_detail_unknown_slug_returns_404(
    client: TestClient,
    unknown_slug: str,
) -> None:
    """GET /api/projects/{slug} returns 404 for unknown slugs."""
    response = client.get(f"/api/projects/{unknown_slug}")
    assert response.status_code == 404
    payload = response.json()
    assert "detail" in payload
    assert unknown_slug in payload["detail"]


def test_quiz_listing_returns_three_questions_without_answers(client: TestClient) -> None:
    """GET /api/quiz returns 3 questions with >=3 options and never exposes correct_index or explanation."""
    response = client.get("/api/quiz")
    assert response.status_code == 200

    questions = response.json()
    assert isinstance(questions, list)
    assert len(questions) == 3

    expected_topics = {"Python", "C / Embedded", "DBMS / SQL"}
    seen_topics = set()

    for q in questions:
        assert "correct_index" not in q
        assert "explanation" not in q
        assert set(q.keys()) == {"id", "topic", "question", "options"}

        validated = QuizQuestionOut.model_validate(q)
        assert isinstance(validated.id, int) and validated.id >= 1
        assert validated.topic.strip()
        assert validated.question.strip()
        assert len(validated.options) >= 3
        assert all(isinstance(opt, str) and opt.strip() for opt in validated.options)
        seen_topics.add(validated.topic)

    assert seen_topics == expected_topics
