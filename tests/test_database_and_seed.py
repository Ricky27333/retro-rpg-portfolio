"""Isolated pytest suite for app/database.py and app/seed.py."""

from __future__ import annotations

import json
import sqlite3
from pathlib import Path

import pytest

from app import database, seed


REQUIRED_TABLES = {
    "profile",
    "projects",
    "skills",
    "quests",
    "achievements",
    "messages",
    "visitor_progress",
    "quiz_questions",
}


@pytest.fixture()
def isolated_db(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    """Point PORTFOLIO_DB_PATH to an isolated temporary SQLite file."""
    db_path = tmp_path / "nested" / "isolated_portfolio.db"
    monkeypatch.setenv("PORTFOLIO_DB_PATH", str(db_path))
    return db_path


def test_get_db_path_env_and_default(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    """get_db_path() respects PORTFOLIO_DB_PATH and falls back to DEFAULT_DB_PATH."""
    monkeypatch.delenv("PORTFOLIO_DB_PATH", raising=False)
    assert database.get_db_path() == database.DEFAULT_DB_PATH

    custom_path = tmp_path / "custom.db"
    monkeypatch.setenv("PORTFOLIO_DB_PATH", str(custom_path))
    assert database.get_db_path() == custom_path


def test_get_connection_creates_parent_dirs_and_rolls_back_on_error(
    isolated_db: Path,
) -> None:
    """get_connection() auto-creates parent directories and rolls back failed transactions."""
    database.init_db()
    assert isolated_db.exists()

    with pytest.raises(RuntimeError, match="boom"):
        with database.get_connection() as conn:
            conn.execute(
                """
                INSERT INTO achievements (title, event_name, rank_label, icon_key, sort_order)
                VALUES (?, ?, ?, ?, ?)
                """,
                ("Temp", "Event", "1ST", "gold", 99),
            )
            raise RuntimeError("boom")

    with database.get_connection() as conn:
        count = conn.execute("SELECT COUNT(*) FROM achievements").fetchone()[0]
    assert count == 0


def test_init_db_creates_all_required_tables(isolated_db: Path) -> None:
    """init_db() creates all required portfolio RPG tables."""
    database.init_db()

    with sqlite3.connect(isolated_db) as conn:
        rows = conn.execute(
            "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'"
        ).fetchall()
    created_tables = {row[0] for row in rows}

    assert REQUIRED_TABLES.issubset(created_tables)


def test_init_db_migrates_legacy_visitor_progress_without_quiz_solved_json(
    isolated_db: Path,
) -> None:
    """init_db() safely adds quiz_solved_json to a pre-existing legacy visitor_progress table."""
    isolated_db.parent.mkdir(parents=True, exist_ok=True)
    with sqlite3.connect(isolated_db) as conn:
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
            VALUES (?, ?, ?, ?)
            """,
            ("legacy-session-1", '["hero_camp"]', 50, "2026-01-01T00:00:00Z"),
        )
        conn.commit()

        pre_cols = {
            row[1]
            for row in conn.execute("PRAGMA table_info(visitor_progress)").fetchall()
        }
        assert "quiz_solved_json" not in pre_cols

    database.init_db()
    # Calling init_db() a second time should also remain safe.
    database.init_db()

    with database.get_connection() as conn:
        post_cols = {
            row["name"]
            for row in conn.execute("PRAGMA table_info(visitor_progress)").fetchall()
        }
        assert "quiz_solved_json" in post_cols

        migrated_row = conn.execute(
            "SELECT * FROM visitor_progress WHERE session_id = ?",
            ("legacy-session-1",),
        ).fetchone()
        assert migrated_row is not None
        assert migrated_row["discovered_zones_json"] == '["hero_camp"]'
        assert migrated_row["quiz_solved_json"] == "[]"
        assert migrated_row["xp"] == 50


def test_seed_database_is_idempotent(isolated_db: Path) -> None:
    """Calling seed_database() twice preserves exact row counts across all seeded tables."""
    database.init_db()

    seed.seed_database()
    seed.seed_database()

    expected_counts = {
        "profile": 1,
        "projects": 4,
        "skills": 8,
        "quests": 6,
        "achievements": 4,
        "quiz_questions": 3,
    }

    with database.get_connection() as conn:
        for table, expected in expected_counts.items():
            actual = conn.execute(f"SELECT COUNT(*) FROM {table}").fetchone()[0]
            assert actual == expected, f"Unexpected row count for {table}: {actual}"


def test_seed_database_upserts_profile_on_resync(isolated_db: Path) -> None:
    """seed_database() updates an altered profile row back to PROFILE_DATA without duplicating."""
    database.init_db()
    seed.seed_database()

    with database.get_connection() as conn:
        conn.execute("UPDATE profile SET bytexl_score = 1 WHERE id = 1")

    seed.seed_database()

    with database.get_connection() as conn:
        rows = conn.execute("SELECT * FROM profile").fetchall()
    assert len(rows) == 1
    assert rows[0]["bytexl_score"] == seed.PROFILE_DATA["bytexl_score"]


def test_resume_data_integrity(isolated_db: Path) -> None:
    """Seeded profile, AgriNeX live URL, and collection payloads match app/seed.py."""
    database.init_db()
    seed.seed_database()

    with database.get_connection() as conn:
        profile = conn.execute("SELECT * FROM profile WHERE id = 1").fetchone()
        assert profile is not None
        assert profile["name"] == seed.PROFILE_DATA["name"]
        assert profile["email"] == seed.PROFILE_DATA["email"]
        assert profile["phone"] == seed.PROFILE_DATA["phone"]
        assert profile["bytexl_score"] == seed.PROFILE_DATA["bytexl_score"]
        assert profile["bytexl_rank"] == seed.PROFILE_DATA["bytexl_rank"]
        assert profile["github_url"] == seed.PROFILE_DATA["github_url"]
        assert profile["linkedin_url"] == seed.PROFILE_DATA["linkedin_url"]
        assert profile["bytexl_url"] == seed.PROFILE_DATA["bytexl_url"]

        agrinex = conn.execute(
            "SELECT * FROM projects WHERE slug = ?",
            ("aiot-vertical-farming",),
        ).fetchone()
        expected_agrinex = next(
            p for p in seed.PROJECTS_DATA if p["slug"] == "aiot-vertical-farming"
        )
        assert agrinex is not None
        assert agrinex["title"] == expected_agrinex["title"]
        assert agrinex["live_url"] == expected_agrinex["live_url"]
        assert json.loads(agrinex["tech_stack_json"]) == expected_agrinex["tech_stack"]
        assert json.loads(agrinex["highlights_json"]) == expected_agrinex["highlights"]

        projects = conn.execute("SELECT * FROM projects ORDER BY sort_order").fetchall()
        assert [p["slug"] for p in projects] == [p["slug"] for p in seed.PROJECTS_DATA]

        skills = conn.execute("SELECT * FROM skills ORDER BY sort_order").fetchall()
        assert [s["name"] for s in skills] == [s["name"] for s in seed.SKILLS_DATA]

        quests = conn.execute("SELECT * FROM quests ORDER BY sort_order").fetchall()
        assert [q["title"] for q in quests] == [q["title"] for q in seed.QUESTS_DATA]
        assert json.loads(quests[0]["rewards_json"]) == seed.QUESTS_DATA[0]["rewards"]

        achievements = conn.execute(
            "SELECT * FROM achievements ORDER BY sort_order"
        ).fetchall()
        assert [a["title"] for a in achievements] == [
            a["title"] for a in seed.ACHIEVEMENTS_DATA
        ]

        quizzes = conn.execute(
            "SELECT * FROM quiz_questions ORDER BY sort_order"
        ).fetchall()
        assert len(quizzes) == len(seed.QUIZ_QUESTIONS_DATA)
        for row, expected_quiz in zip(quizzes, seed.QUIZ_QUESTIONS_DATA):
            assert row["topic"] == expected_quiz["topic"]
            assert row["question"] == expected_quiz["question"]
            assert json.loads(row["options_json"]) == expected_quiz["options"]
            assert row["correct_index"] == expected_quiz["correct_index"]
