"""Core RPG progression rules, character classes, mascot lore, cosmetics, achievements, and assessment bank."""

from typing import Any

# ---------------------------------------------------------------------------
# Character Classes (4 classes + Wanderer "Char for All" option)
# ---------------------------------------------------------------------------

CHARACTER_CLASSES: dict[str, dict[str, Any]] = {
    "mage": {
        "id": "mage",
        "name": "Mage",
        "title": "Arcane Codemancer",
        "is_common": False,
        "personality": "Analytical, curious, and relentlessly inventive.",
        "description": "Channels pure algorithmic energy to weave elegant expressions, recursion, and clean abstractions.",
        "theme_color": "#A855F7",
        "accent_color": "#C084FC",
        "trait": "+Precision & Arcane Logic",
        "stages": [
            {"stage": 1, "name": "Apprentice Scribe", "min_xp": 0, "aura": "Faint Violet Spark", "power_bonus": "Syntax Sight"},
            {"stage": 2, "name": "Rune Weaver", "min_xp": 200, "aura": "Orbiting Sigils", "power_bonus": "Control Flow Weaving"},
            {"stage": 3, "name": "Astral Arcanist", "min_xp": 500, "aura": "Starlight Conduit", "power_bonus": "Data Structure Conjuring"},
            {"stage": 4, "name": "Grand Pyromancer", "min_xp": 950, "aura": "Celestial Crown Flame", "power_bonus": "Master of Recursive Realms"},
        ],
    },
    "swordmaster": {
        "id": "swordmaster",
        "name": "Swordmaster",
        "title": "Blade of Logic",
        "is_common": False,
        "personality": "Bold, disciplined, and relentless under pressure.",
        "description": "Slices through complex loops, edge cases, and timed coding duels with razor-sharp precision.",
        "theme_color": "#EF4444",
        "accent_color": "#F87171",
        "trait": "+Speed & Duel Focus",
        "stages": [
            {"stage": 1, "name": "Iron Squire", "min_xp": 0, "aura": "Tempered Edge", "power_bonus": "Clean Cuts"},
            {"stage": 2, "name": "Steel Duelist", "min_xp": 200, "aura": "Crimson Slash", "power_bonus": "Loop Parrying"},
            {"stage": 3, "name": "Blade Vanguard", "min_xp": 500, "aura": "Blazing Katana", "power_bonus": "Algorithmic Strike"},
            {"stage": 4, "name": "Sovereign Ronin", "min_xp": 950, "aura": "Solar Eclipse Blade", "power_bonus": "Unbroken Execution"},
        ],
    },
    "beast_tamer": {
        "id": "beast_tamer",
        "name": "Beast Tamer",
        "title": "Python Whisperer",
        "is_common": False,
        "personality": "Adventurous, wild-hearted, and deeply attuned to spirit creatures.",
        "description": "Commands wild data structures and bonds effortlessly with Pip the spiritual owl to tame unruly bugs.",
        "theme_color": "#22C55E",
        "accent_color": "#4ADE80",
        "trait": "+Spirit Bond & Mastery",
        "stages": [
            {"stage": 1, "name": "Trail Scout", "min_xp": 0, "aura": "Verdant Trail", "power_bonus": "Tracker's Instinct"},
            {"stage": 2, "name": "Fang Handler", "min_xp": 200, "aura": "Emerald Pack", "power_bonus": "Loop Herding"},
            {"stage": 3, "name": "Serpent Warden", "min_xp": 500, "aura": "Ancient Python Crest", "power_bonus": "Collection Command"},
            {"stage": 4, "name": "Primeval Sovereign", "min_xp": 950, "aura": "Spirit Beast Halo", "power_bonus": "Apex Tamer"},
        ],
    },
    "healer": {
        "id": "healer",
        "name": "Healer",
        "title": "Debugger Sage",
        "is_common": False,
        "personality": "Calm, patient, and luminous in the face of broken code.",
        "description": "Restores shattered programs, mends tracebacks, and shields allies from infinite loops and runtime curses.",
        "theme_color": "#06B6D4",
        "accent_color": "#22D3EE",
        "trait": "+Clarity & Error Shield",
        "stages": [
            {"stage": 1, "name": "Herb Novice", "min_xp": 0, "aura": "Soft Cyan Glow", "power_bonus": "Error Soothing"},
            {"stage": 2, "name": "Aegis Cleric", "min_xp": 200, "aura": "Barrier Ring", "power_bonus": "Traceback Clarity"},
            {"stage": 3, "name": "Luminary Mender", "min_xp": 500, "aura": "Prismatic Wings", "power_bonus": "Refactor Grace"},
            {"stage": 4, "name": "Celestial Oracle", "min_xp": 950, "aura": "Radiant Sanctuary", "power_bonus": "Immortal Codebase"},
        ],
    },
    "wanderer": {
        "id": "wanderer",
        "name": "Wanderer",
        "title": "Universal Adventurer (Char for All)",
        "is_common": True,
        "personality": "Adaptable, balanced, and free from class boundaries.",
        "description": "A versatile common hero for learners who want to forge their own path across every Python discipline.",
        "theme_color": "#FF9600",
        "accent_color": "#FBBF24",
        "trait": "+Balanced Growth",
        "stages": [
            {"stage": 1, "name": "Wayfarer", "min_xp": 0, "aura": "Amber Lantern", "power_bonus": "Open Horizon"},
            {"stage": 2, "name": "Pathbreaker", "min_xp": 200, "aura": "Guild Cloak", "power_bonus": "Steady Stride"},
            {"stage": 3, "name": "Realm Seeker", "min_xp": 500, "aura": "Golden Compass", "power_bonus": "Cross-Class Fluency"},
            {"stage": 4, "name": "Mythic Legend", "min_xp": 950, "aura": "Dawn Crown", "power_bonus": "Sovereign of Pyrex"},
        ],
    },
}

