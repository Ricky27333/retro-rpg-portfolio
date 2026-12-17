"""Pytest suite for Konduri Sumiyonu's Retro 2D RPG Portfolio backend."""

from __future__ import annotations

import os
import sqlite3
from pathlib import Path

import pytest
from fastapi.testclient import TestClient


@pytest.fixture()
def client(tmp_path: Path):
    """Create a TestClient backed by an isolated temporary SQLite database."""
    db_file = tmp_path / "test_portfolio.db"
    os.environ["PORTFOLIO_DB_PATH"] = str(db_file)

    from app.main import app

    with TestClient(app) as test_client:
        yield test_client

    os.environ.pop("PORTFOLIO_DB_PATH", None)


def test_serves_rpg_frontend(client: TestClient):
    res = client.get("/")
    assert res.status_code == 200
    assert "KONDURI SUMIYONU" in res.text
    assert 'id="gameCanvas"' in res.text


def test_health_endpoint(client: TestClient):
    res = client.get("/api/health")
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "ok"
    assert data["projects_loaded"] == 4


def test_portfolio_bundle_contains_resume_data(client: TestClient):
    res = client.get("/api/portfolio")
    assert res.status_code == 200
    data = res.json()

    assert data["profile"]["name"] == "Konduri Sumiyonu"
    assert data["profile"]["bytexl_score"] == 6440
    assert data["profile"]["bytexl_rank"] == "Rank 7 in QIS"

    project_slugs = {p["slug"] for p in data["projects"]}
    assert project_slugs == {
        "aiot-vertical-farming",
        "indoor-air-quality-monitoring",
        "arduino-radar-detection",
        "freelance-cafe-website",
    }
    agrinex = next(p for p in data["projects"] if p["slug"] == "aiot-vertical-farming")
    assert agrinex["live_url"] == "https://agrinex.vercel.app/"

    assert len(data["skills"]) == 8
    assert len(data["quests"]) == 6
    assert len(data["achievements"]) == 4


def test_messages_create_and_list_hides_email(client: TestClient):
    bad = client.post(
        "/api/messages",
        json={
            "sender_name": "Recruiter",
            "sender_email": "not-an-email",
            "subject": "Hi",
            "body": "Hello there!",
        },
    )
    assert bad.status_code == 422

    created = client.post(
        "/api/messages",
        json={
            "sender_name": "Recruiter Jane",
            "sender_email": "jane@example.com",
            "subject": "AIoT Internship",
            "body": "Loved your AgriNeX RPG tower!",
            "quest_type": "Internship / Hiring",
        },
    )
    assert created.status_code == 201
    msg = created.json()
    assert msg["sender_name"] == "Recruiter Jane"
    assert "sender_email" not in msg

    listed = client.get("/api/messages")
    assert listed.status_code == 200
    items = listed.json()
    assert len(items) == 1
    assert items[0]["subject"] == "AIoT Internship"
    assert "sender_email" not in items[0]


def test_progress_tracking_awards_unique_xp(client: TestClient):
    s1 = client.get("/api/progress/player_abc").json()
    assert s1["xp"] == 0
    assert s1["discovered_zones"] == []

    p1 = client.post(
        "/api/progress",
        json={"session_id": "player_abc", "zone_id": "agrinex_tower"},
    )
    assert p1.status_code == 200
    assert p1.json()["xp"] == 150
    assert p1.json()["discovered_zones"] == ["agrinex_tower"]

    # Revisiting same zone should not double-award XP
    p2 = client.post(
        "/api/progress",
        json={"session_id": "player_abc", "zone_id": "agrinex_tower"},
    )
    assert p2.status_code == 200
    assert p2.json()["xp"] == 150

    p3 = client.post(
        "/api/progress",
        json={"session_id": "player_abc", "zone_id": "hall_of_champions"},
    )
    assert p3.status_code == 200
    assert p3.json()["xp"] == 300

    bad = client.post(
        "/api/progress",
        json={"session_id": "player_abc", "zone_id": "unknown_cave"},
    )
    assert bad.status_code == 400


def test_project_detail_by_slug(client: TestClient):
    res = client.get("/api/projects/aiot-vertical-farming")
    assert res.status_code == 200
    data = res.json()
    assert data["slug"] == "aiot-vertical-farming"
    assert data["title"] == "AIoT Vertical Farming (AgriNeX)"
    assert data["live_url"] == "https://agrinex.vercel.app/"

    missing = client.get("/api/projects/non-existent-project")
    assert missing.status_code == 404


