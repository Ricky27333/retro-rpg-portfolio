"""FastAPI backend for Konduri Sumiyonu's Retro 2D RPG Portfolio."""

from __future__ import annotations

import json
import sqlite3
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import List, Tuple

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from app.database import get_connection, init_db
from app.schemas import (
    AchievementOut,
    MessageCreate,
    MessageOut,
    PortfolioBundleOut,
    ProfileOut,
    ProgressOut,
    ProgressUpdate,
    ProjectOut,
    QuestOut,
    QuizAnswerIn,
    QuizAnswerOut,
    QuizQuestionOut,
    SkillOut,
)
from app.seed import seed_database

STATIC_DIR = Path(__file__).resolve().parent.parent / "static"

VALID_ZONES = (
    "town_square",
    "bytexl_statue",
    "agrinex_tower",
    "iot_lab",
    "radar_station",
    "freelance_cafe",
    "hall_of_champions",
    "pioneer_guild",
    "courier_post",
)
XP_PER_ZONE = 150
XP_PER_QUIZ = 100
TOTAL_XP_POSSIBLE = len(VALID_ZONES) * XP_PER_ZONE + 3 * XP_PER_QUIZ


def _row_to_project(row: sqlite3.Row) -> ProjectOut:
    """Convert a SQLite project row into a ProjectOut schema."""
    return ProjectOut(
        id=row["id"],
        slug=row["slug"],
        title=row["title"],
        category=row["category"],
        period=row["period"],
        tech_stack=json.loads(row["tech_stack_json"]),
        live_url=row["live_url"],
        summary=row["summary"],
        highlights=json.loads(row["highlights_json"]),
        zone_id=row["zone_id"],
    )


def _compute_total_xp(zones: List[str], quiz_solved_ids: List[int]) -> int:
    """Compute total visitor XP from discovered zones and solved quiz questions."""
    return len(zones) * XP_PER_ZONE + len(quiz_solved_ids) * XP_PER_QUIZ


def _load_progress_row(
    conn: sqlite3.Connection, session_id: str
) -> Tuple[List[str], List[int]]:
    """Fetch discovered zones and solved quiz IDs for a visitor session."""
    row = conn.execute(
        "SELECT discovered_zones_json, quiz_solved_json FROM visitor_progress WHERE session_id = ?",
        (session_id,),
    ).fetchone()
    if not row:
        return [], []
    zones: List[str] = json.loads(row["discovered_zones_json"])
    solved_ids: List[int] = json.loads(row["quiz_solved_json"])
    return zones, solved_ids


