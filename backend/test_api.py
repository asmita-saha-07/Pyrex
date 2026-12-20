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
os.environ["PYREX_SKIP_DEMO_SEED"] = "1"

from database import close_db, connect_db, get_mongodb_uri  # noqa: E402
from game_data import ASSESSMENT_QUESTION_MAP  # noqa: E402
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
    assert any(l["is_milestone"] is True for l in modules[0]["lessons"])
    assert all(m["is_locked"] is True for m in modules[1:])


def test_module_access_control(client: TestClient):
    res_m1 = client.get("/api/curriculum/modules/1")
    assert res_m1.status_code == 200
    assert res_m1.json()["is_locked"] is False

    res_m2 = client.get("/api/curriculum/modules/2")
    assert res_m2.status_code == 401


def test_auth_character_selection_and_prerequisites(client: TestClient):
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
    assert reg_data["user"]["character_class"] is None
    assert reg_data["user"]["unlocked_modules"] == [1]

    # Duplicate email fails with 409
    dup_reg = client.post(
        "/api/auth/register",
        json={
            "email": "pip@pyrex.dev",
            "username": "pip_owl_2",
            "password": "secretpassword123",
        },
    )
    assert dup_reg.status_code == 409

    headers = {"Authorization": f"Bearer {token}"}

    # Locked module 2 must return 403 before prerequisites or assessment are met
    res_m2_locked = client.get("/api/curriculum/modules/2", headers=headers)
    assert res_m2_locked.status_code == 403

    # Character classes list includes 4 RPG classes + common wanderer
    chars = client.get("/api/characters")
    assert chars.status_code == 200
    char_ids = {c["id"] for c in chars.json()}
    assert {"mage", "swordmaster", "beast_tamer", "healer", "wanderer"}.issubset(char_ids)

    # Select Mage character
    sel = client.post(
        "/api/profile/character",
        headers=headers,
        json={"character_class": "mage"},
    )
    assert sel.status_code == 200
    assert sel.json()["character_class"] == "mage"
    assert "chosen_hero" in sel.json()["achievements"]


def test_skill_assessment_evaluates_actual_proficiency(client: TestClient):
    login = client.post(
        "/api/auth/login",
        json={"email": "pip@pyrex.dev", "password": "secretpassword123"},
    )
    assert login.status_code == 200
    headers = {"Authorization": f"Bearer {login.json()['access_token']}"}

    # Start assessment claiming "master" — answer mostly wrong -> must still place at Level 1!
    start_bad = client.post(
        "/api/assessment/start",
        headers=headers,
        json={"self_rating": "master"},
    )
    assert start_bad.status_code == 200
    s_data = start_bad.json()
    assert len(s_data["questions"]) == 7

    wrong_answers = {}
    for q in s_data["questions"][:5]:
        correct_idx = ASSESSMENT_QUESTION_MAP[q["id"]]["correct_index"]
        wrong_answers[q["id"]] = (correct_idx + 1) % len(q["choices"])

    sub_bad = client.post(
        "/api/assessment/submit",
        headers=headers,
        json={"assessment_id": s_data["assessment_id"], "answers": wrong_answers},
    )
    assert sub_bad.status_code == 200
    assert sub_bad.json()["recommended_level"] == 1
    assert sub_bad.json()["passed"] is True

    # Retake assessment and answer all questions correctly -> unlocks higher levels!
    start_good = client.post(
        "/api/assessment/start",
        headers=headers,
        json={"self_rating": "skilled"},
    )
    assert start_good.status_code == 200
    g_data = start_good.json()
    correct_answers = {
        q["id"]: ASSESSMENT_QUESTION_MAP[q["id"]]["correct_index"] for q in g_data["questions"]
    }
    sub_good = client.post(
        "/api/assessment/submit",
        headers=headers,
        json={"assessment_id": g_data["assessment_id"], "answers": correct_answers},
    )
    assert sub_good.status_code == 200
    assert sub_good.json()["recommended_level"] >= 3
    assert 2 in sub_good.json()["user"]["unlocked_modules"]
    assert 3 in sub_good.json()["user"]["unlocked_modules"]

    # Module 2 is now accessible!
    res_m2_auth = client.get("/api/curriculum/modules/2", headers=headers)
    assert res_m2_auth.status_code == 200
    assert res_m2_auth.json()["is_locked"] is False


