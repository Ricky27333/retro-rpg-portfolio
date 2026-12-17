"""Dedicated pytest suite for interactive & persistence endpoints in app/main.py."""

from __future__ import annotations

from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.main import VALID_ZONES, app

EXPECTED_CORRECT_INDICES = {
    "Python": 0,
    "C / Embedded": 1,
    "DBMS / SQL": 2,
}


@pytest.fixture()
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    """Create an isolated TestClient backed by a temporary SQLite database."""
    db_file = tmp_path / "test_interactive.db"
    monkeypatch.setenv("PORTFOLIO_DB_PATH", str(db_file))

    with TestClient(app) as test_client:
        yield test_client


# ---------------------------------------------------------------------------
# 1. Messages endpoints: POST /api/messages & GET /api/messages
# ---------------------------------------------------------------------------


@pytest.mark.parametrize(
    "payload",
    [
        # Invalid email formats
        {
            "sender_name": "Alice",
            "sender_email": "not-an-email",
            "subject": "Hello",
            "body": "Valid message body.",
        },
        {
            "sender_name": "Alice",
            "sender_email": "alice@invalid",
            "subject": "Hello",
            "body": "Valid message body.",
        },
        {
            "sender_name": "Alice",
            "sender_email": "a@b",
            "subject": "Hello",
            "body": "Valid message body.",
        },
        # Short body (< 5 chars)
        {
            "sender_name": "Alice",
            "sender_email": "alice@example.com",
            "subject": "Hello",
            "body": "Hi",
        },
        # Blank subject (whitespace-only and empty)
        {
            "sender_name": "Alice",
            "sender_email": "alice@example.com",
            "subject": "   ",
            "body": "Valid message body.",
        },
        {
            "sender_name": "Alice",
            "sender_email": "alice@example.com",
            "subject": "",
            "body": "Valid message body.",
        },
    ],
)
def test_create_message_validation_errors(client: TestClient, payload: dict):
    res = client.post("/api/messages", json=payload)
    assert res.status_code == 422


def test_create_message_success_and_no_email_leak(client: TestClient):
    secret_email = "recruiter.secret@example.com"
    res = client.post(
        "/api/messages",
        json={
            "sender_name": "  Jane Doe  ",
            "sender_email": f"  {secret_email}  ",
            "subject": "  Internship Opportunity  ",
            "body": "  Impressed by your AgriNeX project!  ",
        },
    )
    assert res.status_code == 201
    created = res.json()
    assert isinstance(created["id"], int)
    assert created["sender_name"] == "Jane Doe"
    assert created["subject"] == "Internship Opportunity"
    assert created["body"] == "Impressed by your AgriNeX project!"
    assert created["quest_type"] == "Hiring / Internship"
    assert "created_at" in created and created["created_at"]
    assert "sender_email" not in created
    assert secret_email not in res.text

    listed = client.get("/api/messages")
    assert listed.status_code == 200
    items = listed.json()
    assert len(items) == 1
    assert items[0]["id"] == created["id"]
    assert "sender_email" not in items[0]
    assert secret_email not in listed.text


def test_list_messages_ordering_newest_first_and_limit_clamping(client: TestClient):
    total_created = 55
    for idx in range(1, total_created + 1):
        res = client.post(
            "/api/messages",
            json={
                "sender_name": f"Visitor {idx}",
                "sender_email": f"visitor{idx}@example.com",
                "subject": f"Quest #{idx}",
                "body": f"Message body number {idx} from guild visitor.",
                "quest_type": "Collaboration",
            },
        )
        assert res.status_code == 201

    # Default limit is 12, newest first
    default_res = client.get("/api/messages")
    assert default_res.status_code == 200
    default_items = default_res.json()
    assert len(default_items) == 12
    assert [m["subject"] for m in default_items] == [
        f"Quest #{i}" for i in range(55, 43, -1)
    ]
    assert [m["id"] for m in default_items] == sorted(
        [m["id"] for m in default_items], reverse=True
    )
    for item in default_items:
        assert "sender_email" not in item

    # Lower bound clamping: limit <= 0 clamps to 1
    for low_limit in (0, -10):
        low_res = client.get(f"/api/messages?limit={low_limit}")
        assert low_res.status_code == 200
        low_items = low_res.json()
        assert len(low_items) == 1
        assert low_items[0]["subject"] == "Quest #55"

    # Explicit in-range limit
    mid_res = client.get("/api/messages?limit=5")
    assert mid_res.status_code == 200
    mid_items = mid_res.json()
    assert len(mid_items) == 5
    assert [m["subject"] for m in mid_items] == [
        "Quest #55",
        "Quest #54",
        "Quest #53",
        "Quest #52",
        "Quest #51",
    ]

    # Upper bound clamping: limit > 50 clamps to 50
    high_res = client.get("/api/messages?limit=200")
    assert high_res.status_code == 200
    high_items = high_res.json()
    assert len(high_items) == 50
    assert high_items[0]["subject"] == "Quest #55"
    assert high_items[-1]["subject"] == "Quest #6"
    for item in high_items:
        assert "sender_email" not in item
    assert "@example.com" not in high_res.text


