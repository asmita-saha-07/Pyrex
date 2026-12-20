from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class AchievementOut(BaseModel):
    id: str
    title: str
    description: str
    icon: str
    unlocked: bool = True
    unlocked_at: datetime | None = None


class CosmeticOut(BaseModel):
    id: str
    name: str
    slot: str
    rarity: str
    color: str
    description: str
    source: str
    unlocked: bool = False
    equipped: bool = False


class UserRegister(BaseModel):
    email: EmailStr
    username: str = Field(min_length=2, max_length=32, pattern=r"^[a-zA-Z0-9_.-]+$")
    password: str = Field(min_length=6, max_length=128)


class UserLogin(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    email: str
    username: str
    xp: int
    streak: int
    avatar_color: str
    character_class: str | None = None
    skill_self_rating: str | None = None
    assessed_level: int = 1
    assessment_completed: bool = False
    character_level: int = 1
    evolution_stage: int = 1
    mascot_stage: int = 1
    current_level_xp: int = 0
    next_level_xp: int = 100
    level_progress_pct: int = 0
    unlocked_modules: list[int] = []
    completed_lesson_ids: list[int] = []
    unlocked_cosmetics: list[str] = []
    equipped_cosmetics: list[str] = []
    achievements: list[str] = []


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class CharacterStageOut(BaseModel):
    stage: int
    name: str
    min_xp: int
    aura: str
    power_bonus: str


class CharacterClassOut(BaseModel):
    id: str
    name: str
    title: str
    is_common: bool
    personality: str
    description: str
    theme_color: str
    accent_color: str
    trait: str
    stages: list[CharacterStageOut]


class CharacterSelectRequest(BaseModel):
    character_class: str


class CosmeticEquipRequest(BaseModel):
    cosmetic_id: str
    equip: bool = True


class LessonOut(BaseModel):
    id: int
    module_id: int
    order_index: int
    title: str
    lesson_type: str
    is_milestone: bool = False
    concept_intro: str
    mascot_tip: str
    prompt: str
    starter_code: str
    choices: list[str] = []
    xp_reward: int
    is_completed: bool = False


class ModuleOut(BaseModel):
    id: int
    order_index: int
    title: str
    slug: str
    subtitle: str
    description: str
    difficulty: str
    xp_reward: int
    badge_title: str
    theme_color: str
    is_locked: bool
    unlock_requirement: str = ""
    lessons: list[LessonOut] = []


class CurriculumOut(BaseModel):
    modules: list[ModuleOut]
    total_xp_available: int


class LessonSubmitRequest(BaseModel):
    module_id: int
    lesson_id: int
    code: str | None = None
    selected_choice_index: int | None = None


class LessonSubmitResponse(BaseModel):
    correct: bool
    xp_earned: int
    total_xp: int | None = None
    mascot_feedback: str
    stdout: str = ""
    error: str | None = None
    leveled_up: bool = False
    new_level: int | None = None
    evolved: bool = False
    evolution_stage: int | None = None
    mascot_stage: int | None = None
    unlocked_next_module: int | None = None
    new_achievements: list[AchievementOut] = []


class CodeRunRequest(BaseModel):
    code: str = Field(max_length=4000)


class CodeRunResponse(BaseModel):
    success: bool
    stdout: str
    error: str | None = None


# ---------------------------------------------------------------------------
# Skill Assessment Schemas
# ---------------------------------------------------------------------------


class AssessmentStartRequest(BaseModel):
    self_rating: str = Field(pattern=r"^(new|skilled|master)$")


class AssessmentQuestionOut(BaseModel):
    id: str
    difficulty: str
    topic: str
    prompt: str
    code_snippet: str = ""
    choices: list[str]
    hint: str = ""


class AssessmentStartResponse(BaseModel):
    assessment_id: int
    self_rating: str
    time_limit_seconds: int
    min_answers_required: int
    questions: list[AssessmentQuestionOut]


class AssessmentSubmitRequest(BaseModel):
    assessment_id: int
    answers: dict[str, int] = Field(default_factory=dict)


class AssessmentSubmitResponse(BaseModel):
    assessment_id: int
    passed: bool
    timed_out: bool = False
    score: int
    total_questions: int
    answered_count: int
    accuracy_pct: int
    self_rating: str
    recommended_level: int
    proficiency_label: str
    xp_awarded: int
    mascot_message: str
    user: UserOut
    new_achievements: list[AchievementOut] = []


# ---------------------------------------------------------------------------
# Dashboard, Evolution & Mascot Schemas
# ---------------------------------------------------------------------------


class MascotStageOut(BaseModel):
    stage: int
    name: str
    min_xp: int
    power_pct: int
    restored_ability: str
    story: str
    greeting: str


class XPTransactionOut(BaseModel):
    id: int
    amount: int
    source: str
    description: str
    created_at: datetime


class DashboardOut(BaseModel):
    user: UserOut
    character_info: CharacterClassOut
    mascot_current: MascotStageOut
    total_lessons: int
    completed_lessons_count: int
    overall_progress_pct: int
    next_lesson: LessonOut | None = None
    recent_xp: list[XPTransactionOut] = []
    achievements: list[AchievementOut] = []
    rank_all_time: int | None = None


class ProgressionOut(BaseModel):
    user: UserOut
    character_info: CharacterClassOut
    current_evolution_stage: int
    next_evolution_xp: int | None
    evolution_progress_pct: int
    mascot_current: MascotStageOut
    mascot_stages: list[MascotStageOut]
    cosmetics: list[CosmeticOut]
    achievements: list[AchievementOut]
    recent_xp: list[XPTransactionOut]


# ---------------------------------------------------------------------------
# Leaderboard Schemas
# ---------------------------------------------------------------------------


class LeaderboardEntryOut(BaseModel):
    rank: int
    user_id: int
    username: str
    character_class: str
    character_level: int
    evolution_stage: int
    xp: int
    streak: int
    avatar_color: str
    is_current_user: bool = False


class LeaderboardOut(BaseModel):
    period: str  # all_time | weekly
    entries: list[LeaderboardEntryOut]
    current_user_rank: int | None = None


# ---------------------------------------------------------------------------
# Events & Competitions Schemas
# ---------------------------------------------------------------------------


class EventQuestionOut(BaseModel):
    id: str
    prompt: str
    code_snippet: str = ""
    choices: list[str]
    points: int


class EventRankingOut(BaseModel):
    rank: int
    user_id: int
    username: str
    character_class: str
    score: int
    correct_count: int
    total_questions: int
    time_taken_seconds: int


class EventSummaryOut(BaseModel):
    id: int
    slug: str
    title: str
    category: str
    description: str
    difficulty: str
    time_limit_seconds: int
    question_count: int
    xp_reward: int
    reward_cosmetic: CosmeticOut | None = None
    theme_color: str
    status: str
    participant_count: int = 0
    user_best_score: int | None = None
    user_rank: int | None = None


class EventDetailOut(EventSummaryOut):
    questions: list[EventQuestionOut]
    leaderboard: list[EventRankingOut]


class EventSubmitRequest(BaseModel):
    answers: dict[str, int] = Field(default_factory=dict)
    time_taken_seconds: int = Field(ge=1, le=3600)


class EventSubmitResponse(BaseModel):
    event_id: int
    score: int
    correct_count: int
    total_questions: int
    time_taken_seconds: int
    xp_awarded: int
    unlocked_cosmetic: CosmeticOut | None = None
    rank: int
    mascot_feedback: str
    user: UserOut
    leaderboard: list[EventRankingOut]
    new_achievements: list[AchievementOut] = []


# ---------------------------------------------------------------------------
# Community Schemas
# ---------------------------------------------------------------------------


class CommunityPostCreate(BaseModel):
    title: str = Field(min_length=3, max_length=120)
    body: str = Field(min_length=6, max_length=1200)
    tag: str = Field(default="Tips", pattern=r"^(Tips|Showcase|Question|Strategy)$")


class CommunityPostOut(BaseModel):
    id: int
    user_id: int
    username: str
    character_class: str
    title: str
    body: str
    tag: str
    likes: int
    liked_by_me: bool = False
    created_at: datetime
