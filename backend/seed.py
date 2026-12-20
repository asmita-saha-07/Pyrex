import os
from datetime import datetime, timedelta, timezone
from typing import Any

from pymongo.database import Database

from auth import hash_password
from database import get_next_sequence
from models import (
    CommunityPostDoc,
    EventDoc,
    EventEntryDoc,
    EventQuestionDoc,
    LessonDoc,
    ModuleDoc,
    UserDoc,
    XPTransactionDoc,
)

CURRICULUM_SEED = [
    {
        "order_index": 1,
        "title": "Level 1: Python Fundamentals",
        "slug": "python-fundamentals",
        "subtitle": "Introduction, Variables, Operators & Conditionals",
        "description": "Rekindle Pip's first spiritual ember! Master print(), variables, operators, and branching decisions.",
        "difficulty": "Beginner",
        "xp_reward": 130,
        "badge_title": "Fundamentals Star",
        "theme_color": "#FF9600",
        "lessons": [
            {
                "order_index": 1,
                "title": "Introduction to Python",
                "lesson_type": "code",
                "is_milestone": False,
                "concept_intro": "In Python, `print()` sends text straight to the console. Wrap messages in matching quotes like `\"Hello, Pyrex!\"` and pass them inside parentheses.",
                "mascot_tip": "Hoot! Every legend begins with a single `print()`. Match capitalization and punctuation carefully!",
                "prompt": 'Cast your first Python spell: use `print()` to output exactly `Hello, Pyrex!`.',
                "starter_code": '# Write your first spell below!\nprint("Hello, ...")\n',
                "expected_output": "Hello, Pyrex!",
                "expected_keywords": ["print("],
                "choices": [],
                "correct_choice_index": None,
                "xp_reward": 25,
            },
            {
                "order_index": 2,
                "title": "Variables & Data Types",
                "lesson_type": "code",
                "is_milestone": False,
                "concept_intro": "Variables are named containers holding data (`int`, `float`, `str`, `bool`). You can store hero stats like `xp = 50` and update them with arithmetic.",
                "mascot_tip": "Use a single `=` to assign a value, then print the updated total!",
                "prompt": "Create a variable `xp = 50`, add `25` to it, and print the result (`75`).",
                "starter_code": "xp = 50\n# Add 25 to xp and print it\n",
                "expected_output": "75",
                "expected_keywords": ["xp", "print("],
                "choices": [],
                "correct_choice_index": None,
                "xp_reward": 30,
            },
            {
                "order_index": 3,
                "title": "Operators & Expressions",
                "lesson_type": "quiz",
                "is_milestone": False,
                "concept_intro": "Python supports arithmetic (`+`, `-`, `*`, `/`, `//`, `%`, `**`) and comparison (`==`, `!=`, `<`, `>=`) operators. Floor division `//` drops decimals.",
                "mascot_tip": "`//` divides and rounds down to a whole integer—no decimals!",
                "prompt": "What does `19 // 4` evaluate to in Python?",
                "starter_code": "",
                "expected_output": "",
                "expected_keywords": [],
                "choices": ["4.75", "4", "3", "5"],
                "correct_choice_index": 1,
                "xp_reward": 30,
            },
            {
                "order_index": 4,
                "title": "Star Trial: Conditional Statements",
                "lesson_type": "code",
                "is_milestone": True,
                "concept_intro": "Use `if`, `elif`, and `else` to branch your hero's journey. Indentation (4 spaces) defines which statements run inside each branch.",
                "mascot_tip": "This Star Milestone unlocks Level 2: Control Flow! Remember the colon `:` and 4 spaces of indentation.",
                "prompt": 'Given `level = 5`, write an `if` statement that prints `Unlocked!` when `level >= 5`.',
                "starter_code": 'level = 5\nif level >= 5:\n    # Print Unlocked!\n',
                "expected_output": "Unlocked!",
                "expected_keywords": ["if ", "print("],
                "choices": [],
                "correct_choice_index": None,
                "xp_reward": 45,
            },
        ],
    },
    {
        "order_index": 2,
        "title": "Level 2: Control Flow",
        "slug": "control-flow",
        "subtitle": "Loops, Nested Loops, Break/Continue & Patterns",
        "description": "Command iteration to automate battles, weave nested grids, and forge geometric ASCII patterns.",
        "difficulty": "Beginner+",
        "xp_reward": 165,
        "badge_title": "Flow Sovereign",
        "theme_color": "#1CB0F6",
        "lessons": [
            {
                "order_index": 1,
                "title": "Loops & range()",
                "lesson_type": "code",
                "is_milestone": False,
                "concept_intro": "`for i in range(1, 4):` repeats an indented block for `1`, `2`, and `3` (including `start`, excluding `stop`).",
                "mascot_tip": "`range(1, 4)` stops right before `4`—giving you 1, 2, and 3!",
                "prompt": "Use a `for` loop with `range(1, 4)` to print `1`, `2`, and `3` on separate lines.",
                "starter_code": "for i in range(1, 4):\n    # print i\n",
                "expected_output": "1\n2\n3",
                "expected_keywords": ["for ", "range("],
                "choices": [],
                "correct_choice_index": None,
                "xp_reward": 35,
            },
            {
                "order_index": 2,
                "title": "Nested Loops",
                "lesson_type": "code",
                "is_milestone": False,
                "concept_intro": "A loop inside another loop lets you traverse 2D dungeon grids (rows × columns). The inner loop finishes all its iterations for each outer step.",
                "mascot_tip": "Count how many cells a 2×3 grid has by incrementing `cells += 1` inside the inner loop!",
                "prompt": "Use a nested `for` loop (`range(2)` outer, `range(3)` inner) to count total cells into `cells` and print `6`.",
                "starter_code": "cells = 0\nfor row in range(2):\n    for col in range(3):\n        cells += 1\n# print cells\n",
                "expected_output": "6",
                "expected_keywords": ["for ", "range("],
                "choices": [],
                "correct_choice_index": None,
                "xp_reward": 40,
            },
            {
                "order_index": 3,
                "title": "Break & Continue",
                "lesson_type": "quiz",
                "is_milestone": False,
                "concept_intro": "`break` exits a loop immediately, while `continue` skips only the current iteration and moves to the next value.",
                "mascot_tip": "Trace each step carefully: `continue` skips only `n == 2`, whereas `break` stops the loop completely.",
                "prompt": "What is printed by `for n in [1, 2, 3, 4]: if n == 3: break; print(n)`?",
                "starter_code": "",
                "expected_output": "",
                "expected_keywords": [],
                "choices": ["1 and 2", "1, 2, and 4", "1, 2, and 3", "Only 3"],
                "correct_choice_index": 0,
                "xp_reward": 40,
            },
            {
                "order_index": 4,
                "title": "Star Trial: Pattern Problems",
                "lesson_type": "code",
                "is_milestone": True,
                "concept_intro": "Combine `for` loops with string repetition (`'*' * row`) to draw crisp retro patterns!",
                "mascot_tip": "Clear this Star Milestone to unlock Level 3: Data Structures!",
                "prompt": "Use a `for` loop over `range(1, 4)` to print a 3-row star staircase: `*`, `**`, `***`.",
                "starter_code": 'for row in range(1, 4):\n    print("*" * row)\n',
                "expected_output": "*\n**\n***",
                "expected_keywords": ["for ", "print("],
                "choices": [],
                "correct_choice_index": None,
                "xp_reward": 50,
            },
        ],
    },
    {
        "order_index": 3,
        "title": "Level 3: Data Structures",
        "slug": "data-structures",
        "subtitle": "Lists, Tuples, Dictionaries & Sets",
        "description": "Organize party inventories, immutable coordinates, key-value spellbooks, and unique relics.",
        "difficulty": "Intermediate",
        "xp_reward": 195,
        "badge_title": "Vault Architect",
        "theme_color": "#58CC02",
        "lessons": [
            {
                "order_index": 1,
                "title": "Lists & Operations",
                "lesson_type": "code",
                "is_milestone": False,
                "concept_intro": "Lists hold ordered, mutable items in square brackets `['owl', 'mage']`. Add new items with `.append()` and check size with `len()`.",
                "mascot_tip": "Append `'fox'` to `party` and print `len(party)`!",
                "prompt": "Append `'fox'` to `party = ['owl', 'cat']` and print `len(party)` (`3`).",
                "starter_code": "party = ['owl', 'cat']\n# Append 'fox' and print the length\n",
                "expected_output": "3",
                "expected_keywords": ["append", "len("],
                "choices": [],
                "correct_choice_index": None,
                "xp_reward": 45,
            },
            {
                "order_index": 2,
                "title": "Tuples & Immutability",
                "lesson_type": "quiz",
                "is_milestone": False,
                "concept_intro": "Tuples `(10, 20)` are ordered collections like lists, except they are **immutable**—you cannot reassign elements after creation.",
                "mascot_tip": "Because tuples can't change, they're safe for fixed coordinates and dictionary keys!",
                "prompt": "What happens if you run `coords = (4, 8); coords[0] = 9`?",
                "starter_code": "",
                "expected_output": "",
                "expected_keywords": [],
                "choices": [
                    "coords becomes (9, 8)",
                    "TypeError: 'tuple' object does not support item assignment",
                    "coords becomes [9, 8]",
                    "Returns None silently",
                ],
                "correct_choice_index": 1,
                "xp_reward": 45,
            },
            {
                "order_index": 3,
                "title": "Dictionaries & Lookups",
                "lesson_type": "code",
                "is_milestone": False,
                "concept_intro": "Dictionaries map keys to values: `hero = {'name': 'Pip', 'xp': 120}`. Access entries via `hero['xp']` or `hero.get('xp')`.",
                "mascot_tip": "Look up the `'xp'` key inside the `hero` dictionary and print it!",
                "prompt": "Print the `'xp'` value (`120`) from `hero = {'name': 'Pip', 'xp': 120}`.",
                "starter_code": "hero = {'name': 'Pip', 'xp': 120}\n# Print hero's xp\n",
                "expected_output": "120",
                "expected_keywords": ["hero", "print("],
                "choices": [],
                "correct_choice_index": None,
                "xp_reward": 50,
            },
            {
                "order_index": 4,
                "title": "Star Trial: Sets & Comprehensions",
                "lesson_type": "code",
                "is_milestone": True,
                "concept_intro": "Sets `{1, 2, 3}` keep only unique elements, and comprehensions transform collections in one clean Pythonic expression.",
                "mascot_tip": "Conquer this Star Milestone to unlock the final realm: Level 4 — Functions & OOP!",
                "prompt": "Convert `relics = ['ruby', 'jade', 'ruby', 'opal']` to a `set` and print `len(set(relics))` (`3`).",
                "starter_code": "relics = ['ruby', 'jade', 'ruby', 'opal']\nunique = set(relics)\nprint(len(unique))\n",
                "expected_output": "3",
                "expected_keywords": ["set(", "len("],
                "choices": [],
                "correct_choice_index": None,
                "xp_reward": 55,
            },
        ],
    },
    {
        "order_index": 4,
        "title": "Level 4: Functions & OOP",
        "slug": "functions-and-oop",
        "subtitle": "Functions, Recursion, Classes & Inheritance",
        "description": "Forge reusable spells, master recursive algorithms, and architect hero classes with inheritance.",
        "difficulty": "Advanced",
        "xp_reward": 240,
        "badge_title": "Grand Interpreter",
        "theme_color": "#A855F7",
        "lessons": [
            {
                "order_index": 1,
                "title": "Functions & Return Values",
                "lesson_type": "code",
                "is_milestone": False,
                "concept_intro": "Define reusable functions with `def name(param):` and send computed values back using `return`.",
                "mascot_tip": "Define `double(n)` with `return n * 2`, then call `print(double(6))`!",
                "prompt": "Write a function `double(n)` that returns `n * 2`, then print `double(6)` (`12`).",
                "starter_code": "def double(n):\n    return n * 2\n\nprint(double(6))\n",
                "expected_output": "12",
                "expected_keywords": ["def ", "return"],
                "choices": [],
                "correct_choice_index": None,
                "xp_reward": 55,
            },
            {
                "order_index": 2,
                "title": "Recursion",
                "lesson_type": "code",
                "is_milestone": False,
                "concept_intro": "A recursive function calls itself on a smaller subproblem until it hits a **base case** (like `n <= 1`).",
                "mascot_tip": "Never forget the base case, or your spell will loop infinitely!",
                "prompt": "Write a recursive `fact(n)` returning factorial of `n`, then print `fact(4)` (`24`).",
                "starter_code": "def fact(n):\n    if n <= 1:\n        return 1\n    return n * fact(n - 1)\n\nprint(fact(4))\n",
                "expected_output": "24",
                "expected_keywords": ["def ", "fact("],
                "choices": [],
                "correct_choice_index": None,
                "xp_reward": 60,
            },
            {
                "order_index": 3,
                "title": "Classes & Objects",
                "lesson_type": "code",
                "is_milestone": False,
                "concept_intro": "Classes are blueprints for objects. `__init__(self, ...)` initializes each instance's attributes, and methods operate on `self`.",
                "mascot_tip": "Create `Hero('Pip')` and print its `.name` attribute!",
                "prompt": "Define `class Hero` with `__init__(self, name)` storing `self.name`, create `Hero('Pip')`, and print `Pip`.",
                "starter_code": "class Hero:\n    def __init__(self, name):\n        self.name = name\n\nh = Hero('Pip')\nprint(h.name)\n",
                "expected_output": "Pip",
                "expected_keywords": ["class ", "__init__"],
                "choices": [],
                "correct_choice_index": None,
                "xp_reward": 60,
            },
            {
                "order_index": 4,
                "title": "Star Trial: Inheritance",
                "lesson_type": "code",
                "is_milestone": True,
                "concept_intro": "Inheritance (`class Mage(Hero):`) lets subclasses reuse and extend parent behavior via `super()`.",
                "mascot_tip": "The final Star Milestone of Pyrex! Complete this to restore Pip's ultimate power!",
                "prompt": "Subclass `Hero` with `class Mage(Hero)` that adds a `cast(self)` method returning `'Pyrex!'`, then print `Mage().cast()`.",
                "starter_code": "class Hero:\n    realm = 'Pyrex'\n\nclass Mage(Hero):\n    def cast(self):\n        return f'{self.realm}!'\n\nprint(Mage().cast())\n",
                "expected_output": "Pyrex!",
                "expected_keywords": ["class ", "(Hero)"],
                "choices": [],
                "correct_choice_index": None,
                "xp_reward": 65,
            },
        ],
    },
]

