import os
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone
from typing import Any

from fastapi import Depends, FastAPI, HTTPException, Query, status
from fastapi.middleware.cors import CORSMiddleware
from pymongo import ASCENDING, DESCENDING, ReturnDocument
from pymongo.database import Database
from pymongo.errors import DuplicateKeyError

from auth import (
    create_access_token,
    get_current_user,
    get_optional_user,
    hash_password,
    verify_password,
)
from database import close_db, connect_db, get_db, get_next_sequence
from game_data import (
    ACHIEVEMENTS_CATALOG,
    ASSESSMENT_QUESTION_MAP,
    CHARACTER_CLASSES,
    COSMETICS_CATALOG,
    MASCOT_STAGES,
    compute_level_info,
    evaluate_assessment_level,
    get_evolution_progress,
    select_assessment_questions,
)
from models import (
    AssessmentDoc,
    CommunityPostDoc,
    EventDoc,
    EventEntryDoc,
    LessonDoc,
    ModuleDoc,
    UserAchievementDoc,
    UserDoc,
    UserProgressDoc,
    XPTransactionDoc,
)
from sandbox import execute_python_safely
from schemas import (
    AchievementOut,
    AssessmentQuestionOut,
    AssessmentStartRequest,
    AssessmentStartResponse,
    AssessmentSubmitRequest,
    AssessmentSubmitResponse,
    CharacterClassOut,
    CharacterSelectRequest,
    CharacterStageOut,
    CodeRunRequest,
    CodeRunResponse,
    CommunityPostCreate,
    CommunityPostOut,
    CosmeticEquipRequest,
    CosmeticOut,
    CurriculumOut,
    DashboardOut,
    EventDetailOut,
    EventQuestionOut,
    EventRankingOut,
    EventSubmitRequest,
    EventSubmitResponse,
    EventSummaryOut,
    LeaderboardEntryOut,
    LeaderboardOut,
    LessonOut,
    LessonSubmitRequest,
    LessonSubmitResponse,
    MascotStageOut,
    ModuleOut,
    ProgressionOut,
    TokenResponse,
    UserLogin,
    UserOut,
    UserRegister,
    XPTransactionOut,
)
from seed import seed_curriculum, seed_demo_ecosystem, seed_events


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Connect to MongoDB, ensure indexes, and seed curriculum, events, and ecosystem."""
    db = connect_db()
    seed_curriculum(db)
    seed_events(db)
    seed_demo_ecosystem(db)
    try:
        yield
    finally:
        close_db()


app = FastAPI(
    title="Pyrex API",
    description="Gamified RPG Python learning backend for Pyrex",
    version="2.0.0",
    lifespan=lifespan,
)

cors_origins = os.getenv(
    "PYREX_CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
).split(",")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[origin.strip() for origin in cors_origins if origin.strip()],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------------------------------------------------------------------------
# Internal Helpers (Progression, Unlocking, Achievements, XP Transactions)
# ---------------------------------------------------------------------------


def _completed_lesson_ids(
    db: Database[dict[str, Any]], user: UserDoc | None
) -> set[int]:
    if user is None:
        return set()
    cursor = db["user_progress"].find(
        {"user_id": user.id, "completed": True},
        {"_id": 0, "lesson_id": 1},
    )
    return {int(doc["lesson_id"]) for doc in cursor}


def _all_modules_sorted(db: Database[dict[str, Any]]) -> list[ModuleDoc]:
    return [
        ModuleDoc.model_validate(doc)
        for doc in db["modules"].find({}).sort("order_index", ASCENDING)
    ]


def _compute_unlocked_module_ids(
    modules: list[ModuleDoc], user: UserDoc | None, completed_ids: set[int]
) -> set[int]:
    """
    Strictly compute unlocked levels on the backend:
    - Level 1 is unlocked for everyone (including guests).
    - Authenticated users unlock all levels <= assessed_level.
    - Completing a level's Star Milestone lesson (or all its lessons) unlocks the next level.
    """
    unlocked: set[int] = set()
    if not modules:
        return unlocked

    # Level 1 is always accessible
    unlocked.add(modules[0].id)
    if user is None:
        return unlocked

    assessed = max(1, int(user.assessed_level))
    for idx, mod in enumerate(modules):
        if mod.order_index <= assessed:
            unlocked.add(mod.id)
        if idx > 0:
            prev_mod = modules[idx - 1]
            milestone_lessons = [l for l in prev_mod.lessons if l.is_milestone]
            prev_cleared = (
                any(l.id in completed_ids for l in milestone_lessons)
                if milestone_lessons
                else all(l.id in completed_ids for l in prev_mod.lessons)
            )
            if prev_cleared:
                unlocked.add(mod.id)

    return unlocked


def _grant_achievement(
    db: Database[dict[str, Any]], user_id: int, achievement_id: str
) -> AchievementOut | None:
    meta = ACHIEVEMENTS_CATALOG.get(achievement_id)
    if not meta:
        return None
    doc = UserAchievementDoc(
        user_id=user_id,
        achievement_id=meta["id"],
        title=meta["title"],
        description=meta["description"],
        icon=meta["icon"],
    )
    try:
        db["user_achievements"].insert_one(doc.model_dump())
    except DuplicateKeyError:
        return None
    return AchievementOut(
        id=doc.achievement_id,
        title=doc.title,
        description=doc.description,
        icon=doc.icon,
        unlocked=True,
        unlocked_at=doc.unlocked_at,
    )


def _grant_cosmetic(
    db: Database[dict[str, Any]], user_id: int, cosmetic_id: str | None
) -> CosmeticOut | None:
    if not cosmetic_id or cosmetic_id not in COSMETICS_CATALOG:
        return None
    meta = COSMETICS_CATALOG[cosmetic_id]
    user_doc = db["users"].find_one({"id": user_id}, {"unlocked_cosmetics": 1, "equipped_cosmetics": 1})
    already = cosmetic_id in (user_doc.get("unlocked_cosmetics", []) if user_doc else [])
    if not already:
        db["users"].update_one(
            {"id": user_id},
            {"$addToSet": {"unlocked_cosmetics": cosmetic_id}},
        )
    equipped = cosmetic_id in (user_doc.get("equipped_cosmetics", []) if user_doc else [])
    return CosmeticOut(**meta, unlocked=True, equipped=equipped)


def _award_xp(
    db: Database[dict[str, Any]],
    user: UserDoc,
    amount: int,
    source: str,
    reference_id: str,
    description: str,
) -> tuple[UserDoc, dict[str, Any], list[AchievementOut]]:
    """Atomically increment user XP, record ledger transaction, and check evolution achievements."""
    prev_info = compute_level_info(user.xp)
    new_achievements: list[AchievementOut] = []

    if amount > 0:
        updated_doc = db["users"].find_one_and_update(
            {"id": user.id},
            {"$inc": {"xp": amount}},
            return_document=ReturnDocument.AFTER,
        )
        if updated_doc is not None:
            user = UserDoc.model_validate(updated_doc)

        tx = XPTransactionDoc(
            id=get_next_sequence(db, "xp_transactions"),
            user_id=user.id,
            amount=amount,
            source=source,
            reference_id=reference_id,
            description=description,
        )
        db["xp_transactions"].insert_one(tx.model_dump())

    new_info = compute_level_info(user.xp)

    if new_info["evolution_stage"] >= 2:
        ach = _grant_achievement(db, user.id, "evolution_2")
        if ach:
            new_achievements.append(ach)

    if new_info["mascot_stage"] >= 2:
        ach = _grant_achievement(db, user.id, "mascot_awakened")
        if ach:
            new_achievements.append(ach)

    meta = {
        "leveled_up": new_info["character_level"] > prev_info["character_level"],
        "new_level": new_info["character_level"],
        "evolved": new_info["evolution_stage"] > prev_info["evolution_stage"],
        "evolution_stage": new_info["evolution_stage"],
        "mascot_stage": new_info["mascot_stage"],
    }
    return user, meta, new_achievements


def _user_achievements_list(db: Database[dict[str, Any]], user_id: int) -> list[AchievementOut]:
    unlocked_map: dict[str, datetime] = {}
    for doc in db["user_achievements"].find({"user_id": user_id}):
        unlocked_map[doc["achievement_id"]] = doc["unlocked_at"]

    result: list[AchievementOut] = []
    for meta in ACHIEVEMENTS_CATALOG.values():
        is_unlocked = meta["id"] in unlocked_map
        result.append(
            AchievementOut(
                id=meta["id"],
                title=meta["title"],
                description=meta["description"],
                icon=meta["icon"],
                unlocked=is_unlocked,
                unlocked_at=unlocked_map.get(meta["id"]),
            )
        )
    return result


def _build_character_out(class_id: str | None) -> CharacterClassOut:
    data = CHARACTER_CLASSES.get(class_id or "wanderer", CHARACTER_CLASSES["wanderer"])
    return CharacterClassOut(
        id=data["id"],
        name=data["name"],
        title=data["title"],
        is_common=data["is_common"],
        personality=data["personality"],
        description=data["description"],
        theme_color=data["theme_color"],
        accent_color=data["accent_color"],
        trait=data["trait"],
        stages=[CharacterStageOut(**s) for s in data["stages"]],
    )


def _build_mascot_stage(stage_num: int) -> MascotStageOut:
    idx = max(0, min(len(MASCOT_STAGES) - 1, stage_num - 1))
    return MascotStageOut(**MASCOT_STAGES[idx])


def _build_user_out(db: Database[dict[str, Any]], user: UserDoc) -> UserOut:
    completed_ids = _completed_lesson_ids(db, user)
    modules = _all_modules_sorted(db)
    unlocked_ids = sorted(_compute_unlocked_module_ids(modules, user, completed_ids))
    lvl = compute_level_info(user.xp)
    ach_ids = [
        doc["achievement_id"]
        for doc in db["user_achievements"].find(
            {"user_id": user.id}, {"_id": 0, "achievement_id": 1}
        )
    ]

    return UserOut(
        id=user.id,
        email=user.email,
        username=user.username,
        xp=user.xp,
        streak=user.streak,
        avatar_color=user.avatar_color,
        character_class=user.character_class,
        skill_self_rating=user.skill_self_rating,
        assessed_level=user.assessed_level,
        assessment_completed=user.assessment_completed,
        character_level=lvl["character_level"],
        evolution_stage=lvl["evolution_stage"],
        mascot_stage=lvl["mascot_stage"],
        current_level_xp=lvl["current_level_xp"],
        next_level_xp=lvl["next_level_xp"],
        level_progress_pct=lvl["level_progress_pct"],
        unlocked_modules=unlocked_ids,
        completed_lesson_ids=sorted(completed_ids),
        unlocked_cosmetics=list(user.unlocked_cosmetics),
        equipped_cosmetics=list(user.equipped_cosmetics),
        achievements=ach_ids,
    )


def _serialize_module(
    module: ModuleDoc,
    unlocked_ids: set[int],
    completed_ids: set[int],
    user: UserDoc | None,
) -> ModuleOut:
    is_locked = module.id not in unlocked_ids
    unlock_req = ""
    if is_locked:
        if user is None:
            unlock_req = "Sign in and complete the Skill Assessment or Level 1 Star Trial to unlock."
        else:
            unlock_req = f"Complete the Level {module.order_index - 1} Star Trial (or pass the Skill Assessment) to unlock."

    lessons_out = [
        LessonOut(
            id=lesson.id,
            module_id=lesson.module_id,
            order_index=lesson.order_index,
            title=lesson.title,
            lesson_type=lesson.lesson_type,
            is_milestone=lesson.is_milestone,
            concept_intro=lesson.concept_intro,
            mascot_tip=lesson.mascot_tip,
            prompt=lesson.prompt,
            starter_code=lesson.starter_code if not is_locked else "",
            choices=list(lesson.choices) if not is_locked else [],
            xp_reward=lesson.xp_reward,
            is_completed=lesson.id in completed_ids,
        )
        for lesson in sorted(module.lessons, key=lambda item: item.order_index)
    ]
    return ModuleOut(
        id=module.id,
        order_index=module.order_index,
        title=module.title,
        slug=module.slug,
        subtitle=module.subtitle,
        description=module.description,
        difficulty=module.difficulty,
        xp_reward=module.xp_reward,
        badge_title=module.badge_title,
        theme_color=module.theme_color,
        is_locked=is_locked,
        unlock_requirement=unlock_req,
        lessons=lessons_out,
    )


def _event_leaderboard(
    db: Database[dict[str, Any]], event_id: int
) -> list[EventRankingOut]:
    entries = list(
        db["event_entries"]
        .find({"event_id": event_id})
        .sort([("score", DESCENDING), ("time_taken_seconds", ASCENDING)])
        .limit(25)
    )
    if not entries:
        return []

    user_ids = [int(e["user_id"]) for e in entries]
    users_map = {
        int(u["id"]): u
        for u in db["users"].find(
            {"id": {"$in": user_ids}},
            {"id": 1, "username": 1, "character_class": 1},
        )
    }

    rankings: list[EventRankingOut] = []
    for idx, entry in enumerate(entries, start=1):
        uid = int(entry["user_id"])
        u = users_map.get(uid, {})
        rankings.append(
            EventRankingOut(
                rank=idx,
                user_id=uid,
                username=u.get("username", f"Adventurer#{uid}"),
                character_class=u.get("character_class") or "wanderer",
                score=int(entry["score"]),
                correct_count=int(entry["correct_count"]),
                total_questions=int(entry["total_questions"]),
                time_taken_seconds=int(entry["time_taken_seconds"]),
            )
        )
    return rankings


# ---------------------------------------------------------------------------
# Health & Auth Endpoints
# ---------------------------------------------------------------------------


@app.get("/api/health")
def health_check():
    return {"status": "ok", "service": "pyrex-api", "database": "mongodb", "version": "2.0.0"}


@app.post("/api/auth/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register(
    payload: UserRegister,
    db: Database[dict[str, Any]] = Depends(get_db),
):
    normalized_email = payload.email.lower().strip()
    normalized_username = payload.username.strip()

    if db["users"].find_one({"email": normalized_email}, {"_id": 1}):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )
    if db["users"].find_one({"username": normalized_username}, {"_id": 1}):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This username is already taken.",
        )

    user = UserDoc(
        id=get_next_sequence(db, "users"),
        email=normalized_email,
        username=normalized_username,
        hashed_password=hash_password(payload.password),
        xp=50,  # Welcome bonus XP
        streak=1,
    )
    try:
        db["users"].insert_one(user.model_dump())
    except DuplicateKeyError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email or username already exists.",
        ) from exc

    # Log welcome bonus XP transaction for leaderboard accuracy
    tx = XPTransactionDoc(
        id=get_next_sequence(db, "xp_transactions"),
        user_id=user.id,
        amount=50,
        source="welcome",
        reference_id="signup",
        description="Joined the Pyrex Guild (+50 Welcome XP)",
    )
    db["xp_transactions"].insert_one(tx.model_dump())

    token = create_access_token(user.id, user.email)
    return TokenResponse(access_token=token, user=_build_user_out(db, user))


@app.post("/api/auth/login", response_model=TokenResponse)
def login(
    payload: UserLogin,
    db: Database[dict[str, Any]] = Depends(get_db),
):
    normalized_email = payload.email.lower().strip()
    doc = db["users"].find_one({"email": normalized_email})
    user = UserDoc.model_validate(doc) if doc is not None else None
    if user is None or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password.",
        )

    token = create_access_token(user.id, user.email)
    return TokenResponse(access_token=token, user=_build_user_out(db, user))


@app.get("/api/auth/me", response_model=UserOut)
def get_me(
    current_user: UserDoc = Depends(get_current_user),
    db: Database[dict[str, Any]] = Depends(get_db),
):
    return _build_user_out(db, current_user)


# ---------------------------------------------------------------------------
# Character Selection & Cosmetics Endpoints
# ---------------------------------------------------------------------------


@app.get("/api/characters", response_model=list[CharacterClassOut])
def list_characters():
    return [_build_character_out(cid) for cid in CHARACTER_CLASSES]


@app.post("/api/profile/character", response_model=UserOut)
def select_character(
    payload: CharacterSelectRequest,
    current_user: UserDoc = Depends(get_current_user),
    db: Database[dict[str, Any]] = Depends(get_db),
):
    class_id = payload.character_class.strip().lower()
    if class_id not in CHARACTER_CLASSES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid character class. Choose from: {', '.join(CHARACTER_CLASSES.keys())}.",
        )

    theme_color = CHARACTER_CLASSES[class_id]["theme_color"]
    updated_doc = db["users"].find_one_and_update(
        {"id": current_user.id},
        {"$set": {"character_class": class_id, "avatar_color": theme_color}},
        return_document=ReturnDocument.AFTER,
    )
    user = UserDoc.model_validate(updated_doc) if updated_doc else current_user
    _grant_achievement(db, user.id, "chosen_hero")
    return _build_user_out(db, user)


@app.post("/api/profile/cosmetics", response_model=UserOut)
def toggle_cosmetic(
    payload: CosmeticEquipRequest,
    current_user: UserDoc = Depends(get_current_user),
    db: Database[dict[str, Any]] = Depends(get_db),
):
    cid = payload.cosmetic_id.strip()
    if cid not in COSMETICS_CATALOG:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Cosmetic not found.")
    if cid not in current_user.unlocked_cosmetics:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Unlock this cosmetic by participating in Pyrex Events or Trials first.",
        )

    slot = COSMETICS_CATALOG[cid]["slot"]
    equipped = [
        item
        for item in current_user.equipped_cosmetics
        if item != cid and COSMETICS_CATALOG.get(item, {}).get("slot") != slot
    ]
    if payload.equip:
        equipped.append(cid)

    updated_doc = db["users"].find_one_and_update(
        {"id": current_user.id},
        {"$set": {"equipped_cosmetics": equipped}},
        return_document=ReturnDocument.AFTER,
    )
    user = UserDoc.model_validate(updated_doc) if updated_doc else current_user
    return _build_user_out(db, user)


# ---------------------------------------------------------------------------
# Timed Skill Level Assessment Endpoints
# ---------------------------------------------------------------------------


@app.post("/api/assessment/start", response_model=AssessmentStartResponse)
def start_assessment(
    payload: AssessmentStartRequest,
    current_user: UserDoc = Depends(get_current_user),
    db: Database[dict[str, Any]] = Depends(get_db),
):
    questions = select_assessment_questions(payload.self_rating)
    assessment_id = get_next_sequence(db, "assessments")

    doc = AssessmentDoc(
        id=assessment_id,
        user_id=current_user.id,
        self_rating=payload.self_rating,
        question_ids=[q["id"] for q in questions],
        time_limit_seconds=180,
        min_answers_required=5,
        total_questions=len(questions),
    )
    db["assessments"].insert_one(doc.model_dump())

    return AssessmentStartResponse(
        assessment_id=assessment_id,
        self_rating=payload.self_rating,
        time_limit_seconds=doc.time_limit_seconds,
        min_answers_required=doc.min_answers_required,
        questions=[
            AssessmentQuestionOut(
                id=q["id"],
                difficulty=q["difficulty"],
                topic=q["topic"],
                prompt=q["prompt"],
                code_snippet=q["code_snippet"],
                choices=q["choices"],
                hint=q["hint"],
            )
            for q in questions
        ],
    )


@app.post("/api/assessment/submit", response_model=AssessmentSubmitResponse)
def submit_assessment(
    payload: AssessmentSubmitRequest,
    current_user: UserDoc = Depends(get_current_user),
    db: Database[dict[str, Any]] = Depends(get_db),
):
    raw = db["assessments"].find_one(
        {"id": payload.assessment_id, "user_id": current_user.id}
    )
    if raw is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Assessment session not found."
        )

    assessment = AssessmentDoc.model_validate(raw)
    if assessment.submitted_at is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This assessment session has already been submitted.",
        )

    now = datetime.now(timezone.utc)
    started = assessment.started_at
    if started.tzinfo is None:
        started = started.replace(tzinfo=timezone.utc)
    elapsed = (now - started).total_seconds()
    # Allow 10s grace for network latency
    timed_out = elapsed > (assessment.time_limit_seconds + 10)

    # Validate answers only against this session's questions
    valid_answers = {
        qid: ans
        for qid, ans in payload.answers.items()
        if qid in ASSESSMENT_QUESTION_MAP and qid in assessment.question_ids
    }
    evaluation = evaluate_assessment_level(assessment.question_ids, valid_answers)

    passed = evaluation["passed"] and not timed_out
    recommended_level = evaluation["recommended_level"] if passed else 1
    proficiency_label = (
        evaluation["proficiency_label"]
        if passed
        else "Trial Incomplete — Starting at Level 1 (Python Fundamentals)"
    )

    xp_awarded = 0
    new_achievements: list[AchievementOut] = []
    user = current_user

    # Award assessment XP only on first completed assessment
    if not current_user.assessment_completed:
        xp_awarded = 40 + (evaluation["score"] * 10) if passed else 20
        user, _, xp_achs = _award_xp(
            db,
            user,
            xp_awarded,
            source="assessment",
            reference_id=str(assessment.id),
            description=f"Completed Skill Assessment ({evaluation['score']}/{evaluation['total_questions']})",
        )
        new_achievements.extend(xp_achs)

    updated_doc = db["users"].find_one_and_update(
        {"id": user.id},
        {
            "$set": {
                "skill_self_rating": assessment.self_rating,
                "assessed_level": max(user.assessed_level, recommended_level),
                "assessment_completed": True,
                "assessment_score": evaluation["score"],
            }
        },
        return_document=ReturnDocument.AFTER,
    )
    if updated_doc:
        user = UserDoc.model_validate(updated_doc)

    if passed:
        _grant_cosmetic(db, user.id, "emerald_scarf")
        ach = _grant_achievement(db, user.id, "trial_tested")
        if ach:
            new_achievements.append(ach)

    db["assessments"].update_one(
        {"id": assessment.id},
        {
            "$set": {
                "submitted_at": now,
                "score": evaluation["score"],
                "answered_count": evaluation["answered_count"],
                "passed": passed,
                "recommended_level": recommended_level,
                "xp_awarded": xp_awarded,
            }
        },
    )

    if timed_out:
        mascot_msg = (
            "Time slipped away! No worries—I've unlocked Level 1 so we can build speed together."
        )
    elif not evaluation["passed"]:
        mascot_msg = (
            f"You answered {evaluation['answered_count']}/{assessment.min_answers_required} required questions. "
            "Let's begin at Level 1 and rekindle our powers step by step!"
        )
    elif recommended_level >= 3:
        mascot_msg = (
            f"Whoa—{evaluation['score']}/{evaluation['total_questions']} correct! "
            f"My astral feathers are tingling! Levels 1–{recommended_level} are unlocked for you."
        )
    else:
        mascot_msg = (
            f"Solid trial ({evaluation['score']}/{evaluation['total_questions']})! "
            f"I've calibrated your path starting at Level {recommended_level} and gifted you the Wayfarer Scarf."
        )

    # Reload user to include newly granted cosmetic
    refreshed = db["users"].find_one({"id": user.id})
    if refreshed:
        user = UserDoc.model_validate(refreshed)

    return AssessmentSubmitResponse(
        assessment_id=assessment.id,
        passed=passed,
        timed_out=timed_out,
        score=evaluation["score"],
        total_questions=evaluation["total_questions"],
        answered_count=evaluation["answered_count"],
        accuracy_pct=evaluation["accuracy_pct"],
        self_rating=assessment.self_rating,
        recommended_level=recommended_level,
        proficiency_label=proficiency_label,
        xp_awarded=xp_awarded,
        mascot_message=mascot_msg,
        user=_build_user_out(db, user),
        new_achievements=new_achievements,
    )


# ---------------------------------------------------------------------------
# Dashboard & Character/Mascot Progression Endpoints
# ---------------------------------------------------------------------------


@app.get("/api/dashboard", response_model=DashboardOut)
def get_dashboard(
    current_user: UserDoc = Depends(get_current_user),
    db: Database[dict[str, Any]] = Depends(get_db),
):
    modules = _all_modules_sorted(db)
    completed_ids = _completed_lesson_ids(db, current_user)
    unlocked_ids = _compute_unlocked_module_ids(modules, current_user, completed_ids)

    all_lessons = [lesson for mod in modules for lesson in mod.lessons]
    total_lessons = len(all_lessons)
    completed_count = sum(1 for lesson in all_lessons if lesson.id in completed_ids)
    overall_pct = int(round((completed_count / max(1, total_lessons)) * 100))

    # Find the next uncompleted lesson in an unlocked module
    next_lesson_out: LessonOut | None = None
    for mod in modules:
        if mod.id not in unlocked_ids:
            continue
        for lesson in sorted(mod.lessons, key=lambda l: l.order_index):
            if lesson.id not in completed_ids:
                next_lesson_out = LessonOut(
                    id=lesson.id,
                    module_id=lesson.module_id,
                    order_index=lesson.order_index,
                    title=lesson.title,
                    lesson_type=lesson.lesson_type,
                    is_milestone=lesson.is_milestone,
                    concept_intro=lesson.concept_intro,
                    mascot_tip=lesson.mascot_tip,
                    prompt=lesson.prompt,
                    starter_code=lesson.starter_code,
                    choices=list(lesson.choices),
                    xp_reward=lesson.xp_reward,
                    is_completed=False,
                )
                break
        if next_lesson_out is not None:
            break

    recent_txs = [
        XPTransactionOut(
            id=int(tx["id"]),
            amount=int(tx["amount"]),
            source=tx["source"],
            description=tx.get("description", ""),
            created_at=tx["created_at"],
        )
        for tx in db["xp_transactions"]
        .find({"user_id": current_user.id})
        .sort("created_at", DESCENDING)
        .limit(8)
    ]

    # Compute current all-time rank
    higher_xp_count = db["users"].count_documents({"xp": {"$gt": current_user.xp}})
    rank_all_time = higher_xp_count + 1

    user_out = _build_user_out(db, current_user)
    return DashboardOut(
        user=user_out,
        character_info=_build_character_out(current_user.character_class),
        mascot_current=_build_mascot_stage(user_out.mascot_stage),
        total_lessons=total_lessons,
        completed_lessons_count=completed_count,
        overall_progress_pct=overall_pct,
        next_lesson=next_lesson_out,
        recent_xp=recent_txs,
        achievements=_user_achievements_list(db, current_user.id),
        rank_all_time=rank_all_time,
    )


@app.get("/api/progression", response_model=ProgressionOut)
def get_progression(
    current_user: UserDoc = Depends(get_current_user),
    db: Database[dict[str, Any]] = Depends(get_db),
):
    user_out = _build_user_out(db, current_user)
    evo = get_evolution_progress(current_user.xp)

    cosmetics = [
        CosmeticOut(
            **meta,
            unlocked=cid in current_user.unlocked_cosmetics,
            equipped=cid in current_user.equipped_cosmetics,
        )
        for cid, meta in COSMETICS_CATALOG.items()
    ]

    recent_txs = [
        XPTransactionOut(
            id=int(tx["id"]),
            amount=int(tx["amount"]),
            source=tx["source"],
            description=tx.get("description", ""),
            created_at=tx["created_at"],
        )
        for tx in db["xp_transactions"]
        .find({"user_id": current_user.id})
        .sort("created_at", DESCENDING)
        .limit(12)
    ]

    return ProgressionOut(
        user=user_out,
        character_info=_build_character_out(current_user.character_class),
        current_evolution_stage=evo["stage"],
        next_evolution_xp=evo["next_stage_xp"],
        evolution_progress_pct=evo["progress_pct"],
        mascot_current=_build_mascot_stage(user_out.mascot_stage),
        mascot_stages=[MascotStageOut(**m) for m in MASCOT_STAGES],
        cosmetics=cosmetics,
        achievements=_user_achievements_list(db, current_user.id),
        recent_xp=recent_txs,
    )


# ---------------------------------------------------------------------------
# Curriculum & Lesson Endpoints (With Strict Prerequisite Enforcement)
# ---------------------------------------------------------------------------


@app.get("/api/curriculum", response_model=CurriculumOut)
def get_curriculum(
    user: UserDoc | None = Depends(get_optional_user),
    db: Database[dict[str, Any]] = Depends(get_db),
):
    modules = _all_modules_sorted(db)
    completed_ids = _completed_lesson_ids(db, user)
    unlocked_ids = _compute_unlocked_module_ids(modules, user, completed_ids)
    serialized = [_serialize_module(m, unlocked_ids, completed_ids, user) for m in modules]
    total_xp = sum(m.xp_reward for m in modules)
    return CurriculumOut(modules=serialized, total_xp_available=total_xp)


@app.get("/api/curriculum/modules/{module_id}", response_model=ModuleOut)
def get_module_detail(
    module_id: int,
    user: UserDoc | None = Depends(get_optional_user),
    db: Database[dict[str, Any]] = Depends(get_db),
):
    if module_id > 1 and user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Create a free account or sign in to unlock modules beyond Level 1.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    modules = _all_modules_sorted(db)
    module = next((m for m in modules if m.id == module_id), None)
    if module is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Module not found.")

    completed_ids = _completed_lesson_ids(db, user)
    unlocked_ids = _compute_unlocked_module_ids(modules, user, completed_ids)

    if module.id not in unlocked_ids:
        if user is None:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Authentication required for this level.",
                headers={"WWW-Authenticate": "Bearer"},
            )
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Level {module.order_index} is locked. Complete the Level {module.order_index - 1} Star Trial first!",
        )

    return _serialize_module(module, unlocked_ids, completed_ids, user)


@app.post("/api/lessons/run", response_model=CodeRunResponse)
def run_code_snippet(payload: CodeRunRequest):
    result = execute_python_safely(payload.code)
    return CodeRunResponse(success=result.success, stdout=result.stdout, error=result.error)


@app.post("/api/lessons/submit", response_model=LessonSubmitResponse)
def submit_lesson(
    payload: LessonSubmitRequest,
    user: UserDoc | None = Depends(get_optional_user),
    db: Database[dict[str, Any]] = Depends(get_db),
):
    if payload.module_id > 1 and user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Please sign in to submit lessons beyond Level 1.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    modules = _all_modules_sorted(db)
    module = next((m for m in modules if m.id == payload.module_id), None)
    if module is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Lesson not found.")

    completed_ids = _completed_lesson_ids(db, user)
    unlocked_ids = _compute_unlocked_module_ids(modules, user, completed_ids)
    if module.id not in unlocked_ids:
        if user is None:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Please sign in to submit lessons beyond Level 1.",
                headers={"WWW-Authenticate": "Bearer"},
            )
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Level {module.order_index} is locked. Complete the Level {module.order_index - 1} Star Trial first!",
        )

    lesson: LessonDoc | None = next(
        (item for item in module.lessons if item.id == payload.lesson_id), None
    )
    if lesson is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Lesson not found.")

    stdout = ""
    error = None
    correct = False
    mascot_feedback = ""

    if lesson.lesson_type == "quiz":
        if payload.selected_choice_index is None:
            return LessonSubmitResponse(
                correct=False,
                xp_earned=0,
                total_xp=user.xp if user else None,
                mascot_feedback="Pick one of the answer choices before checking!",
            )
        correct = payload.selected_choice_index == lesson.correct_choice_index
        mascot_feedback = (
            "Hoot-ray! Nailed it—your Python instincts are razor sharp!"
            if correct
            else f"Not quite! Hint: {lesson.mascot_tip}"
        )
    else:
        code = (payload.code or "").strip()
        if not code:
            return LessonSubmitResponse(
                correct=False,
                xp_earned=0,
                total_xp=user.xp if user else None,
                mascot_feedback="Your editor is empty! Write a Python spell and run it.",
            )
        result = execute_python_safely(code)
        stdout = result.stdout
        error = result.error

        if not result.success:
            return LessonSubmitResponse(
                correct=False,
                xp_earned=0,
                total_xp=user.xp if user else None,
                mascot_feedback="Whoops, Python hit a snag! Check the error console and try again.",
                stdout=stdout,
                error=error,
            )

        missing_kw = [kw for kw in lesson.expected_keywords if kw not in code]
        actual_out = stdout.strip()
        expected_out = lesson.expected_output.strip()

        if missing_kw:
            correct = False
            mascot_feedback = (
                f"Your code ran, but make sure you use `{missing_kw[0]}` in your solution!"
            )
        elif actual_out == expected_out:
            correct = True
            mascot_feedback = (
                "Pure Python magic! Output matched perfectly—my spiritual aura grows brighter!"
            )
        else:
            correct = False
            mascot_feedback = (
                f"Almost there! Expected `{expected_out}` but got `{actual_out or '(nothing)'}`."
            )

    xp_earned = 0
    leveled_up = False
    new_level: int | None = None
    evolved = False
    evolution_stage: int | None = None
    mascot_stage: int | None = None
    unlocked_next_module: int | None = None
    new_achievements: list[AchievementOut] = []

    if correct:
        if user is not None:
            progress = UserProgressDoc(
                user_id=user.id,
                lesson_id=lesson.id,
                module_id=lesson.module_id,
                completed=True,
                xp_earned=lesson.xp_reward,
            )
            try:
                db["user_progress"].insert_one(progress.model_dump())
            except DuplicateKeyError:
                mascot_feedback = (
                    "Already mastered—and still sharp! Keep advancing along the quest path."
                )
            else:
                user, xp_meta, xp_achs = _award_xp(
                    db,
                    user,
                    lesson.xp_reward,
                    source="lesson",
                    reference_id=f"lesson:{lesson.id}",
                    description=f"Cleared {lesson.title}",
                )
                xp_earned = lesson.xp_reward
                leveled_up = xp_meta["leveled_up"]
                new_level = xp_meta["new_level"]
                evolved = xp_meta["evolved"]
                evolution_stage = xp_meta["evolution_stage"]
                mascot_stage = xp_meta["mascot_stage"]
                new_achievements.extend(xp_achs)

                first_ach = _grant_achievement(db, user.id, "first_spark")
                if first_ach:
                    new_achievements.append(first_ach)

                if lesson.is_milestone:
                    chap_ach = _grant_achievement(
                        db, user.id, f"chapter_{module.order_index}_master"
                    )
                    if chap_ach:
                        new_achievements.append(chap_ach)
                    next_mod = next(
                        (m for m in modules if m.order_index == module.order_index + 1), None
                    )
                    if next_mod and next_mod.id not in unlocked_ids:
                        unlocked_next_module = next_mod.id
                        mascot_feedback = (
                            f"Star Milestone conquered! You unlocked {next_mod.title}!"
                        )
        else:
            xp_earned = lesson.xp_reward
            mascot_feedback += " Sign in to save this XP to your Pyrex profile!"

    return LessonSubmitResponse(
        correct=correct,
        xp_earned=xp_earned,
        total_xp=user.xp if user else None,
        mascot_feedback=mascot_feedback,
        stdout=stdout,
        error=error,
        leveled_up=leveled_up,
        new_level=new_level,
        evolved=evolved,
        evolution_stage=evolution_stage,
        mascot_stage=mascot_stage,
        unlocked_next_module=unlocked_next_module,
        new_achievements=new_achievements,
    )


# ---------------------------------------------------------------------------
# Leaderboard Endpoint (Real MongoDB Data — Weekly & All-Time)
# ---------------------------------------------------------------------------


@app.get("/api/leaderboard", response_model=LeaderboardOut)
def get_leaderboard(
    period: str = Query(default="all_time", pattern=r"^(all_time|weekly)$"),
    user: UserDoc | None = Depends(get_optional_user),
    db: Database[dict[str, Any]] = Depends(get_db),
):
    entries: list[LeaderboardEntryOut] = []
    current_rank: int | None = None

    if period == "weekly":
        cutoff = datetime.now(timezone.utc) - timedelta(days=7)
        pipeline = [
            {"$match": {"created_at": {"$gte": cutoff}}},
            {"$group": {"_id": "$user_id", "weekly_xp": {"$sum": "$amount"}}},
            {"$sort": {"weekly_xp": -1}},
            {"$limit": 30},
        ]
        agg_rows = list(db["xp_transactions"].aggregate(pipeline))
        user_ids = [int(r["_id"]) for r in agg_rows]
        users_map = {
            int(u["id"]): u for u in db["users"].find({"id": {"$in": user_ids}})
        }

        for idx, row in enumerate(agg_rows, start=1):
            uid = int(row["_id"])
            u = users_map.get(uid)
            if not u:
                continue
            lvl = compute_level_info(int(u.get("xp", 0)))
            is_me = user is not None and uid == user.id
            if is_me:
                current_rank = idx
            entries.append(
                LeaderboardEntryOut(
                    rank=idx,
                    user_id=uid,
                    username=u["username"],
                    character_class=u.get("character_class") or "wanderer",
                    character_level=lvl["character_level"],
                    evolution_stage=lvl["evolution_stage"],
                    xp=int(row["weekly_xp"]),
                    streak=int(u.get("streak", 1)),
                    avatar_color=u.get("avatar_color", "#FF9600"),
                    is_current_user=is_me,
                )
            )
    else:
        cursor = db["users"].find({}).sort([("xp", DESCENDING), ("id", ASCENDING)]).limit(30)
        for idx, u in enumerate(cursor, start=1):
            uid = int(u["id"])
            xp_val = int(u.get("xp", 0))
            lvl = compute_level_info(xp_val)
            is_me = user is not None and uid == user.id
            if is_me:
                current_rank = idx
            entries.append(
                LeaderboardEntryOut(
                    rank=idx,
                    user_id=uid,
                    username=u["username"],
                    character_class=u.get("character_class") or "wanderer",
                    character_level=lvl["character_level"],
                    evolution_stage=lvl["evolution_stage"],
                    xp=xp_val,
                    streak=int(u.get("streak", 1)),
                    avatar_color=u.get("avatar_color", "#FF9600"),
                    is_current_user=is_me,
                )
            )

    return LeaderboardOut(period=period, entries=entries, current_user_rank=current_rank)


# ---------------------------------------------------------------------------
# Competitive Events Endpoints
# ---------------------------------------------------------------------------


@app.get("/api/events", response_model=list[EventSummaryOut])
def list_events(
    user: UserDoc | None = Depends(get_optional_user),
    db: Database[dict[str, Any]] = Depends(get_db),
):
    events = [EventDoc.model_validate(d) for d in db["events"].find({}).sort("id", ASCENDING)]
    results: list[EventSummaryOut] = []

    for ev in events:
        rankings = _event_leaderboard(db, ev.id)
        user_best = None
        user_rank = None
        if user is not None:
            for r in rankings:
                if r.user_id == user.id:
                    user_best = r.score
                    user_rank = r.rank
                    break

        cosmetic_out = None
        if ev.reward_cosmetic_id and ev.reward_cosmetic_id in COSMETICS_CATALOG:
            meta = COSMETICS_CATALOG[ev.reward_cosmetic_id]
            unlocked = user is not None and ev.reward_cosmetic_id in user.unlocked_cosmetics
            equipped = user is not None and ev.reward_cosmetic_id in user.equipped_cosmetics
            cosmetic_out = CosmeticOut(**meta, unlocked=unlocked, equipped=equipped)

        results.append(
            EventSummaryOut(
                id=ev.id,
                slug=ev.slug,
                title=ev.title,
                category=ev.category,
                description=ev.description,
                difficulty=ev.difficulty,
                time_limit_seconds=ev.time_limit_seconds,
                question_count=len(ev.questions),
                xp_reward=ev.xp_reward,
                reward_cosmetic=cosmetic_out,
                theme_color=ev.theme_color,
                status=ev.status,
                participant_count=db["event_entries"].count_documents({"event_id": ev.id}),
                user_best_score=user_best,
                user_rank=user_rank,
            )
        )
    return results


@app.get("/api/events/{event_id}", response_model=EventDetailOut)
def get_event_detail(
    event_id: int,
    user: UserDoc | None = Depends(get_optional_user),
    db: Database[dict[str, Any]] = Depends(get_db),
):
    raw = db["events"].find_one({"id": event_id})
    if raw is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found.")
    ev = EventDoc.model_validate(raw)
    rankings = _event_leaderboard(db, ev.id)

    user_best = None
    user_rank = None
    if user is not None:
        for r in rankings:
            if r.user_id == user.id:
                user_best = r.score
                user_rank = r.rank
                break

    cosmetic_out = None
    if ev.reward_cosmetic_id and ev.reward_cosmetic_id in COSMETICS_CATALOG:
        meta = COSMETICS_CATALOG[ev.reward_cosmetic_id]
        unlocked = user is not None and ev.reward_cosmetic_id in user.unlocked_cosmetics
        equipped = user is not None and ev.reward_cosmetic_id in user.equipped_cosmetics
        cosmetic_out = CosmeticOut(**meta, unlocked=unlocked, equipped=equipped)

    return EventDetailOut(
        id=ev.id,
        slug=ev.slug,
        title=ev.title,
        category=ev.category,
        description=ev.description,
        difficulty=ev.difficulty,
        time_limit_seconds=ev.time_limit_seconds,
        question_count=len(ev.questions),
        xp_reward=ev.xp_reward,
        reward_cosmetic=cosmetic_out,
        theme_color=ev.theme_color,
        status=ev.status,
        participant_count=db["event_entries"].count_documents({"event_id": ev.id}),
        user_best_score=user_best,
        user_rank=user_rank,
        questions=[
            EventQuestionOut(
                id=q.id,
                prompt=q.prompt,
                code_snippet=q.code_snippet,
                choices=q.choices,
                points=q.points,
            )
            for q in ev.questions
        ],
        leaderboard=rankings,
    )


@app.post("/api/events/{event_id}/submit", response_model=EventSubmitResponse)
def submit_event_entry(
    event_id: int,
    payload: EventSubmitRequest,
    current_user: UserDoc = Depends(get_current_user),
    db: Database[dict[str, Any]] = Depends(get_db),
):
    raw = db["events"].find_one({"id": event_id})
    if raw is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found.")
    ev = EventDoc.model_validate(raw)

    correct_count = 0
    score = 0
    for q in ev.questions:
        selected = payload.answers.get(q.id)
        if selected is not None and selected == q.correct_index:
            correct_count += 1
            score += q.points

    total_questions = len(ev.questions)
    accuracy = correct_count / max(1, total_questions)
    clamped_time = min(payload.time_taken_seconds, ev.time_limit_seconds)

    existing_entry = db["event_entries"].find_one(
        {"event_id": ev.id, "user_id": current_user.id}
    )

    xp_awarded = 0
    unlocked_cosmetic: CosmeticOut | None = None
    new_achievements: list[AchievementOut] = []
    user = current_user

    # Award XP proportionally on first attempt (or if improving score significantly on replay)
    if existing_entry is None:
        xp_awarded = max(25, int(round(ev.xp_reward * max(0.3, accuracy))))
        user, _, xp_achs = _award_xp(
            db,
            user,
            xp_awarded,
            source="event",
            reference_id=f"event:{ev.id}",
            description=f"Competed in {ev.title} ({correct_count}/{total_questions})",
        )
        new_achievements.extend(xp_achs)

    # Grant cosmetic reward if participant scored at least 50%
    if accuracy >= 0.5 and ev.reward_cosmetic_id:
        unlocked_cosmetic = _grant_cosmetic(db, user.id, ev.reward_cosmetic_id)

    # Store best attempt in event_entries
    should_save = (
        existing_entry is None
        or score > int(existing_entry["score"])
        or (
            score == int(existing_entry["score"])
            and clamped_time < int(existing_entry["time_taken_seconds"])
        )
    )
    if should_save:
        entry_doc = EventEntryDoc(
            event_id=ev.id,
            user_id=user.id,
            score=score,
            correct_count=correct_count,
            total_questions=total_questions,
            time_taken_seconds=clamped_time,
            xp_awarded=xp_awarded or int(existing_entry.get("xp_awarded", 0) if existing_entry else 0),
            reward_cosmetic_id=ev.reward_cosmetic_id if accuracy >= 0.5 else None,
        )
        db["event_entries"].replace_one(
            {"event_id": ev.id, "user_id": user.id},
            entry_doc.model_dump(),
            upsert=True,
        )

    ach_c = _grant_achievement(db, user.id, "arena_challenger")
    if ach_c:
        new_achievements.append(ach_c)
    if accuracy >= 0.8:
        ach_champ = _grant_achievement(db, user.id, "arena_champion")
        if ach_champ:
            new_achievements.append(ach_champ)

    rankings = _event_leaderboard(db, ev.id)
    my_rank = next((r.rank for r in rankings if r.user_id == user.id), len(rankings))

    refreshed = db["users"].find_one({"id": user.id})
    if refreshed:
        user = UserDoc.model_validate(refreshed)

    if accuracy >= 0.8:
        feedback = f"Legendary run! {correct_count}/{total_questions} solved in {clamped_time}s — you claimed Rank #{my_rank}!"
    elif accuracy >= 0.5:
        feedback = f"Great battle! {correct_count}/{total_questions} solved — you unlocked the event reward!"
    else:
        feedback = f"Valiant effort ({correct_count}/{total_questions})! Sharpen your skills in the Quest Map and challenge again for the cosmetic reward."

    return EventSubmitResponse(
        event_id=ev.id,
        score=score,
        correct_count=correct_count,
        total_questions=total_questions,
        time_taken_seconds=clamped_time,
        xp_awarded=xp_awarded,
        unlocked_cosmetic=unlocked_cosmetic,
        rank=my_rank,
        mascot_feedback=feedback,
        user=_build_user_out(db, user),
        leaderboard=rankings,
        new_achievements=new_achievements,
    )


# ---------------------------------------------------------------------------
# Community Guild Endpoints
# ---------------------------------------------------------------------------


@app.get("/api/community", response_model=list[CommunityPostOut])
def list_community_posts(
    tag: str | None = Query(default=None),
    user: UserDoc | None = Depends(get_optional_user),
    db: Database[dict[str, Any]] = Depends(get_db),
):
    query: dict[str, Any] = {}
    if tag and tag != "All":
        query["tag"] = tag
    docs = db["community_posts"].find(query).sort("created_at", DESCENDING).limit(40)
    uid = user.id if user else -1

    return [
        CommunityPostOut(
            id=int(d["id"]),
            user_id=int(d["user_id"]),
            username=d["username"],
            character_class=d.get("character_class") or "wanderer",
            title=d["title"],
            body=d["body"],
            tag=d.get("tag", "Tips"),
            likes=len(d.get("liked_by", [])),
            liked_by_me=uid in d.get("liked_by", []),
            created_at=d["created_at"],
        )
        for d in docs
    ]


@app.post("/api/community", response_model=CommunityPostOut, status_code=status.HTTP_201_CREATED)
def create_community_post(
    payload: CommunityPostCreate,
    current_user: UserDoc = Depends(get_current_user),
    db: Database[dict[str, Any]] = Depends(get_db),
):
    post = CommunityPostDoc(
        id=get_next_sequence(db, "community_posts"),
        user_id=current_user.id,
        username=current_user.username,
        character_class=current_user.character_class or "wanderer",
        title=payload.title.strip(),
        body=payload.body.strip(),
        tag=payload.tag,
        liked_by=[current_user.id],
    )
    db["community_posts"].insert_one(post.model_dump())
    _grant_achievement(db, current_user.id, "community_voice")

    return CommunityPostOut(
        id=post.id,
        user_id=post.user_id,
        username=post.username,
        character_class=post.character_class,
        title=post.title,
        body=post.body,
        tag=post.tag,
        likes=1,
        liked_by_me=True,
        created_at=post.created_at,
    )


@app.post("/api/community/{post_id}/like", response_model=CommunityPostOut)
def toggle_like_community_post(
    post_id: int,
    current_user: UserDoc = Depends(get_current_user),
    db: Database[dict[str, Any]] = Depends(get_db),
):
    doc = db["community_posts"].find_one({"id": post_id})
    if doc is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Post not found.")

    liked_by: list[int] = list(doc.get("liked_by", []))
    if current_user.id in liked_by:
        liked_by.remove(current_user.id)
    else:
        liked_by.append(current_user.id)

    db["community_posts"].update_one({"id": post_id}, {"$set": {"liked_by": liked_by}})
    return CommunityPostOut(
        id=int(doc["id"]),
        user_id=int(doc["user_id"]),
        username=doc["username"],
        character_class=doc.get("character_class") or "wanderer",
        title=doc["title"],
        body=doc["body"],
        tag=doc.get("tag", "Tips"),
        likes=len(liked_by),
        liked_by_me=current_user.id in liked_by,
        created_at=doc["created_at"],
    )