def _save_progress_row(
    conn: sqlite3.Connection,
    session_id: str,
    zones: List[str],
    quiz_solved_ids: List[int],
    xp: int,
) -> None:
    """Upsert visitor progress including zones, solved quiz IDs, and total XP."""
    now_iso = datetime.now(timezone.utc).isoformat()
    conn.execute(
        """
        INSERT INTO visitor_progress (
            session_id, discovered_zones_json, quiz_solved_json, xp, updated_at
        )
        VALUES (?, ?, ?, ?, ?)
        ON CONFLICT(session_id) DO UPDATE SET
            discovered_zones_json=excluded.discovered_zones_json,
            quiz_solved_json=excluded.quiz_solved_json,
            xp=excluded.xp,
            updated_at=excluded.updated_at
        """,
        (session_id, json.dumps(zones), json.dumps(quiz_solved_ids), xp, now_iso),
    )


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Initialize SQLite schema and seed portfolio data on startup."""
    init_db()
    seed_database()
    yield


app = FastAPI(
    title="Konduri Sumiyonu — Retro 2D RPG Portfolio",
    description="Python Full-Stack Retro 2D Pixel RPG Portfolio powered by FastAPI + SQLite.",
    version="1.0.0",
    lifespan=lifespan,
)

app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")


@app.get("/", include_in_schema=False)
def serve_home() -> FileResponse:
    """Serve the Retro 2D RPG frontend."""
    return FileResponse(STATIC_DIR / "index.html")


@app.get("/api/health")
def health_check() -> dict:
    """Verify database connectivity and service readiness."""
    with get_connection() as conn:
        project_count = conn.execute("SELECT COUNT(*) FROM projects").fetchone()[0]
    return {"status": "ok", "projects_loaded": project_count}


@app.get("/api/portfolio", response_model=PortfolioBundleOut)
def get_portfolio() -> PortfolioBundleOut:
    """Fetch complete portfolio data (profile, projects, skills, quests, achievements)."""
    with get_connection() as conn:
        profile_row = conn.execute("SELECT * FROM profile WHERE id = 1").fetchone()
        if not profile_row:
            raise HTTPException(status_code=500, detail="Portfolio profile not seeded.")

        project_rows = conn.execute(
            "SELECT * FROM projects ORDER BY sort_order ASC, id ASC"
        ).fetchall()
        skill_rows = conn.execute(
            "SELECT * FROM skills ORDER BY sort_order ASC, id ASC"
        ).fetchall()
        quest_rows = conn.execute(
            "SELECT * FROM quests ORDER BY sort_order ASC, id ASC"
        ).fetchall()
        achievement_rows = conn.execute(
            "SELECT * FROM achievements ORDER BY sort_order ASC, id ASC"
        ).fetchall()

    profile = ProfileOut(
        name=profile_row["name"],
        title=profile_row["title"],
        email=profile_row["email"],
        phone=profile_row["phone"],
        summary=profile_row["summary"],
        bytexl_score=profile_row["bytexl_score"],
        bytexl_rank=profile_row["bytexl_rank"],
        github_url=profile_row["github_url"],
        linkedin_url=profile_row["linkedin_url"],
        bytexl_url=profile_row["bytexl_url"],
    )

    projects = [_row_to_project(row) for row in project_rows]

    skills = [
        SkillOut(
            id=row["id"],
            name=row["name"],
            category=row["category"],
            rarity=row["rarity"],
            verified_on=row["verified_on"],
            description=row["description"],
            icon_key=row["icon_key"],
            level=row["level"],
        )
        for row in skill_rows
    ]

    quests = [
        QuestOut(
            id=row["id"],
            title=row["title"],
            organization=row["organization"],
            quest_type=row["quest_type"],
            period=row["period"],
            location=row["location"],
            description=row["description"],
            rewards=json.loads(row["rewards_json"]),
        )
        for row in quest_rows
    ]

    achievements = [
        AchievementOut(
            id=row["id"],
            title=row["title"],
            event_name=row["event_name"],
            rank_label=row["rank_label"],
            icon_key=row["icon_key"],
        )
        for row in achievement_rows
    ]

    return PortfolioBundleOut(
        profile=profile,
        projects=projects,
        skills=skills,
        quests=quests,
        achievements=achievements,
    )


@app.get("/api/projects/{slug}", response_model=ProjectOut)
def get_project_by_slug(slug: str) -> ProjectOut:
    """Fetch a single project by its unique slug or return 404."""
    with get_connection() as conn:
        row = conn.execute(
            "SELECT * FROM projects WHERE slug = ?",
            (slug,),
        ).fetchone()
    if not row:
        raise HTTPException(status_code=404, detail=f"Project not found: {slug}")
    return _row_to_project(row)


@app.get("/api/quiz", response_model=List[QuizQuestionOut])
def get_quiz_questions() -> List[QuizQuestionOut]:
    """Return all byteXL-themed quiz questions without exposing correct answers."""
    with get_connection() as conn:
        rows = conn.execute(
            """
            SELECT id, topic, question, options_json
            FROM quiz_questions
            ORDER BY sort_order ASC, id ASC
            """
        ).fetchall()
    return [
        QuizQuestionOut(
            id=row["id"],
            topic=row["topic"],
            question=row["question"],
            options=json.loads(row["options_json"]),
        )
        for row in rows
    ]


@app.post("/api/quiz/answer", response_model=QuizAnswerOut)
def submit_quiz_answer(payload: QuizAnswerIn) -> QuizAnswerOut:
    """Grade a submitted quiz answer, award XP on first solve, and persist progress."""
    with get_connection() as conn:
        question_row = conn.execute(
            """
            SELECT id, options_json, correct_index, explanation
            FROM quiz_questions
            WHERE id = ?
            """,
            (payload.question_id,),
        ).fetchone()
        if not question_row:
            raise HTTPException(
                status_code=404, detail=f"Unknown question_id: {payload.question_id}"
            )

        options: List[str] = json.loads(question_row["options_json"])
        if payload.selected_index >= len(options):
            raise HTTPException(
                status_code=400, detail="selected_index is out of range for this question."
            )

        zones, solved_ids = _load_progress_row(conn, payload.session_id)
        is_correct = payload.selected_index == question_row["correct_index"]
        xp_awarded = 0

        if is_correct and payload.question_id not in solved_ids:
            solved_ids.append(payload.question_id)
            xp_awarded = XP_PER_QUIZ

        total_xp = _compute_total_xp(zones, solved_ids)
        if xp_awarded > 0:
            _save_progress_row(conn, payload.session_id, zones, solved_ids, total_xp)

    return QuizAnswerOut(
        correct=is_correct,
        explanation=question_row["explanation"],
        xp_awarded=xp_awarded,
        total_xp=total_xp,
        quiz_solved_ids=solved_ids,
    )


@app.get("/api/messages", response_model=List[MessageOut])
def list_messages(limit: int = 12) -> List[MessageOut]:
    """Return recent visitor guildbook messages without exposing private emails."""
    safe_limit = max(1, min(limit, 50))
    with get_connection() as conn:
        rows = conn.execute(
            """
            SELECT id, sender_name, subject, body, quest_type, created_at
            FROM messages
            ORDER BY id DESC
            LIMIT ?
            """,
            (safe_limit,),
        ).fetchall()

    return [
        MessageOut(
            id=row["id"],
            sender_name=row["sender_name"],
            subject=row["subject"],
            body=row["body"],
            quest_type=row["quest_type"],
            created_at=row["created_at"],
        )
        for row in rows
    ]


@app.post("/api/messages", response_model=MessageOut, status_code=201)
def create_message(payload: MessageCreate) -> MessageOut:
    """Persist a contact / quest message from a visitor into SQLite."""
    now_iso = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    with get_connection() as conn:
        cursor = conn.execute(
            """
            INSERT INTO messages (sender_name, sender_email, subject, body, quest_type, created_at)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (
                payload.sender_name,
                payload.sender_email,
                payload.subject,
                payload.body,
                payload.quest_type,
                now_iso,
            ),
        )
        new_id = cursor.lastrowid

    return MessageOut(
        id=new_id,
        sender_name=payload.sender_name,
        subject=payload.subject,
        body=payload.body,
        quest_type=payload.quest_type,
        created_at=now_iso,
    )