EVENTS_SEED: list[dict[str, Any]] = [
    {
        "id": 1,
        "slug": "python-blitz-arena",
        "title": "Python Quiz Blitz Arena",
        "category": "Python Quiz Blitz",
        "description": "Race the clock through 5 rapid-fire Python fundamentals & syntax riddles. Earn bonus XP and the rare Starlight Cloak!",
        "difficulty": "Beginner",
        "time_limit_seconds": 120,
        "xp_reward": 90,
        "reward_cosmetic_id": "starlight_cloak",
        "theme_color": "#6366F1",
        "status": "live",
        "questions": [
            {
                "id": "ev1_q1",
                "prompt": "What does `len('Pyrex!')` return?",
                "code_snippet": "print(len('Pyrex!'))",
                "choices": ["5", "6", "7", "Error"],
                "correct_index": 1,
                "points": 20,
            },
            {
                "id": "ev1_q2",
                "prompt": "What is the output of `'ha' * 3`?",
                "code_snippet": "print('ha' * 3)",
                "choices": ["ha3", "hahaha", "ha ha ha", "TypeError"],
                "correct_index": 1,
                "points": 20,
            },
            {
                "id": "ev1_q3",
                "prompt": "Which keyword defines a function in Python?",
                "code_snippet": "",
                "choices": ["func", "fn", "def", "function"],
                "correct_index": 2,
                "points": 20,
            },
            {
                "id": "ev1_q4",
                "prompt": "What is `10 % 3`?",
                "code_snippet": "print(10 % 3)",
                "choices": ["3", "1", "0", "3.33"],
                "correct_index": 1,
                "points": 20,
            },
            {
                "id": "ev1_q5",
                "prompt": "Which value is falsy in Python?",
                "code_snippet": "bool(x) == False",
                "choices": ["[0]", "'False'", "[]", "-1"],
                "correct_index": 2,
                "points": 20,
            },
        ],
    },
    {
        "id": 2,
        "slug": "weekly-control-flow-gauntlet",
        "title": "Weekly Control-Flow Gauntlet",
        "category": "Weekly Sprint",
        "description": "Conquer loops, slicing, and conditional traps under pressure to claim the Epic Syntax Visor gadget!",
        "difficulty": "Intermediate",
        "time_limit_seconds": 150,
        "xp_reward": 120,
        "reward_cosmetic_id": "cyber_visor",
        "theme_color": "#06B6D4",
        "status": "live",
        "questions": [
            {
                "id": "ev2_q1",
                "prompt": "What is printed by `sum(range(1, 5))`?",
                "code_snippet": "print(sum(range(1, 5)))",
                "choices": ["15", "10", "14", "6"],
                "correct_index": 1,
                "points": 25,
            },
            {
                "id": "ev2_q2",
                "prompt": "What does `[1, 2, 3, 4][::-1]` evaluate to?",
                "code_snippet": "print([1, 2, 3, 4][::-1])",
                "choices": ["[4, 3, 2, 1]", "[1, 2, 3]", "[4]", "IndexError"],
                "correct_index": 0,
                "points": 25,
            },
            {
                "id": "ev2_q3",
                "prompt": "How many times does `for _ in range(0, 10, 2):` run?",
                "code_snippet": "for _ in range(0, 10, 2):\n    pass",
                "choices": ["4", "5", "6", "10"],
                "correct_index": 1,
                "points": 25,
            },
            {
                "id": "ev2_q4",
                "prompt": "What is `x` after: `x = 1; while x < 8: x *= 2`?",
                "code_snippet": "x = 1\nwhile x < 8:\n    x *= 2\nprint(x)",
                "choices": ["4", "8", "16", "Infinite loop"],
                "correct_index": 1,
                "points": 25,
            },
        ],
    },
    {
        "id": 3,
        "slug": "data-structures-relic-hunt",
        "title": "Data Structures Relic Hunt",
        "category": "Timed Challenge",
        "description": "Solve list, dict, set, and tuple puzzles to earn the Legendary Serpent Circlet and vault XP!",
        "difficulty": "Intermediate+",
        "time_limit_seconds": 150,
        "xp_reward": 140,
        "reward_cosmetic_id": "serpent_crown",
        "theme_color": "#F59E0B",
        "status": "live",
        "questions": [
            {
                "id": "ev3_q1",
                "prompt": "What is `{1, 2, 3} & {2, 3, 4}`?",
                "code_snippet": "print({1, 2, 3} & {2, 3, 4})",
                "choices": ["{1, 2, 3, 4}", "{2, 3}", "{1, 4}", "TypeError"],
                "correct_index": 1,
                "points": 25,
            },
            {
                "id": "ev3_q2",
                "prompt": "Which statement creates a single-element tuple?",
                "code_snippet": "",
                "choices": ["(42)", "(42,)", "[42]", "{42}"],
                "correct_index": 1,
                "points": 25,
            },
            {
                "id": "ev3_q3",
                "prompt": "What does `{'a': 1, 'b': 2}.pop('a')` return?",
                "code_snippet": "d = {'a': 1, 'b': 2}\nprint(d.pop('a'))",
                "choices": ["'a'", "1", "('a', 1)", "{'b': 2}"],
                "correct_index": 1,
                "points": 25,
            },
            {
                "id": "ev3_q4",
                "prompt": "What is `[x for x in 'pyrex' if x in 'aeiou']`?",
                "code_snippet": "print([x for x in 'pyrex' if x in 'aeiou'])",
                "choices": ["['y', 'e']", "['e']", "['p', 'r', 'x']", "'e'"],
                "correct_index": 1,
                "points": 25,
            },
        ],
    },
    {
        "id": 4,
        "slug": "oop-champion-trial",
        "title": "OOP & Functions Champion Trial",
        "category": "Special Learning Challenge",
        "description": "Face high-level Python functions, recursion, and OOP challenges to win the Astral Lantern gadget!",
        "difficulty": "Advanced",
        "time_limit_seconds": 180,
        "xp_reward": 160,
        "reward_cosmetic_id": "astral_lantern",
        "theme_color": "#A855F7",
        "status": "live",
        "questions": [
            {
                "id": "ev4_q1",
                "prompt": "What does `(lambda a, b: a ** b)(2, 3)` return?",
                "code_snippet": "print((lambda a, b: a ** b)(2, 3))",
                "choices": ["6", "8", "9", "5"],
                "correct_index": 1,
                "points": 25,
            },
            {
                "id": "ev4_q2",
                "prompt": "In `class Owl(Bird):`, which built-in checks if `pip` is an instance of `Bird`?",
                "code_snippet": "isinstance(pip, Bird)",
                "choices": ["typeof(pip, Bird)", "isinstance(pip, Bird)", "inherits(pip, Bird)", "classof(pip)"],
                "correct_index": 1,
                "points": 25,
            },
            {
                "id": "ev4_q3",
                "prompt": "What does `def f(x, y=2): return x + y; print(f(5))` output?",
                "code_snippet": "def f(x, y=2):\n    return x + y\nprint(f(5))",
                "choices": ["5", "7", "2", "TypeError"],
                "correct_index": 1,
                "points": 25,
            },
            {
                "id": "ev4_q4",
                "prompt": "Which dunder method customizes `print(obj)` string output?",
                "code_snippet": "",
                "choices": ["__init__", "__str__", "__print__", "__call__"],
                "correct_index": 1,
                "points": 25,
            },
        ],
    },
]

