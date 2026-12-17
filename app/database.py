"""SQLite database connection and schema initialization."""

from __future__ import annotations

import os
import sqlite3
from contextlib import contextmanager
from pathlib import Path
from typing import Iterator

DEFAULT_DB_PATH = Path(__file__).resolve().parent.parent / "portfolio.db"


def get_db_path() -> Path:
    """Return the active SQLite database file path."""
    env_path = os.environ.get("PORTFOLIO_DB_PATH")
    if env_path:
        return Path(env_path)
    return DEFAULT_DB_PATH


@contextmanager
def get_connection() -> Iterator[sqlite3.Connection]:
    """Yield a configured SQLite connection with row dictionary access."""
    db_path = get_db_path()
    db_path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(db_path), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def init_db() -> None:
    """Create all portfolio RPG tables if they do not exist."""
    with get_connection() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS profile (
                id INTEGER PRIMARY KEY CHECK (id = 1),
                name TEXT NOT NULL,
                title TEXT NOT NULL,
                email TEXT NOT NULL,
                phone TEXT NOT NULL,
                summary TEXT NOT NULL,
                bytexl_score INTEGER NOT NULL,
                bytexl_rank TEXT NOT NULL,
                github_url TEXT NOT NULL,
                linkedin_url TEXT NOT NULL,
                bytexl_url TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS projects (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                slug TEXT UNIQUE NOT NULL,
                title TEXT NOT NULL,
                category TEXT NOT NULL,
                period TEXT NOT NULL,
                tech_stack_json TEXT NOT NULL,
                live_url TEXT NOT NULL DEFAULT '',
                summary TEXT NOT NULL,
                highlights_json TEXT NOT NULL,
                zone_id TEXT NOT NULL,
                sort_order INTEGER NOT NULL DEFAULT 0
            );

            CREATE TABLE IF NOT EXISTS skills (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                category TEXT NOT NULL,
                rarity TEXT NOT NULL,
                verified_on TEXT NOT NULL DEFAULT '',
                description TEXT NOT NULL,
                icon_key TEXT NOT NULL,
                level INTEGER NOT NULL DEFAULT 80,
                sort_order INTEGER NOT NULL DEFAULT 0
            );

            CREATE TABLE IF NOT EXISTS quests (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                title TEXT NOT NULL,
                organization TEXT NOT NULL,
                quest_type TEXT NOT NULL,
                period TEXT NOT NULL,
                location TEXT NOT NULL,
                description TEXT NOT NULL,
                rewards_json TEXT NOT NULL,
                sort_order INTEGER NOT NULL DEFAULT 0
            );

            CREATE TABLE IF NOT EXISTS achievements (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                title TEXT NOT NULL,
                event_name TEXT NOT NULL,
                rank_label TEXT NOT NULL,
                icon_key TEXT NOT NULL,
                sort_order INTEGER NOT NULL DEFAULT 0
            );

            CREATE TABLE IF NOT EXISTS messages (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                sender_name TEXT NOT NULL,
                sender_email TEXT NOT NULL,
                subject TEXT NOT NULL,
                body TEXT NOT NULL,
                quest_type TEXT NOT NULL DEFAULT 'Collaboration',
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS visitor_progress (
                session_id TEXT PRIMARY KEY,
                discovered_zones_json TEXT NOT NULL DEFAULT '[]',
                quiz_solved_json TEXT NOT NULL DEFAULT '[]',
                xp INTEGER NOT NULL DEFAULT 0,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS quiz_questions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                topic TEXT NOT NULL,
                question TEXT NOT NULL,
                options_json TEXT NOT NULL,
                correct_index INTEGER NOT NULL,
                explanation TEXT NOT NULL,
                sort_order INTEGER NOT NULL DEFAULT 0
            );
            """
        )

        # Safe migration for pre-existing databases created before quiz_solved_json existed.
        progress_cols = {
            row["name"]
            for row in conn.execute("PRAGMA table_info(visitor_progress)").fetchall()
        }
        if "quiz_solved_json" not in progress_cols:
            conn.execute(
                "ALTER TABLE visitor_progress ADD COLUMN quiz_solved_json TEXT NOT NULL DEFAULT '[]'"
            )
