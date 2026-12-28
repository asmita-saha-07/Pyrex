import os
from pathlib import Path
from typing import Any

import certifi
from dotenv import load_dotenv
from pymongo import ASCENDING, MongoClient, ReturnDocument
from pymongo.database import Database

# Load backend/.env without overriding already-set environment variables (e.g., pytest overrides)
load_dotenv(Path(__file__).resolve().parent / ".env", override=False)

_client: MongoClient[dict[str, Any]] | None = None
_database: Database[dict[str, Any]] | None = None


def get_mongodb_uri() -> str:
    uri = os.getenv("MONGODB_URI", "").strip()
    if not uri or "<username>" in uri or "<password>" in uri or "<cluster>" in uri:
        raise RuntimeError(
            "MONGODB_URI is not configured. Set a valid MongoDB Atlas connection string "
            "in backend/.env (see backend/.env.example)."
        )
    return uri


def get_mongodb_db_name() -> str:
    return os.getenv("MONGODB_DB_NAME", "pyrex").strip() or "pyrex"


def _build_client(uri: str) -> MongoClient[dict[str, Any]]:
    lower_uri = uri.lower()
    client_kwargs: dict[str, Any] = {
        "serverSelectionTimeoutMS": 10000,
    }
    if lower_uri.startswith("mongodb+srv://") or "tls=true" in lower_uri or "ssl=true" in lower_uri:
        client_kwargs["tlsCAFile"] = certifi.where()
    return MongoClient(uri, **client_kwargs)


def ensure_indexes(db: Database[dict[str, Any]]) -> None:
    """Ensure all required MongoDB indexes exist (idempotent)."""
    db["users"].create_index([("id", ASCENDING)], unique=True, name="uq_users_id")
    db["users"].create_index([("email", ASCENDING)], unique=True, name="uq_users_email")
    db["users"].create_index([("username", ASCENDING)], unique=True, name="uq_users_username")
    # Backfill username_lower for existing user records so case-insensitive uniqueness is index-enforced
    for raw_u in db["users"].find(
        {"$or": [{"username_lower": {"$exists": False}}, {"username_lower": ""}]},
        {"_id": 1, "username": 1},
    ):
        uname = str(raw_u.get("username", "")).strip().lower()
        if uname:
            db["users"].update_one({"_id": raw_u["_id"]}, {"$set": {"username_lower": uname}})
    db["users"].create_index(
        [("username_lower", ASCENDING)],
        unique=True,
        partialFilterExpression={"username_lower": {"$type": "string", "$gt": ""}},
        name="uq_users_username_lower",
    )

    db["modules"].create_index([("id", ASCENDING)], unique=True, name="uq_modules_id")
    db["modules"].create_index(
        [("order_index", ASCENDING)], unique=True, name="uq_modules_order_index"
    )
    db["modules"].create_index([("slug", ASCENDING)], unique=True, name="uq_modules_slug")
    db["modules"].create_index([("lessons.id", ASCENDING)], name="idx_modules_lessons_id")

    db["user_progress"].create_index(
        [("user_id", ASCENDING), ("lesson_id", ASCENDING)],
        unique=True,
        name="uq_user_progress_user_lesson",
    )
    db["user_progress"].create_index([("user_id", ASCENDING)], name="idx_user_progress_user_id")

    db["xp_transactions"].create_index([("user_id", ASCENDING)], name="idx_xp_tx_user_id")
    db["xp_transactions"].create_index([("created_at", ASCENDING)], name="idx_xp_tx_created_at")

    db["assessments"].create_index([("id", ASCENDING)], unique=True, name="uq_assessments_id")
    db["assessments"].create_index([("user_id", ASCENDING)], name="idx_assessments_user_id")

    db["events"].create_index([("id", ASCENDING)], unique=True, name="uq_events_id")
    db["event_entries"].create_index(
        [("event_id", ASCENDING), ("user_id", ASCENDING)],
        unique=True,
        name="uq_event_entries_event_user",
    )

    db["user_achievements"].create_index(
        [("user_id", ASCENDING), ("achievement_id", ASCENDING)],
        unique=True,
        name="uq_user_achievements_user_ach",
    )

    db["community_posts"].create_index([("id", ASCENDING)], unique=True, name="uq_community_id")

    db["curriculum_documents"].create_index(
        [("id", ASCENDING)], unique=True, name="uq_curriculum_docs_id"
    )
    db["curriculum_documents"].create_index(
        [("is_active", ASCENDING)], name="idx_curriculum_docs_active"
    )

    db["quiz_sessions"].create_index([("id", ASCENDING)], unique=True, name="uq_quiz_sessions_id")
    db["quiz_sessions"].create_index(
        [("user_id", ASCENDING), ("started_at", ASCENDING)], name="idx_quiz_sessions_user"
    )
    db["quiz_sessions"].create_index(
        [("started_at", ASCENDING)],
        expireAfterSeconds=30 * 24 * 3600,
        name="ttl_quiz_sessions_30d",
    )

    db["question_history"].create_index(
        [("user_id", ASCENDING), ("scope", ASCENDING), ("seen_at", ASCENDING)],
        name="idx_qhistory_user_scope",
    )
    db["question_history"].create_index(
        [("user_id", ASCENDING), ("question_hash", ASCENDING)],
        name="idx_qhistory_user_hash",
    )
    db["question_history"].create_index(
        [("seen_at", ASCENDING)],
        expireAfterSeconds=30 * 24 * 3600,
        name="ttl_qhistory_30d",
    )


def connect_db() -> Database[dict[str, Any]]:
    """Initialize the MongoDB client, verify connectivity, and ensure indexes."""
    global _client, _database
    if _database is not None:
        return _database

    uri = get_mongodb_uri()
    db_name = get_mongodb_db_name()

    client = _build_client(uri)
    client.admin.command("ping")
    db = client[db_name]
    ensure_indexes(db)

    _client = client
    _database = db
    return db


def close_db() -> None:
    """Close the active MongoDB client and reset cached handles."""
    global _client, _database
    if _client is not None:
        _client.close()
    _client = None
    _database = None


def get_db() -> Database[dict[str, Any]]:
    """FastAPI dependency returning the active PyMongo Database instance."""
    if _database is None:
        return connect_db()
    return _database


def get_next_sequence(db: Database[dict[str, Any]], name: str) -> int:
    """Atomically increment and return the next integer ID for a collection."""
    doc = db["counters"].find_one_and_update(
        {"_id": name},
        {"$inc": {"seq": 1}},
        upsert=True,
        return_document=ReturnDocument.AFTER,
    )
    return int(doc["seq"])
