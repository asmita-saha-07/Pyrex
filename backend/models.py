from datetime import datetime, timezone

from pydantic import BaseModel, ConfigDict, Field


class UserDoc(BaseModel):
    """Registered Pyrex learner account stored in the `users` collection."""

    model_config = ConfigDict(extra="ignore")

    id: int
    email: str
    username: str
    hashed_password: str
    xp: int = 0
    streak: int = 1
    avatar_color: str = "#FF9600"
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class LessonDoc(BaseModel):
    """Individual interactive lesson embedded inside a `modules` document."""

    model_config = ConfigDict(extra="ignore")

    id: int
    module_id: int
    order_index: int
    title: str
    lesson_type: str  # "code" | "quiz"
    concept_intro: str
    mascot_tip: str
    prompt: str
    starter_code: str = ""
    expected_output: str = ""
    expected_keywords: list[str] = Field(default_factory=list)
    choices: list[str] = Field(default_factory=list)
    correct_choice_index: int | None = None
    xp_reward: int = 25


class ModuleDoc(BaseModel):
    """Curriculum chapter/module stored in the `modules` collection."""

    model_config = ConfigDict(extra="ignore")

    id: int
    order_index: int
    title: str
    slug: str
    subtitle: str
    description: str
    difficulty: str
    xp_reward: int = 100
    badge_title: str
    theme_color: str = "#FF9600"
    lessons: list[LessonDoc] = Field(default_factory=list)


class UserProgressDoc(BaseModel):
    """Tracks completed lessons and XP earned per user in `user_progress`."""

    model_config = ConfigDict(extra="ignore")

    user_id: int
    lesson_id: int
    module_id: int
    completed: bool = True
    xp_earned: int = 0
    completed_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