# ---------------------------------------------------------------------------
# Spiritual Mascot Evolution Arc (Pip the Chubby Spiritual Owl)
# ---------------------------------------------------------------------------

MASCOT_STAGES: list[dict[str, Any]] = [
    {
        "stage": 1,
        "name": "Dimmed Spirit",
        "min_xp": 0,
        "power_pct": 25,
        "restored_ability": "Whispered Hints",
        "story": (
            "When the Syntax Blight struck Pyrex, Pip sacrificed almost all of its ancient spiritual "
            "energy to shield you. Chubby, sleepy, and dim, it still stays by your side—waiting for "
            "your first Python spells to rekindle its spark."
        ),
        "greeting": "Save the world, adventurer! My spirit powers faded shielding you—help me regain them through Python!",
    },
    {
        "stage": 2,
        "name": "Flickering Spark",
        "min_xp": 180,
        "power_pct": 50,
        "restored_ability": "Sight of Logic",
        "story": (
            "Warm amber light pulses through Pip's feathers again! Your mastery of Python basics "
            "has awakened its Sight of Logic, letting it spot subtle bugs before they strike."
        ),
        "greeting": "Hoot! I can feel my wings warming up—keep clearing quests to break the Blight!",
    },
    {
        "stage": 3,
        "name": "Runic Guardian",
        "min_xp": 450,
        "power_pct": 75,
        "restored_ability": "Arcane Shielding",
        "story": (
            "Floating golden runes now orbit Pip's chubby silhouette. Its memory of the Ancient "
            "Interpreter is returning fast as you conquer loops and data structures."
        ),
        "greeting": "Runic resonance restored! Together we are unstoppable in dungeons and arenas alike!",
    },
    {
        "stage": 4,
        "name": "Astral Sovereign",
        "min_xp": 850,
        "power_pct": 100,
        "restored_ability": "Crown of the Interpreter",
        "story": (
            "Radiant astral wings unfurl behind Pip in full glory! The spiritual energy lost to "
            "save you has been completely restored—and Pyrex's realm stands bright once more."
        ),
        "greeting": "My ancient powers are 100% restored! You truly saved the realm of Pyrex!",
    },
]

# ---------------------------------------------------------------------------
# Cosmetics & Gadgets (Unlocked via Events & Milestones)
# ---------------------------------------------------------------------------

