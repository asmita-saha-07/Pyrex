import os
from contextlib import asynccontextmanager
from typing import Any

from fastapi import Depends, FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from pymongo import ASCENDING, ReturnDocument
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
from models import LessonDoc, ModuleDoc, UserDoc, UserProgressDoc
from sandbox import execute_python_safely
from schemas import (
    CodeRunRequest,
    CodeRunResponse,
    CurriculumOut,
    LessonOut,
    LessonSubmitRequest,
    LessonSubmitResponse,
    ModuleOut,
    TokenResponse,
    UserLogin,
    UserOut,
    UserRegister,
)
from seed import seed_curriculum


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Connect to MongoDB, ensure indexes, and seed Python curriculum on startup."""
    db = connect_db()
    seed_curriculum(db)
    try:
        yield
    finally:
        close_db()


app = FastAPI(
    title="Pyrex API",
    description="Gamified Python learning backend for Pyrex",
    version="1.0.0",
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


def _build_user_out(db: Database[dict[str, Any]], user: UserDoc) -> UserOut:
    completed_ids = sorted(_completed_lesson_ids(db, user))
    module_ids = [
        int(doc["id"])
        for doc in db["modules"].find({}, {"_id": 0, "id": 1}).sort("order_index", ASCENDING)
    ]
    return UserOut(
        id=user.id,
        email=user.email,
        username=user.username,
        xp=user.xp,
        streak=user.streak,
        avatar_color=user.avatar_color,
        unlocked_modules=module_ids,
        completed_lesson_ids=completed_ids,
    )


def _serialize_module(
    module: ModuleDoc, user: UserDoc | None, completed_ids: set[int]
) -> ModuleOut:
    is_locked = module.order_index > 1 and user is None
    lessons_out = [
        LessonOut(
            id=lesson.id,
            module_id=lesson.module_id,
            order_index=lesson.order_index,
            title=lesson.title,
            lesson_type=lesson.lesson_type,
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
        lessons=lessons_out,
    )


@app.get("/api/health")
def health_check():
    return {"status": "ok", "service": "pyrex-api", "database": "mongodb"}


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


@app.get("/api/curriculum", response_model=CurriculumOut)
def get_curriculum(
    user: UserDoc | None = Depends(get_optional_user),
    db: Database[dict[str, Any]] = Depends(get_db),
):
    modules = [
        ModuleDoc.model_validate(doc)
        for doc in db["modules"].find({}).sort("order_index", ASCENDING)
    ]
    completed_ids = _completed_lesson_ids(db, user)
    serialized = [_serialize_module(m, user, completed_ids) for m in modules]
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
            detail="Create a free account or sign in to unlock modules beyond Module 1.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    doc = db["modules"].find_one({"id": module_id})
    if doc is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Module not found.")

    module = ModuleDoc.model_validate(doc)
    if module.order_index > 1 and user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required for this module.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    completed_ids = _completed_lesson_ids(db, user)
    return _serialize_module(module, user, completed_ids)


@app.post("/api/lessons/run", response_model=CodeRunResponse)
def run_code_snippet(payload: CodeRunRequest):
    result = execute_python_safely(payload.code)
    return CodeRunResponse(success=result.success, stdout=result.stdout, error=result.error)


def _find_embedded_lesson(
    db: Database[dict[str, Any]], module_id: int, lesson_id: int
) -> LessonDoc | None:
    module_doc = db["modules"].find_one({"id": module_id})
    if module_doc is None:
        return None
    module = ModuleDoc.model_validate(module_doc)
    for lesson in module.lessons:
        if lesson.id == lesson_id:
            return lesson
    return None


@app.post("/api/lessons/submit", response_model=LessonSubmitResponse)
def submit_lesson(
    payload: LessonSubmitRequest,
    user: UserDoc | None = Depends(get_optional_user),
    db: Database[dict[str, Any]] = Depends(get_db),
):
    if payload.module_id > 1 and user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Please sign in to submit lessons beyond Module 1.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    lesson = _find_embedded_lesson(db, payload.module_id, payload.lesson_id)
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
                "Pure Python magic! Output matched perfectly—keep that streak blazing!"
            )
        else:
            correct = False
            mascot_feedback = (
                f"Almost there! Expected `{expected_out}` but got `{actual_out or '(nothing)'}`."
            )

    xp_earned = 0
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
                    "Already mastered—and still sharp! Keep advancing along the path."
                )
            else:
                updated_doc = db["users"].find_one_and_update(
                    {"id": user.id},
                    {"$inc": {"xp": lesson.xp_reward}},
                    return_document=ReturnDocument.AFTER,
                )
                if updated_doc is not None:
                    user = UserDoc.model_validate(updated_doc)
                xp_earned = lesson.xp_reward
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
    )