DEMO_LEARNERS = [
    {
        "email": "aria.rune@pyrex.guild",
        "username": "AriaRune",
        "character_class": "mage",
        "avatar_color": "#A855F7",
        "xp": 980,
        "weekly_xp": 340,
        "streak": 14,
        "assessed_level": 4,
        "event_scores": [(1, 100, 5, 42), (2, 100, 4, 58), (4, 100, 4, 71)],
    },
    {
        "email": "kael.blade@pyrex.guild",
        "username": "KaelBlade",
        "character_class": "swordmaster",
        "avatar_color": "#EF4444",
        "xp": 740,
        "weekly_xp": 290,
        "streak": 9,
        "assessed_level": 3,
        "event_scores": [(1, 80, 4, 51), (2, 100, 4, 65)],
    },
    {
        "email": "mira.fang@pyrex.guild",
        "username": "MiraFang",
        "character_class": "beast_tamer",
        "avatar_color": "#22C55E",
        "xp": 560,
        "weekly_xp": 245,
        "streak": 7,
        "assessed_level": 3,
        "event_scores": [(1, 80, 4, 60), (3, 100, 4, 63)],
    },
    {
        "email": "sora.mender@pyrex.guild",
        "username": "SoraMender",
        "character_class": "healer",
        "avatar_color": "#06B6D4",
        "xp": 410,
        "weekly_xp": 190,
        "streak": 5,
        "assessed_level": 2,
        "event_scores": [(1, 60, 3, 68), (3, 75, 3, 84)],
    },
    {
        "email": "finn.wayfarer@pyrex.guild",
        "username": "FinnWayfarer",
        "character_class": "wanderer",
        "avatar_color": "#FF9600",
        "xp": 260,
        "weekly_xp": 150,
        "streak": 4,
        "assessed_level": 2,
        "event_scores": [(1, 60, 3, 79)],
    },
]