def test_lesson_submission_sandbox_progression_and_events(client: TestClient):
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

    # Sandbox supports recursion, helper functions, comprehensions, and Unicode output
    recursive = client.post(
        "/api/lessons/run",
        json={
            "code": (
                "def fact(n):\n"
                "    return 1 if n <= 1 else n * fact(n - 1)\n"
                "factor = 2\n"
                "print(fact(4), [x * factor for x in [1, 2, 3]], '🦉')\n"
            )
        },
    )
    assert recursive.status_code == 200
    assert recursive.json()["success"] is True
    assert recursive.json()["stdout"].strip() == "24 [2, 4, 6] 🦉"

    # Authenticated lesson submission persists XP & prevents duplicate XP
    login = client.post(
        "/api/auth/login",
        json={"email": "pip@pyrex.dev", "password": "secretpassword123"},
    )
    token = login.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    xp_before = login.json()["user"]["xp"]

    res_auth = client.post(
        "/api/lessons/submit",
        headers=headers,
        json={"module_id": 1, "lesson_id": 1, "code": 'print("Hello, Pyrex!")'},
    )
    assert res_auth.status_code == 200
    assert res_auth.json()["correct"] is True
    assert res_auth.json()["total_xp"] == xp_before + 25

    res_repeat = client.post(
        "/api/lessons/submit",
        headers=headers,
        json={"module_id": 1, "lesson_id": 1, "code": 'print("Hello, Pyrex!")'},
    )
    assert res_repeat.status_code == 200
    assert res_repeat.json()["xp_earned"] == 0
    assert res_repeat.json()["total_xp"] == xp_before + 25

    # Dashboard & Progression endpoints return real computed user state
    dash = client.get("/api/dashboard", headers=headers)
    assert dash.status_code == 200
    assert dash.json()["completed_lessons_count"] == 1
    assert dash.json()["character_info"]["id"] == "mage"

    prog = client.get("/api/progression", headers=headers)
    assert prog.status_code == 200
    assert len(prog.json()["mascot_stages"]) == 4

    # Leaderboard returns real ranked entries (all_time and weekly)
    lb_all = client.get("/api/leaderboard?period=all_time", headers=headers)
    assert lb_all.status_code == 200
    assert lb_all.json()["entries"][0]["username"] == "pip_owl"

    lb_week = client.get("/api/leaderboard?period=weekly", headers=headers)
    assert lb_week.status_code == 200
    assert lb_week.json()["entries"][0]["username"] == "pip_owl"

    # Competitive Events: list, detail, submit, unlock cosmetic & equip
    evs = client.get("/api/events", headers=headers)
    assert evs.status_code == 200
    assert len(evs.json()) == 4

    ev1 = client.get("/api/events/1", headers=headers)
    assert ev1.status_code == 200
    ev_sub = client.post(
        "/api/events/1/submit",
        headers=headers,
        json={
            "answers": {
                "ev1_q1": 1,
                "ev1_q2": 1,
                "ev1_q3": 2,
                "ev1_q4": 1,
                "ev1_q5": 2,
            },
            "time_taken_seconds": 38,
        },
    )
    assert ev_sub.status_code == 200
    assert ev_sub.json()["correct_count"] == 5
    assert ev_sub.json()["unlocked_cosmetic"]["id"] == "starlight_cloak"

    equip = client.post(
        "/api/profile/cosmetics",
        headers=headers,
        json={"cosmetic_id": "starlight_cloak", "equip": True},
    )
    assert equip.status_code == 200
    assert "starlight_cloak" in equip.json()["equipped_cosmetics"]

    # Community post creation & like toggle
    post = client.post(
        "/api/community",
        headers=headers,
        json={
            "title": "First Blitz Victory!",
            "body": "Just cleared all 5 questions in Python Quiz Blitz Arena!",
            "tag": "Showcase",
        },
    )
    assert post.status_code == 201
    post_id = post.json()["id"]
    liked = client.post(f"/api/community/{post_id}/like", headers=headers)
    assert liked.status_code == 200
    assert liked.json()["likes"] == 0  # toggled off author's initial like