COSMETICS_CATALOG: dict[str, dict[str, Any]] = {
    "starlight_cloak": {
        "id": "starlight_cloak",
        "name": "Starlight Cloak",
        "slot": "clothes",
        "rarity": "Rare",
        "color": "#6366F1",
        "description": "A midnight-indigo mantle stitched with glowing constellations.",
        "source": "Python Blitz Arena",
    },
    "cyber_visor": {
        "id": "cyber_visor",
        "name": "Syntax Visor",
        "slot": "gadget",
        "rarity": "Epic",
        "color": "#06B6D4",
        "description": "Heads-up neon visor that highlights edge cases in real time.",
        "source": "Weekly Control-Flow Gauntlet",
    },
    "serpent_crown": {
        "id": "serpent_crown",
        "name": "Serpent Circlet",
        "slot": "clothes",
        "rarity": "Legendary",
        "color": "#F59E0B",
        "description": "Forged in gold for champions who conquer Data Structures Relic Hunt.",
        "source": "Data Structures Relic Hunt",
    },
    "astral_lantern": {
        "id": "astral_lantern",
        "name": "Astral Lantern",
        "slot": "gadget",
        "rarity": "Epic",
        "color": "#A855F7",
        "description": "A floating spirit-glass orb echoing Pip's restored astral flame.",
        "source": "OOP Champion Trial",
    },
    "emerald_scarf": {
        "id": "emerald_scarf",
        "name": "Wayfarer Scarf",
        "slot": "clothes",
        "rarity": "Common",
        "color": "#22C55E",
        "description": "Awarded to learners who pass the initial Skill Trial.",
        "source": "Skill Assessment Trial",
    },
}

# ---------------------------------------------------------------------------
# Achievements Catalog
# ---------------------------------------------------------------------------

ACHIEVEMENTS_CATALOG: dict[str, dict[str, str]] = {
    "chosen_hero": {
        "id": "chosen_hero",
        "title": "Oath of the Guild",
        "description": "Chose your hero class and entered the realm of Pyrex.",
        "icon": "shield",
    },
    "trial_tested": {
        "id": "trial_tested",
        "title": "Trial by Syntax",
        "description": "Completed the timed Python Skill Assessment.",
        "icon": "compass",
    },
    "first_spark": {
        "id": "first_spark",
        "title": "First Spark",
        "description": "Cleared your very first Python quest lesson.",
        "icon": "flame",
    },
    "chapter_1_master": {
        "id": "chapter_1_master",
        "title": "Fundamentals Star",
        "description": "Conquered the Level 1 Milestone Star: Python Fundamentals.",
        "icon": "star",
    },
    "chapter_2_master": {
        "id": "chapter_2_master",
        "title": "Flow Sovereign",
        "description": "Conquered the Level 2 Milestone Star: Control Flow.",
        "icon": "star",
    },
    "chapter_3_master": {
        "id": "chapter_3_master",
        "title": "Vault Architect",
        "description": "Conquered the Level 3 Milestone Star: Data Structures.",
        "icon": "star",
    },
    "chapter_4_master": {
        "id": "chapter_4_master",
        "title": "Grand Interpreter",
        "description": "Conquered the Level 4 Milestone Star: Functions & OOP.",
        "icon": "trophy",
    },
    "evolution_2": {
        "id": "evolution_2",
        "title": "First Evolution",
        "description": "Reached 200 XP and evolved your character to Stage 2.",
        "icon": "sparkles",
    },
    "mascot_awakened": {
        "id": "mascot_awakened",
        "title": "Spirit Rekindled",
        "description": "Restored Pip the spiritual owl to Stage 2+ power.",
        "icon": "zap",
    },
    "arena_challenger": {
        "id": "arena_challenger",
        "title": "Arena Contender",
        "description": "Competed in a timed Pyrex Arena Event.",
        "icon": "swords",
    },
    "arena_champion": {
        "id": "arena_champion",
        "title": "Arena Champion",
        "description": "Scored 80% or higher in a competitive Pyrex Arena Event.",
        "icon": "crown",
    },
    "community_voice": {
        "id": "community_voice",
        "title": "Guild Chronicler",
        "description": "Shared your first post in the Pyrex Community Guild.",
        "icon": "message",
    },
}

# ---------------------------------------------------------------------------
# Level & Evolution Computation Helpers
# ---------------------------------------------------------------------------

LEVEL_THRESHOLDS = [0, 100, 250, 450, 700, 1000, 1350, 1750, 2200, 2700, 3300]