def test_quiz_endpoints_and_xp_persistence(client: TestClient):
    quiz_res = client.get("/api/quiz")
    assert quiz_res.status_code == 200
    questions = quiz_res.json()
    assert len(questions) == 3
    topics = {q["topic"] for q in questions}
    assert topics == {"Python", "C / Embedded", "DBMS / SQL"}
    for q in questions:
        assert "correct_index" not in q
        assert len(q["options"]) == 4

    q1_id = next(q["id"] for q in questions if q["topic"] == "Python")
    q2_id = next(q["id"] for q in questions if q["topic"] == "C / Embedded")

    # Wrong answer gives 0 XP
    wrong = client.post(
        "/api/quiz/answer",
        json={"session_id": "quiz_hero", "question_id": q1_id, "selected_index": 3},
    )
    assert wrong.status_code == 200
    assert wrong.json()["correct"] is False
    assert wrong.json()["xp_awarded"] == 0
    assert wrong.json()["total_xp"] == 0
    assert wrong.json()["quiz_solved_ids"] == []

    # Correct answer awards 100 XP
    right = client.post(
        "/api/quiz/answer",
        json={"session_id": "quiz_hero", "question_id": q1_id, "selected_index": 0},
    )
    assert right.status_code == 200
    assert right.json()["correct"] is True
    assert right.json()["xp_awarded"] == 100
    assert right.json()["total_xp"] == 100
    assert right.json()["quiz_solved_ids"] == [q1_id]

    # Re-answering the same question does not double-award XP
    repeat = client.post(
        "/api/quiz/answer",
        json={"session_id": "quiz_hero", "question_id": q1_id, "selected_index": 0},
    )
    assert repeat.status_code == 200
    assert repeat.json()["correct"] is True
    assert repeat.json()["xp_awarded"] == 0
    assert repeat.json()["total_xp"] == 100
    assert repeat.json()["quiz_solved_ids"] == [q1_id]

    # Discovering a zone preserves quiz XP (100 + 150 = 250)
    zone_res = client.post(
        "/api/progress",
        json={"session_id": "quiz_hero", "zone_id": "bytexl_statue"},
    )
    assert zone_res.status_code == 200
    zone_data = zone_res.json()
    assert zone_data["xp"] == 250
    assert zone_data["quiz_solved_ids"] == [q1_id]
    assert zone_data["total_xp_possible"] == 1650

    # Solving another quiz question adds another 100 XP (250 + 100 = 350)
    right2 = client.post(
        "/api/quiz/answer",
        json={"session_id": "quiz_hero", "question_id": q2_id, "selected_index": 1},
    )
    assert right2.status_code == 200
    assert right2.json()["xp_awarded"] == 100
    assert right2.json()["total_xp"] == 350
    assert right2.json()["quiz_solved_ids"] == [q1_id, q2_id]

    # GET /api/progress reflects combined XP and solved IDs
    prog = client.get("/api/progress/quiz_hero")
    assert prog.status_code == 200
    prog_data = prog.json()
    assert prog_data["xp"] == 350
    assert prog_data["discovered_zones"] == ["bytexl_statue"]
    assert prog_data["quiz_solved_ids"] == [q1_id, q2_id]
    assert prog_data["total_xp_possible"] == 1650

    # Error handling for invalid question / index
    assert (
        client.post(
            "/api/quiz/answer",
            json={"session_id": "quiz_hero", "question_id": 9999, "selected_index": 0},
        ).status_code
        == 404
    )
    assert (
        client.post(
            "/api/quiz/answer",
            json={"session_id": "quiz_hero", "question_id": q1_id, "selected_index": 99},
        ).status_code
        == 400
    )


def test_legacy_visitor_progress_migration(tmp_path: Path):
    """Ensure an older portfolio.db without quiz_solved_json migrates cleanly."""
    legacy_db = tmp_path / "legacy_portfolio.db"
    conn = sqlite3.connect(str(legacy_db))
    conn.execute(
        """
        CREATE TABLE visitor_progress (
            session_id TEXT PRIMARY KEY,
            discovered_zones_json TEXT NOT NULL DEFAULT '[]',
            xp INTEGER NOT NULL DEFAULT 0,
            updated_at TEXT NOT NULL
        )
        """
    )
    conn.execute(
        """
        INSERT INTO visitor_progress (session_id, discovered_zones_json, xp, updated_at)
        VALUES ('legacy_user', '["town_square"]', 150, '2026-01-01T00:00:00+00:00')
        """
    )
    conn.commit()
    conn.close()

    os.environ["PORTFOLIO_DB_PATH"] = str(legacy_db)
    try:
        from app.main import app

        with TestClient(app) as legacy_client:
            prog = legacy_client.get("/api/progress/legacy_user")
            assert prog.status_code == 200
            data = prog.json()
            assert data["discovered_zones"] == ["town_square"]
            assert data["xp"] == 150
            assert data["quiz_solved_ids"] == []
            assert data["total_xp_possible"] == 1650
    finally:
        os.environ.pop("PORTFOLIO_DB_PATH", None)
