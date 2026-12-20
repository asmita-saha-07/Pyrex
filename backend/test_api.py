import os
import uuid
from pathlib import Path

import pytest
from dotenv import load_dotenv
from fastapi.testclient import TestClient

# Load backend/.env and point tests at an isolated temporary MongoDB database
load_dotenv(Path(__file__).resolve().parent / ".env", override=False)
_TEST_DB_NAME = f"pyrex_test_{uuid.uuid4().hex[:8]}"
os.environ["MONGODB_DB_NAME"] = _TEST_DB_NAME

from database import close_db, connect_db, get_mongodb_uri  # noqa: E402
from main import app  # noqa: E402


@pytest.fixture(scope="module")
def client():
    try:
        get_mongodb_uri()
    except RuntimeError as exc:
        pytest.fail(str(exc))

    close_db()
    with TestClient(app) as test_client:
        yield test_client

    # Clean up the isolated MongoDB test database after tests complete
    db = connect_db()
    db.client.drop_database(_TEST_DB_NAME)
    close_db()


def test_curriculum_guest_access(client: TestClient):
    res = client.get("/api/curriculum")
    assert res.status_code == 200
    data = res.json()
    modules = data["modules"]
    assert len(modules) == 4
    assert modules[0]["order_index"] == 1
    assert modules[0]["is_locked"] is False
    assert all(m["is_locked"] is True for m in modules[1:])


def test_module_access_control(client: TestClient):
    res_m1 = client.get("/api/curriculum/modules/1")
    assert res_m1.status_code == 200
    assert res_m1.json()["is_locked"] is False

    res_m2 = client.get("/api/curriculum/modules/2")
    assert res_m2.status_code == 401


def test_auth_and_unlock_flow(client: TestClient):
    reg = client.post(
        "/api/auth/register",
        json={
            "email": "pip@pyrex.dev",
            "username": "pip_owl",
            "password": "secretpassword123",
        },
    )
    assert reg.status_code == 201
    reg_data = reg.json()
    token = reg_data["access_token"]
    assert reg_data["user"]["username"] == "pip_owl"
    assert reg_data["user"]["xp"] == 50

    dup_reg = client.post(
        "/api/auth/register",
        json={
            "email": "pip@pyrex.dev",
            "username": "pip_owl_2",
            "password": "secretpassword123",
        },
    )
    assert dup_reg.status_code == 409

    login = client.post(
        "/api/auth/login",
        json={"email": "pip@pyrex.dev", "password": "secretpassword123"},
    )
    assert login.status_code == 200
    assert login.json()["access_token"]

    headers = {"Authorization": f"Bearer {token}"}
    me = client.get("/api/auth/me", headers=headers)
    assert me.status_code == 200
    assert me.json()["unlocked_modules"] == [1, 2, 3, 4]

    res_m2_auth = client.get("/api/curriculum/modules/2", headers=headers)
    assert res_m2_auth.status_code == 200
    assert res_m2_auth.json()["is_locked"] is False


def test_lesson_submission_and_sandbox_safety(client: TestClient):
    # Guest can solve Module 1 lesson 1
    res = client.post(
        "/api/lessons/submit",
        json={
            "module_id": 1,
            "lesson_id": 1,
            "code": 'print("Hello, Pyrex!")',
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert body["correct"] is True
    assert body["xp_earned"] == 25
    assert body["stdout"].strip() == "Hello, Pyrex!"

    # Sandbox blocks dangerous imports
    unsafe = client.post("/api/lessons/run", json={"code": "import os\nprint(os.getcwd())"})
    assert unsafe.status_code == 200
    assert unsafe.json()["success"] is False
    assert "Disallowed" in (unsafe.json()["error"] or "")

    # Authenticated submission persists XP
    login = client.post(
        "/api/auth/login",
        json={"email": "pip@pyrex.dev", "password": "secretpassword123"},
    )
    token = login.json()["access_token"]
    res_auth = client.post(
        "/api/lessons/submit",
        headers={"Authorization": f"Bearer {token}"},
        json={
            "module_id": 1,
            "lesson_id": 1,
            "code": 'print("Hello, Pyrex!")',
        },
    )
    assert res_auth.status_code == 200
    assert res_auth.json()["correct"] is True
    assert res_auth.json()["total_xp"] == 75

    # Re-submitting an already completed lesson should not double-award XP
    res_repeat = client.post(
        "/api/lessons/submit",
        headers={"Authorization": f"Bearer {token}"},
        json={
            "module_id": 1,
            "lesson_id": 1,
            "code": 'print("Hello, Pyrex!")',
        },
    )
    assert res_repeat.status_code == 200
    assert res_repeat.json()["correct"] is True
    assert res_repeat.json()["xp_earned"] == 0
    assert res_repeat.json()["total_xp"] == 75