@app.get("/api/progress/{session_id}", response_model=ProgressOut)
def get_progress(session_id: str) -> ProgressOut:
    """Fetch a visitor's discovered RPG landmarks, solved quizzes, and XP."""
    with get_connection() as conn:
        zones, solved_ids = _load_progress_row(conn, session_id)

    return ProgressOut(
        session_id=session_id,
        discovered_zones=zones,
        xp=_compute_total_xp(zones, solved_ids),
        total_zones=len(VALID_ZONES),
        quiz_solved_ids=solved_ids,
        total_xp_possible=TOTAL_XP_POSSIBLE,
    )


@app.post("/api/progress", response_model=ProgressOut)
def record_discovery(payload: ProgressUpdate) -> ProgressOut:
    """Record a newly discovered landmark and award XP."""
    if payload.zone_id not in VALID_ZONES:
        raise HTTPException(status_code=400, detail=f"Unknown zone_id: {payload.zone_id}")

    with get_connection() as conn:
        zones, solved_ids = _load_progress_row(conn, payload.session_id)
        if payload.zone_id not in zones:
            zones.append(payload.zone_id)

        xp = _compute_total_xp(zones, solved_ids)
        _save_progress_row(conn, payload.session_id, zones, solved_ids, xp)

    return ProgressOut(
        session_id=payload.session_id,
        discovered_zones=zones,
        xp=xp,
        total_zones=len(VALID_ZONES),
        quiz_solved_ids=solved_ids,
        total_xp_possible=TOTAL_XP_POSSIBLE,
    )
