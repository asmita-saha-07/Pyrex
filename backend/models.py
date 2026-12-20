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
    character_class: str | None = None  # mage | swordmaster | beast_tamer | healer | wanderer
    skill_self_rating: str | None = None  # new | skilled | master
    assessed_level: int = 1
    assessment_completed: bool = False
    assessment_score: int | None = None
    unlocked_cosmetics: list[str] = Field(default_factory=list)
    equipped_cosmetics: list[str] = Field(default_factory=list)
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class LessonDoc(BaseModel):
    """Individual interactive lesson embedded inside a `modules` document."""

    model_config = ConfigDict(extra="ignore")

    id: int
    module_id: int
    order_index: int
    title: str
    lesson_type: str  # "code" | "quiz"
    is_milestone: bool = False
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
    """Curriculum level/chapter stored in the `modules` collection."""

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


class XPTransactionDoc(BaseModel):
    """Auditable XP ledger entry powering weekly/all-time leaderboards and progression."""

    model_config = ConfigDict(extra="ignore")

    id: int
    user_id: int
    amount: int
    source: str  # lesson | assessment | event | welcome | achievement
    reference_id: str = ""
    description: str = ""
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class AssessmentDoc(BaseModel):
    """Timed skill assessment session stored in `assessments`."""

    model_config = ConfigDict(extra="ignore")

    id: int
    user_id: int
    self_rating: str  # new | skilled | master
    question_ids: list[str]
    time_limit_seconds: int = 180
    min_answers_required: int = 5
    started_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    submitted_at: datetime | None = None
    score: int | None = None
    total_questions: int = 7
    answered_count: int = 0
    passed: bool = False
    recommended_level: int = 1
    xp_awarded: int = 0


class EventQuestionDoc(BaseModel):
    """Individual timed competition question inside an Event."""

    model_config = ConfigDict(extra="ignore")

    id: str
    prompt: str
    code_snippet: str = ""
    choices: list[str]
    correct_index: int
    points: int = 20


class EventDoc(BaseModel):
    """Competitive coding / Python quiz event stored in `events`."""

    model_config = ConfigDict(extra="ignore")

    id: int
    slug: str
    title: str
    category: str  # Python Quiz Blitz | Timed Challenge | Weekly Sprint | Boss Event
    description: str
    difficulty: str
    time_limit_seconds: int
    xp_reward: int
    reward_cosmetic_id: str | None = None
    theme_color: str = "#FF9600"
    status: str = "live"  # live | upcoming
    questions: list[EventQuestionDoc] = Field(default_factory=list)


class EventEntryDoc(BaseModel):
    """User's competition submission for an Event."""

    model_config = ConfigDict(extra="ignore")

    event_id: int
    user_id: int
    score: int
    correct_count: int
    total_questions: int
    time_taken_seconds: int
    xp_awarded: int = 0
    reward_cosmetic_id: str | None = None
    submitted_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class UserAchievementDoc(BaseModel):
    """Unlocked achievement milestone for a user."""

    model_config = ConfigDict(extra="ignore")

    user_id: int
    achievement_id: str
    title: str
    description: str
    icon: str
    unlocked_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class CommunityPostDoc(BaseModel):
    """Community guild discussion post."""

    model_config = ConfigDict(extra="ignore")

    id: int
    user_id: int
    username: str
    character_class: str = "wanderer"
    title: str
    body: str
    tag: str = "Tips"
    liked_by: list[int] = Field(default_factory=list)
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