DEMO_COMMUNITY_POSTS = [
    {
        "username": "AriaRune",
        "character_class": "mage",
        "tag": "Strategy",
        "title": "How I aced the Level 4 Recursion & OOP Star Trial",
        "body": "Always write the base case on line 1 of your recursive function before anything else! That stopped my stack overflows immediately and got Pip to Astral Sovereign.",
    },
    {
        "username": "KaelBlade",
        "character_class": "swordmaster",
        "tag": "Showcase",
        "title": "Unlocked the Syntax Visor in Weekly Control-Flow Gauntlet!",
        "body": "Finished all 4 slicing and loop questions in 65 seconds. Equipped the visor on my Steel Duelist in the Evolution Locker—looks epic!",
    },
    {
        "username": "MiraFang",
        "character_class": "beast_tamer",
        "tag": "Tips",
        "title": "Quick tip: dicts vs sets when deduplicating relics",
        "body": "If you only need unique items, `set(relics)` is O(1) lookup and strips duplicates cleanly. Saved me tons of time in the Level 3 Milestone!",
    },
    {
        "username": "SoraMender",
        "character_class": "healer",
        "tag": "Question",
        "title": "Best mental model for `continue` vs `break` in nested loops?",
        "body": "Remember both only affect the innermost loop they sit inside. If you want to skip one value, reach for `continue`; if you found your target, use `break`.",
    },
]