def compute_level_info(xp: int) -> dict[str, int]:
    """Return character_level, current_level_xp, next_level_xp, level_progress_pct, evolution_stage, mascot_stage."""
    safe_xp = max(0, int(xp))
    level = 1
    current_floor = 0
    next_threshold = LEVEL_THRESHOLDS[1]

    for idx, floor in enumerate(LEVEL_THRESHOLDS):
        if safe_xp >= floor:
            level = idx + 1
            current_floor = floor
            if idx + 1 < len(LEVEL_THRESHOLDS):
                next_threshold = LEVEL_THRESHOLDS[idx + 1]
            else:
                next_threshold = floor + 600
        else:
            break

    span = max(1, next_threshold - current_floor)
    pct = min(100, int(((safe_xp - current_floor) / span) * 100))

    evolution_stage = 1
    for stage_idx, threshold in enumerate([0, 200, 500, 950], start=1):
        if safe_xp >= threshold:
            evolution_stage = stage_idx

    mascot_stage = 1
    for m in MASCOT_STAGES:
        if safe_xp >= m["min_xp"]:
            mascot_stage = m["stage"]

    return {
        "character_level": level,
        "current_level_xp": current_floor,
        "next_level_xp": next_threshold,
        "level_progress_pct": pct,
        "evolution_stage": evolution_stage,
        "mascot_stage": mascot_stage,
    }


def get_evolution_progress(xp: int) -> dict[str, Any]:
    """Return current evolution stage, next threshold, and percentage toward next evolution."""
    thresholds = [0, 200, 500, 950]
    safe_xp = max(0, int(xp))
    stage = 1
    for idx, t in enumerate(thresholds, start=1):
        if safe_xp >= t:
            stage = idx
    if stage >= 4:
        return {"stage": 4, "next_stage_xp": None, "progress_pct": 100}
    floor = thresholds[stage - 1]
    nxt = thresholds[stage]
    pct = min(100, int(((safe_xp - floor) / max(1, nxt - floor)) * 100))
    return {"stage": stage, "next_stage_xp": nxt, "progress_pct": pct}


# ---------------------------------------------------------------------------
# Timed Skill Assessment Question Bank
# ---------------------------------------------------------------------------

