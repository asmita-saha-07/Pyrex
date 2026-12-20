# Pyrex Backend (FastAPI + MongoDB)

FastAPI + PyMongo (MongoDB Atlas) backend powering **Pyrex**, a gamified Python learning platform.

## Architecture

- `main.py` — FastAPI application, CORS setup, auth/curriculum/lesson endpoints
- `models.py` — Pydantic v2 document models (`UserDoc`, `ModuleDoc`, `LessonDoc`, `UserProgressDoc`)
- `schemas.py` — Pydantic v2 API request/response schemas
- `auth.py` — `bcrypt` password hashing and `HS256` JWT helpers
- `database.py` — PyMongo client lifecycle, index creation, atomic ID counters, and `get_db` dependency
- `sandbox.py` — AST-validated isolated subprocess runner for beginner Python code
- `seed.py` — Idempotent 4-chapter Python RPG curriculum seeder (embeds lessons inside `modules`)

## MongoDB Collections

- `modules` — Curriculum chapters with embedded `lessons` array
- `users` — Learner accounts (`id`, `email`, `username`, `xp`, `streak`, etc.)
- `user_progress` — Completed lesson records with a unique `(user_id, lesson_id)` index
- `counters` — Atomic integer sequence counters for API-compatible numeric IDs

## Local Setup

1. Copy `.env.example` to `.env` and fill in your MongoDB Atlas `MONGODB_URI`:

```bash
cd backend
cp .env.example .env
```

2. Create a virtual environment, install dependencies, and run the server:

```bash
python -m venv .venv
# Windows PowerShell: .\.venv\Scripts\Activate.ps1
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

## Run Tests

Tests use an isolated temporary database (`pyrex_test_<id>`) on your configured MongoDB instance and drop it automatically on teardown:

```bash
pytest -v
```