def seed_curriculum(db: Database[dict[str, Any]]) -> None:
    """Seed or upgrade the 4-level Python RPG curriculum idempotently."""
    existing_sample = db["modules"].find_one({"id": 1})
    # Upgrade seamlessly if empty OR still on pre-milestone schema
    needs_seed = existing_sample is None or not any(
        l.get("is_milestone") for l in existing_sample.get("lessons", [])
    )
    if not needs_seed:
        return

    db["modules"].delete_many({})
    module_docs: list[dict[str, Any]] = []
    next_lesson_id = 1
    for mod_data in CURRICULUM_SEED:
        module_id = int(mod_data["order_index"])
        lessons: list[LessonDoc] = []

        for lesson_data in mod_data["lessons"]:
            lessons.append(
                LessonDoc(
                    id=next_lesson_id,
                    module_id=module_id,
                    order_index=lesson_data["order_index"],
                    title=lesson_data["title"],
                    lesson_type=lesson_data["lesson_type"],
                    is_milestone=bool(lesson_data.get("is_milestone", False)),
                    concept_intro=lesson_data["concept_intro"],
                    mascot_tip=lesson_data["mascot_tip"],
                    prompt=lesson_data["prompt"],
                    starter_code=lesson_data["starter_code"],
                    expected_output=lesson_data["expected_output"],
                    expected_keywords=list(lesson_data["expected_keywords"]),
                    choices=list(lesson_data["choices"]),
                    correct_choice_index=lesson_data["correct_choice_index"],
                    xp_reward=lesson_data["xp_reward"],
                )
            )
            next_lesson_id += 1

        module = ModuleDoc(
            id=module_id,
            order_index=mod_data["order_index"],
            title=mod_data["title"],
            slug=mod_data["slug"],
            subtitle=mod_data["subtitle"],
            description=mod_data["description"],
            difficulty=mod_data["difficulty"],
            xp_reward=mod_data["xp_reward"],
            badge_title=mod_data["badge_title"],
            theme_color=mod_data["theme_color"],
            lessons=lessons,
        )
        module_docs.append(module.model_dump())

    if module_docs:
        db["modules"].insert_many(module_docs)