ASSESSMENT_QUESTIONS: list[dict[str, Any]] = [
    # Beginner (Level 1 — Fundamentals)
    {
        "id": "q_b1",
        "difficulty": "beginner",
        "topic": "Print & Strings",
        "prompt": "What is the output of `print('Py' + 'rex')` in Python?",
        "code_snippet": "print('Py' + 'rex')",
        "choices": ["Py rex", "Pyrex", "Py+rex", "TypeError"],
        "correct_index": 1,
        "hint": "The `+` operator concatenates two strings directly without adding a space.",
    },
    {
        "id": "q_b2",
        "difficulty": "beginner",
        "topic": "Data Types",
        "prompt": "What is the type of `value` after running `value = '100'`?",
        "code_snippet": "value = '100'\nprint(type(value))",
        "choices": ["int", "float", "str", "bool"],
        "correct_index": 2,
        "hint": "Anything wrapped inside quotes is a string (`str`), even digits.",
    },
    {
        "id": "q_b3",
        "difficulty": "beginner",
        "topic": "Operators",
        "prompt": "What does `17 // 5` evaluate to in Python?",
        "code_snippet": "result = 17 // 5",
        "choices": ["3.4", "3", "2", "4"],
        "correct_index": 1,
        "hint": "`//` is floor division—it drops the remainder and keeps the whole quotient.",
    },
    {
        "id": "q_b4",
        "difficulty": "beginner",
        "topic": "Conditionals",
        "prompt": "Which output is printed by this `if / elif / else` block?",
        "code_snippet": "hp = 40\nif hp > 50:\n    print('High')\nelif hp >= 40:\n    print('Steady')\nelse:\n    print('Low')",
        "choices": ["High", "Steady", "Low", "Nothing"],
        "correct_index": 1,
        "hint": "40 is not > 50, so Python checks `hp >= 40`, which is True!",
    },
    {
        "id": "q_b5",
        "difficulty": "beginner",
        "topic": "Boolean Logic",
        "prompt": "What does `not (5 > 3 and 2 == 4)` evaluate to?",
        "code_snippet": "print(not (5 > 3 and 2 == 4))",
        "choices": ["True", "False", "None", "SyntaxError"],
        "correct_index": 0,
        "hint": "`5 > 3 and 2 == 4` is False, and `not False` flips it to True.",
    },
    # Intermediate (Level 2 & 3 — Control Flow & Data Structures)
    {
        "id": "q_i1",
        "difficulty": "intermediate",
        "topic": "Loops & range()",
        "prompt": "What numbers does `list(range(2, 9, 3))` produce?",
        "code_snippet": "print(list(range(2, 9, 3)))",
        "choices": ["[2, 5, 8]", "[2, 5, 8, 11]", "[2, 4, 6, 8]", "[3, 6, 9]"],
        "correct_index": 0,
        "hint": "Start at 2, step by 3, and stop before reaching 9.",
    },
    {
        "id": "q_i2",
        "difficulty": "intermediate",
        "topic": "Break & Continue",
        "prompt": "What is the final value of `total` after this loop?",
        "code_snippet": "total = 0\nfor n in range(1, 6):\n    if n == 3:\n        continue\n    total += n",
        "choices": ["15", "12", "3", "6"],
        "correct_index": 1,
        "hint": "`continue` skips only `n == 3`: 1 + 2 + 4 + 5 = 12.",
    },
    {
        "id": "q_i3",
        "difficulty": "intermediate",
        "topic": "List Slicing",
        "prompt": "What does `gems[-2:]` return for `gems = ['ruby', 'jade', 'opal', 'onyx']`?",
        "code_snippet": "gems = ['ruby', 'jade', 'opal', 'onyx']\nprint(gems[-2:])",
        "choices": ["['ruby', 'jade']", "['opal', 'onyx']", "['jade', 'opal']", "['onyx']"],
        "correct_index": 1,
        "hint": "Negative index `-2` starts two elements from the end through the end of the list.",
    },
    {
        "id": "q_i4",
        "difficulty": "intermediate",
        "topic": "Dictionaries",
        "prompt": "What does `stats.get('mana', 50)` return if `stats = {'hp': 100}`?",
        "code_snippet": "stats = {'hp': 100}\nprint(stats.get('mana', 50))",
        "choices": ["KeyError", "None", "50", "100"],
        "correct_index": 2,
        "hint": "`.get(key, default)` safely returns the fallback value when the key is missing.",
    },
    {
        "id": "q_i5",
        "difficulty": "intermediate",
        "topic": "Sets",
        "prompt": "What is `len({1, 2, 2, 3, 3, 3})`?",
        "code_snippet": "print(len({1, 2, 2, 3, 3, 3}))",
        "choices": ["6", "3", "2", "TypeError"],
        "correct_index": 1,
        "hint": "Python sets automatically deduplicate repeated elements.",
    },
    # Advanced (Level 4 — Functions, Recursion, OOP)
    {
        "id": "q_a1",
        "difficulty": "advanced",
        "topic": "Functions & Defaults",
        "prompt": "What is printed by `boost(10)`?",
        "code_snippet": "def boost(x, mult=3):\n    return x * mult\nprint(boost(10))",
        "choices": ["10", "13", "30", "TypeError"],
        "correct_index": 2,
        "hint": "When `mult` is omitted, Python uses the default argument `3`.",
    },
    {
        "id": "q_a2",
        "difficulty": "advanced",
        "topic": "Recursion",
        "prompt": "What does `countdown(3)` return?",
        "code_snippet": "def countdown(n):\n    if n <= 1:\n        return 1\n    return n + countdown(n - 1)\nprint(countdown(3))",
        "choices": ["3", "6", "5", "RecursionError"],
        "correct_index": 1,
        "hint": "3 + 2 + 1 = 6.",
    },
    {
        "id": "q_a3",
        "difficulty": "advanced",
        "topic": "List Comprehensions",
        "prompt": "What does `[x * x for x in range(4) if x % 2 == 1]` evaluate to?",
        "code_snippet": "print([x * x for x in range(4) if x % 2 == 1])",
        "choices": ["[0, 1, 4, 9]", "[1, 9]", "[1, 3]", "[0, 4]"],
        "correct_index": 1,
        "hint": "Odd numbers in `range(4)` are 1 and 3; squared they become 1 and 9.",
    },
    {
        "id": "q_a4",
        "difficulty": "advanced",
        "topic": "Classes & Objects",
        "prompt": "What does this class snippet print?",
        "code_snippet": "class Hero:\n    def __init__(self, name):\n        self.name = name\n    def greet(self):\n        return f'Hail, {self.name}!'\nprint(Hero('Pip').greet())",
        "choices": ["Hail, Hero!", "Hail, Pip!", "None", "AttributeError"],
        "correct_index": 1,
        "hint": "`__init__` stores `'Pip'` on `self.name`, which `greet()` interpolates.",
    },
    {
        "id": "q_a5",
        "difficulty": "advanced",
        "topic": "Inheritance",
        "prompt": "In Python OOP, what does `super().__init__()` inside a subclass do?",
        "code_snippet": "class Mage(Hero):\n    def __init__(self, name, mana):\n        super().__init__(name)\n        self.mana = mana",
        "choices": [
            "Deletes the parent class",
            "Calls the parent class initializer",
            "Converts the class to a static method",
            "Copies global variables",
        ],
        "correct_index": 1,
        "hint": "`super()` delegates to the parent class so inherited attributes are initialized cleanly.",
    },
]

