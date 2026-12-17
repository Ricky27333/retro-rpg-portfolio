"""Pydantic schemas for the Retro 2D RPG Portfolio API."""

from __future__ import annotations

from typing import List
from pydantic import BaseModel, Field, field_validator


class ProfileOut(BaseModel):
    name: str
    title: str
    email: str
    phone: str
    summary: str
    bytexl_score: int
    bytexl_rank: str
    github_url: str
    linkedin_url: str
    bytexl_url: str


class ProjectOut(BaseModel):
    id: int
    slug: str
    title: str
    category: str
    period: str
    tech_stack: List[str]
    live_url: str
    summary: str
    highlights: List[str]
    zone_id: str


class SkillOut(BaseModel):
    id: int
    name: str
    category: str
    rarity: str
    verified_on: str
    description: str
    icon_key: str
    level: int


class QuestOut(BaseModel):
    id: int
    title: str
    organization: str
    quest_type: str
    period: str
    location: str
    description: str
    rewards: List[str]


class AchievementOut(BaseModel):
    id: int
    title: str
    event_name: str
    rank_label: str
    icon_key: str


class PortfolioBundleOut(BaseModel):
    profile: ProfileOut
    projects: List[ProjectOut]
    skills: List[SkillOut]
    quests: List[QuestOut]
    achievements: List[AchievementOut]


class MessageCreate(BaseModel):
    sender_name: str = Field(..., min_length=2, max_length=80)
    sender_email: str = Field(..., min_length=5, max_length=120)
    subject: str = Field(..., min_length=2, max_length=120)
    body: str = Field(..., min_length=5, max_length=1500)
    quest_type: str = Field(default="Hiring / Internship", max_length=60)

    @field_validator("sender_email")
    @classmethod
    def validate_email_shape(cls, value: str) -> str:
        cleaned = value.strip()
        if "@" not in cleaned or "." not in cleaned.split("@")[-1]:
            raise ValueError("Please enter a valid email address.")
        return cleaned

    @field_validator("sender_name", "subject", "body", "quest_type")
    @classmethod
    def strip_text(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Field cannot be blank.")
        return cleaned


class MessageOut(BaseModel):
    id: int
    sender_name: str
    subject: str
    body: str
    quest_type: str
    created_at: str


class ProgressUpdate(BaseModel):
    session_id: str = Field(..., min_length=3, max_length=80)
    zone_id: str = Field(..., min_length=2, max_length=60)


class ProgressOut(BaseModel):
    session_id: str
    discovered_zones: List[str]
    xp: int
    total_zones: int
    quiz_solved_ids: List[int] = Field(default_factory=list)
    total_xp_possible: int = 1650


class QuizQuestionOut(BaseModel):
    id: int
    topic: str
    question: str
    options: List[str]


class QuizAnswerIn(BaseModel):
    session_id: str = Field(..., min_length=3, max_length=80)
    question_id: int = Field(..., ge=1)
    selected_index: int = Field(..., ge=0)


class QuizAnswerOut(BaseModel):
    correct: bool
    explanation: str
    xp_awarded: int
    total_xp: int
    quiz_solved_ids: List[int]