def seed_events(db: Database[dict[str, Any]]) -> None:
    """Seed competitive events idempotently."""
    if db["events"].count_documents({}) > 0:
        return

    event_docs = []
    for ev in EVENTS_SEED:
        doc = EventDoc(
            id=ev["id"],
            slug=ev["slug"],
            title=ev["title"],
            category=ev["category"],
            description=ev["description"],
            difficulty=ev["difficulty"],
            time_limit_seconds=ev["time_limit_seconds"],
            xp_reward=ev["xp_reward"],
            reward_cosmetic_id=ev["reward_cosmetic_id"],
            theme_color=ev["theme_color"],
            status=ev["status"],
            questions=[EventQuestionDoc(**q) for q in ev["questions"]],
        )
        event_docs.append(doc.model_dump())

    if event_docs:
        db["events"].insert_many(event_docs)


def seed_demo_ecosystem(db: Database[dict[str, Any]]) -> None:
    """Seed realistic guild learners, XP history, event entries, and community posts once."""
    if os.getenv("PYREX_SKIP_DEMO_SEED", "").lower() in ("1", "true", "yes"):
        return

    now = datetime.now(timezone.utc)
    username_to_id: dict[str, int] = {}

    # Seed demo guild learners if none of them exist yet
    if db["users"].find_one({"email": DEMO_LEARNERS[0]["email"]}) is None:
        demo_pw_hash = hash_password("pyrex-guild-demo-account!")
        for idx, learner in enumerate(DEMO_LEARNERS):
            user_id = get_next_sequence(db, "users")
            username_to_id[learner["username"]] = user_id

            user_doc = UserDoc(
                id=user_id,
                email=learner["email"],
                username=learner["username"],
                hashed_password=demo_pw_hash,
                xp=learner["xp"],
                streak=learner["streak"],
                avatar_color=learner["avatar_color"],
                character_class=learner["character_class"],
                skill_self_rating="skilled",
                assessed_level=learner["assessed_level"],
                assessment_completed=True,
                assessment_score=6,
                unlocked_cosmetics=["emerald_scarf", "starlight_cloak"],
                equipped_cosmetics=["starlight_cloak"] if idx < 2 else ["emerald_scarf"],
                created_at=now - timedelta(days=14 - idx),
            )
            db["users"].insert_one(user_doc.model_dump())

            # Historical XP transaction (older than 7 days) + this-week XP transaction
            older_xp = max(0, learner["xp"] - learner["weekly_xp"])
            if older_xp > 0:
                tx_old = XPTransactionDoc(
                    id=get_next_sequence(db, "xp_transactions"),
                    user_id=user_id,
                    amount=older_xp,
                    source="lesson",
                    reference_id="historical",
                    description="Completed Python quests",
                    created_at=now - timedelta(days=12),
                )
                db["xp_transactions"].insert_one(tx_old.model_dump())

            tx_week = XPTransactionDoc(
                id=get_next_sequence(db, "xp_transactions"),
                user_id=user_id,
                amount=learner["weekly_xp"],
                source="event",
                reference_id="weekly_quests",
                description="Weekly arena & quest XP",
                created_at=now - timedelta(days=1, hours=idx * 2),
            )
            db["xp_transactions"].insert_one(tx_week.model_dump())

            for event_id, score, correct_cnt, time_sec in learner["event_scores"]:
                ev = next((e for e in EVENTS_SEED if e["id"] == event_id), None)
                total_q = len(ev["questions"]) if ev else 4
                entry = EventEntryDoc(
                    event_id=event_id,
                    user_id=user_id,
                    score=score,
                    correct_count=correct_cnt,
                    total_questions=total_q,
                    time_taken_seconds=time_sec,
                    xp_awarded=ev["xp_reward"] if ev else 80,
                    reward_cosmetic_id=ev["reward_cosmetic_id"] if ev else None,
                    submitted_at=now - timedelta(hours=6 + idx * 3),
                )
                db["event_entries"].replace_one(
                    {"event_id": event_id, "user_id": user_id},
                    entry.model_dump(),
                    upsert=True,
                )

    # Seed community posts if empty
    if db["community_posts"].count_documents({}) == 0:
        for idx, post_data in enumerate(DEMO_COMMUNITY_POSTS):
            author_id = username_to_id.get(post_data["username"], 0)
            if author_id == 0:
                u = db["users"].find_one({"username": post_data["username"]}, {"id": 1})
                author_id = int(u["id"]) if u else 0
            post = CommunityPostDoc(
                id=get_next_sequence(db, "community_posts"),
                user_id=author_id,
                username=post_data["username"],
                character_class=post_data["character_class"],
                title=post_data["title"],
                body=post_data["body"],
                tag=post_data["tag"],
                liked_by=[1001 + i for i in range(4 - idx)],
                created_at=now - timedelta(hours=(idx + 1) * 7),
            )
            db["community_posts"].insert_one(post.model_dump())