ASSESSMENT_QUESTION_MAP = {q["id"]: q for q in ASSESSMENT_QUESTIONS}


def select_assessment_questions(self_rating: str) -> list[dict[str, Any]]:
    """Select 7 questions calibrated to self-rating while still probing true skill across tiers."""
    beginners = [q for q in ASSESSMENT_QUESTIONS if q["difficulty"] == "beginner"]
    intermediates = [q for q in ASSESSMENT_QUESTIONS if q["difficulty"] == "intermediate"]
    advanced = [q for q in ASSESSMENT_QUESTIONS if q["difficulty"] == "advanced"]

    if self_rating == "new":
        # 4 beginner + 2 intermediate + 1 advanced (so hidden talent can still place higher!)
        return beginners[:4] + intermediates[:2] + advanced[:1]
    if self_rating == "skilled":
        # 2 beginner + 3 intermediate + 2 advanced
        return beginners[:2] + intermediates[:3] + advanced[:2]
    # master: 1 beginner + 2 intermediate + 4 advanced (still checks fundamentals!)
    return beginners[:1] + intermediates[:2] + advanced[:4]


def evaluate_assessment_level(
    question_ids: list[str], answers: dict[str, int]
) -> dict[str, Any]:
    """
    Evaluate true proficiency purely from actual answers—never blindly trusting self-rating.
    Returns score, answered_count, passed (>= 5 answered), recommended_level (1..4), and breakdown.
    """
    answered_count = 0
    total_correct = 0
    tier_correct = {"beginner": 0, "intermediate": 0, "advanced": 0}
    tier_total = {"beginner": 0, "intermediate": 0, "advanced": 0}

    for qid in question_ids:
        q = ASSESSMENT_QUESTION_MAP.get(qid)
        if not q:
            continue
        diff = q["difficulty"]
        tier_total[diff] += 1
        if qid in answers and answers[qid] is not None:
            answered_count += 1
            if answers[qid] == q["correct_index"]:
                total_correct += 1
                tier_correct[diff] += 1

    total_questions = len(question_ids)
    passed = answered_count >= 5

    # Determine starting level objectively from accuracy & tier mastery
    accuracy = total_correct / max(1, total_questions)
    adv_ratio = tier_correct["advanced"] / max(1, tier_total["advanced"]) if tier_total["advanced"] else 0.0
    int_ratio = (
        tier_correct["intermediate"] / max(1, tier_total["intermediate"])
        if tier_total["intermediate"]
        else 0.0
    )

    if not passed or accuracy < 0.45:
        recommended_level = 1
        proficiency_label = "Novice Adventurer (Level 1 — Python Fundamentals)"
    elif accuracy >= 0.85 and adv_ratio >= 0.75 and tier_total["advanced"] >= 2:
        recommended_level = 4
        proficiency_label = "Arcane Veteran (Level 4 — Functions & OOP Unlocked)"
    elif accuracy >= 0.70 and int_ratio >= 0.65:
        recommended_level = 3
        proficiency_label = "Seasoned Coder (Level 3 — Data Structures Unlocked)"
    else:
        recommended_level = 2
        proficiency_label = "Rising Pathfinder (Level 2 — Control Flow Unlocked)"

    return {
        "score": total_correct,
        "total_questions": total_questions,
        "answered_count": answered_count,
        "passed": passed,
        "recommended_level": recommended_level,
        "proficiency_label": proficiency_label,
        "accuracy_pct": int(round(accuracy * 100)),
    }