# ---------------------------------------------------------------------------
# 2. Progress endpoints: GET /api/progress/{session_id} & POST /api/progress
# ---------------------------------------------------------------------------


def test_progress_initial_discovery_revisit_and_invalid_zone(client: TestClient):
    session_id = "explorer_01"

    # Initial state has 0 XP and total_xp_possible == 1650
    init_res = client.get(f"/api/progress/{session_id}")
    assert init_res.status_code == 200
    init_data = init_res.json()
    assert init_data["session_id"] == session_id
    assert init_data["xp"] == 0
    assert init_data["discovered_zones"] == []
    assert init_data["quiz_solved_ids"] == []
    assert init_data["total_zones"] == len(VALID_ZONES) == 9
    assert init_data["total_xp_possible"] == 1650

    # Discover multiple valid zones -> 150 XP per unique zone
    chosen_zones = ["town_square", "agrinex_tower", "iot_lab", "radar_station"]
    for idx, zone in enumerate(chosen_zones, start=1):
        res = client.post(
            "/api/progress",
            json={"session_id": session_id, "zone_id": zone},
        )
        assert res.status_code == 200
        data = res.json()
        assert data["xp"] == idx * 150
        assert data["discovered_zones"] == chosen_zones[:idx]
        assert data["total_xp_possible"] == 1650

    # Revisiting an already discovered zone awards no duplicate XP
    revisit_res = client.post(
        "/api/progress",
        json={"session_id": session_id, "zone_id": "agrinex_tower"},
    )
    assert revisit_res.status_code == 200
    revisit_data = revisit_res.json()
    assert revisit_data["xp"] == 600
    assert revisit_data["discovered_zones"] == chosen_zones
    assert revisit_data["total_xp_possible"] == 1650

    # Invalid zone_id returns 400 and does not alter stored progress
    bad_res = client.post(
        "/api/progress",
        json={"session_id": session_id, "zone_id": "nonexistent_dungeon"},
    )
    assert bad_res.status_code == 400

    # Verify persisted state via GET and isolation for another session
    after_res = client.get(f"/api/progress/{session_id}")
    assert after_res.status_code == 200
    assert after_res.json()["xp"] == 600
    assert after_res.json()["discovered_zones"] == chosen_zones

    other_res = client.get("/api/progress/fresh_visitor")
    assert other_res.status_code == 200
    assert other_res.json()["xp"] == 0
    assert other_res.json()["discovered_zones"] == []


# ---------------------------------------------------------------------------
# 3. Quiz endpoint: POST /api/quiz/answer & full 1650 XP completion
# ---------------------------------------------------------------------------


def test_quiz_answer_scoring_repeat_and_validation(client: TestClient):
    session_id = "quiz_challenger"
    questions = client.get("/api/quiz").json()
    assert len(questions) == 3

    first_q = questions[0]
    first_id = first_q["id"]
    correct_idx = EXPECTED_CORRECT_INDICES[first_q["topic"]]
    wrong_idx = (correct_idx + 1) % len(first_q["options"])

    # Wrong answer: correct == False, xp_awarded == 0
    wrong_res = client.post(
        "/api/quiz/answer",
        json={
            "session_id": session_id,
            "question_id": first_id,
            "selected_index": wrong_idx,
        },
    )
    assert wrong_res.status_code == 200
    wrong_data = wrong_res.json()
    assert wrong_data["correct"] is False
    assert wrong_data["xp_awarded"] == 0
    assert wrong_data["total_xp"] == 0
    assert wrong_data["quiz_solved_ids"] == []
    assert wrong_data["explanation"]

    # Right answer: correct == True, xp_awarded == 100
    right_res = client.post(
        "/api/quiz/answer",
        json={
            "session_id": session_id,
            "question_id": first_id,
            "selected_index": correct_idx,
        },
    )
    assert right_res.status_code == 200
    right_data = right_res.json()
    assert right_data["correct"] is True
    assert right_data["xp_awarded"] == 100
    assert right_data["total_xp"] == 100
    assert right_data["quiz_solved_ids"] == [first_id]
    assert right_data["explanation"]

    # Re-answering same solved question (correctly or wrongly) keeps XP constant
    repeat_right = client.post(
        "/api/quiz/answer",
        json={
            "session_id": session_id,
            "question_id": first_id,
            "selected_index": correct_idx,
        },
    )
    assert repeat_right.status_code == 200
    assert repeat_right.json()["correct"] is True
    assert repeat_right.json()["xp_awarded"] == 0
    assert repeat_right.json()["total_xp"] == 100
    assert repeat_right.json()["quiz_solved_ids"] == [first_id]

    repeat_wrong = client.post(
        "/api/quiz/answer",
        json={
            "session_id": session_id,
            "question_id": first_id,
            "selected_index": wrong_idx,
        },
    )
    assert repeat_wrong.status_code == 200
    assert repeat_wrong.json()["correct"] is False
    assert repeat_wrong.json()["xp_awarded"] == 0
    assert repeat_wrong.json()["total_xp"] == 100
    assert repeat_wrong.json()["quiz_solved_ids"] == [first_id]

    # Invalid question_id -> 404
    missing_q = client.post(
        "/api/quiz/answer",
        json={
            "session_id": session_id,
            "question_id": 99999,
            "selected_index": 0,
        },
    )
    assert missing_q.status_code == 404

    # Out-of-range selected_index -> 400
    oob_index = client.post(
        "/api/quiz/answer",
        json={
            "session_id": session_id,
            "question_id": first_id,
            "selected_index": len(first_q["options"]),
        },
    )
    assert oob_index.status_code == 400

    # Schema validation errors -> 422
    invalid_payloads = [
        {"session_id": session_id, "question_id": 0, "selected_index": 0},
        {"session_id": session_id, "question_id": first_id, "selected_index": -1},
        {"session_id": "ab", "question_id": first_id, "selected_index": 0},
    ]
    for bad_payload in invalid_payloads:
        res = client.post("/api/quiz/answer", json=bad_payload)
        assert res.status_code == 422


def test_full_completion_all_zones_and_all_quizzes_equals_1650_xp(client: TestClient):
    session_id = "completionist"
    questions = client.get("/api/quiz").json()
    assert len(questions) == 3
    assert len(VALID_ZONES) == 9

    # Discover all 9 zones -> 9 * 150 = 1350 XP
    for idx, zone in enumerate(VALID_ZONES, start=1):
        res = client.post(
            "/api/progress",
            json={"session_id": session_id, "zone_id": zone},
        )
        assert res.status_code == 200
        assert res.json()["xp"] == idx * 150

    # Solve all 3 quiz questions -> + 3 * 100 = 1650 XP
    for idx, q in enumerate(questions, start=1):
        correct_idx = EXPECTED_CORRECT_INDICES[q["topic"]]
        res = client.post(
            "/api/quiz/answer",
            json={
                "session_id": session_id,
                "question_id": q["id"],
                "selected_index": correct_idx,
            },
        )
        assert res.status_code == 200
        data = res.json()
        assert data["correct"] is True
        assert data["xp_awarded"] == 100
        assert data["total_xp"] == 1350 + idx * 100

    progress_res = client.get(f"/api/progress/{session_id}")
    assert progress_res.status_code == 200
    progress = progress_res.json()
    assert progress["xp"] == 1650
    assert progress["total_xp_possible"] == 1650
    assert progress["discovered_zones"] == list(VALID_ZONES)
    assert progress["quiz_solved_ids"] == [q["id"] for q in questions]
