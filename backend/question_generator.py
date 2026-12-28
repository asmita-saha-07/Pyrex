"""Dynamic, curriculum-grounded quiz question generator and server-side grader for Pyrex.

Generates fresh, non-repeating questions grounded strictly in the active curriculum stored
in MongoDB (`curriculum_documents`), using Google Gemini (`google-genai`) with structured
JSON outputs when `GEMINI_API_KEY` is configured and falling back seamlessly to a
sandbox-verified parametric curriculum engine when Gemini is unavailable or disabled.
"""

from __future__ import annotations

import hashlib
import io
import json
import logging
import os
import random
import re
import threading
import tokenize
import uuid
from typing import Any

from pydantic import BaseModel, Field
from pymongo import DESCENDING
from pymongo.database import Database

from curriculum_pdf import get_active_curriculum_document
from models import (
    CurriculumChapterDoc,
    CurriculumDocumentDoc,
    DynamicQuestionDoc,
    QuestionHistoryDoc,
    UserDoc,
)
from sandbox import execute_python_safely

logger = logging.getLogger("pyrex.quiz_engine")

# Bounded in-memory cache for verified PDF code snippet execution outputs
_PDF_EXEC_CACHE_LOCK = threading.Lock()
_PDF_EXEC_CACHE: dict[str, tuple[bool, str]] = {}
_PDF_EXEC_CACHE_MAX = 512


def _cached_execute_snippet(code: str) -> tuple[bool, str]:
    """Execute a code snippet in sandbox with bounded caching to avoid redundant subprocess storms."""
    key = hashlib.sha256(code.encode("utf-8")).hexdigest()
    with _PDF_EXEC_CACHE_LOCK:
        cached = _PDF_EXEC_CACHE.get(key)
        if cached is not None:
            return cached
    res = execute_python_safely(code)
    result = (bool(res.success), res.stdout.strip())
    with _PDF_EXEC_CACHE_LOCK:
        if len(_PDF_EXEC_CACHE) >= _PDF_EXEC_CACHE_MAX:
            _PDF_EXEC_CACHE.clear()
        _PDF_EXEC_CACHE[key] = result
    return result

SUPPORTED_QUESTION_TYPES = ("mcq", "fill_blank", "output_prediction", "debugging", "code")
SUPPORTED_DIFFICULTIES = ("easy", "medium", "hard")

_HERO_NAMES = ["Pip", "Aria", "Kael", "Nyx", "Sora", "Zeph", "Lyra", "Rune", "Vex", "Taro"]
_ITEM_WORDS = ["orb", "gem", "scroll", "potion", "spark", "shield", "blade", "feather", "crystal"]
_VAR_NAMES = ["xp", "score", "mana", "energy", "power", "points", "coins", "level"]


# ---------------------------------------------------------------------------
# Gemini Structured Output Schema
# ---------------------------------------------------------------------------


class _GeminiQuestionItem(BaseModel):
    chapter_order: int | None = Field(
        default=None,
        description="1-based chapter order number from the provided curriculum that this question belongs to",
    )
    question_type: str = Field(
        description="One of: mcq, fill_blank, output_prediction, debugging, code"
    )
    difficulty: str = Field(description="One of: easy, medium, hard")
    topic: str = Field(description="Exact syllabus topic from the chapter text")
    title: str = Field(description="Short RPG-flavored question title (3-6 words)")
    concept_intro: str = Field(
        description="1-2 sentence explanation grounded strictly in the provided chapter text"
    )
    prompt: str = Field(description="Clear question prompt for the student")
    code_snippet: str = Field(
        default="",
        description="Read-only Python code snippet for mcq, fill_blank, or output_prediction",
    )
    starter_code: str = Field(
        default="",
        description="Editable starter Python code (or buggy code for debugging) for code/debugging questions",
    )
    reference_solution: str = Field(
        default="",
        description="Working Python code (no imports, no input()) that solves code/debugging questions",
    )
    choices: list[str] = Field(
        default_factory=list,
        description="Exactly 4 distinct choices for mcq (and optional for output_prediction); empty for code/debugging/fill_blank",
    )
    correct_choice_index: int | None = Field(
        default=None, description="0-based index into choices for mcq"
    )
    accepted_answers: list[str] = Field(
        default_factory=list,
        description="Accepted exact text answers for fill_blank or text output_prediction",
    )
    expected_output: str = Field(
        default="",
        description="Exact expected stdout for output_prediction, debugging, or code questions",
    )
    expected_keywords: list[str] = Field(
        default_factory=list,
        description="Required Python tokens (e.g. ['for ', 'range(']) for code/debugging",
    )
    hint: str = Field(
        default="",
        description="Helpful hint grounded strictly in a rule, note, or section from the provided module PDF (without revealing the exact answer)",
    )
    explanation: str = Field(default="", description="Short explanation shown after submission")


class _GeminiQuestionBatch(BaseModel):
    questions: list[_GeminiQuestionItem]


# ---------------------------------------------------------------------------
# Helpers: Config, Hashing, History & Difficulty Scaling
# ---------------------------------------------------------------------------


def is_gemini_configured() -> bool:
    """Return True when GEMINI_API_KEY is set and Gemini is not explicitly disabled."""
    if os.getenv("PYREX_DISABLE_GEMINI", "").lower() in ("1", "true", "yes"):
        return False
    return bool(os.getenv("GEMINI_API_KEY", "").strip())


def compute_question_hash(
    question_type: str,
    prompt: str,
    code_snippet: str = "",
    starter_code: str = "",
) -> str:
    """Normalized SHA-256 fingerprint used for deduplication and history tracking."""
    norm = "|".join(
        [
            question_type.strip().lower(),
            re.sub(r"\s+", " ", prompt.strip().lower()),
            re.sub(r"\s+", " ", code_snippet.strip()),
            re.sub(r"\s+", " ", starter_code.strip()),
        ]
    )
    return hashlib.sha256(norm.encode("utf-8")).hexdigest()[:24]


def get_recent_history(
    db: Database[dict[str, Any]],
    user_id: int | None,
    scope: str,
    limit: int = 40,
) -> tuple[set[str], list[str]]:
    """Return (seen_hashes, recent_prompt_summaries) for a user & scope."""
    if user_id is None:
        return set(), []
    cursor = (
        db["question_history"]
        .find({"user_id": user_id, "scope": scope})
        .sort("seen_at", DESCENDING)
        .limit(limit)
    )
    seen_hashes: set[str] = set()
    summaries: list[str] = []
    for doc in cursor:
        h = str(doc.get("question_hash", ""))
        if h:
            seen_hashes.add(h)
        s = str(doc.get("prompt_summary", "")).strip()
        if s and len(summaries) < 12:
            summaries.append(s)
    return seen_hashes, summaries


def record_question_history(
    db: Database[dict[str, Any]],
    user_id: int | None,
    scope: str,
    questions: list[DynamicQuestionDoc],
    module_id: int | None = None,
) -> None:
    """Persist served questions in `question_history` to prevent repeats across attempts."""
    if user_id is None or not questions:
        return
    docs = [
        QuestionHistoryDoc(
            user_id=user_id,
            scope=scope,
            module_id=module_id or q.module_id,
            question_hash=q.question_hash
            or compute_question_hash(q.question_type, q.prompt, q.code_snippet, q.starter_code),
            question_type=q.question_type,
            difficulty=q.difficulty,
            prompt_summary=re.sub(r"\s+", " ", q.prompt)[:120],
        ).model_dump()
        for q in questions
    ]
    db["question_history"].insert_many(docs)


def resolve_difficulty_plan(
    count: int,
    requested_difficulty: str = "auto",
    chapter_order: int = 1,
    user: UserDoc | None = None,
) -> list[str]:
    """Compute a per-question difficulty list scaled to chapter and learner level."""
    req = requested_difficulty.strip().lower()
    if req in SUPPORTED_DIFFICULTIES:
        return [req] * count

    # Auto scaling based on chapter order + learner's assessed level / XP
    level_signal = chapter_order
    if user is not None:
        xp_tier = 1 if user.xp < 150 else 2 if user.xp < 450 else 3 if user.xp < 800 else 4
        level_signal = max(chapter_order, min(4, (user.assessed_level + xp_tier) // 2))

    if level_signal <= 1:
        pattern = ["easy", "easy", "medium", "easy", "medium"]
    elif level_signal == 2:
        pattern = ["easy", "medium", "medium", "hard", "medium"]
    elif level_signal == 3:
        pattern = ["medium", "medium", "hard", "easy", "hard"]
    else:
        pattern = ["medium", "hard", "hard", "medium", "hard"]

    return [pattern[i % len(pattern)] for i in range(count)]


def resolve_type_plan(
    count: int,
    preferred_types: list[str] | None = None,
    allow_code_execution: bool = True,
) -> list[str]:
    """Select a varied mix of question types across the requested count."""
    pool = (
        [t for t in preferred_types if t in SUPPORTED_QUESTION_TYPES]
        if preferred_types
        else list(SUPPORTED_QUESTION_TYPES)
    )
    if not allow_code_execution:
        pool = [t for t in pool if t not in ("code", "debugging")]
    if not pool:
        pool = ["mcq", "fill_blank", "output_prediction"]

    if count == 1:
        return [random.choice(pool)]

    # Ensure maximum variety within a multi-question quiz
    plan: list[str] = []
    shuffled = list(pool)
    random.shuffle(shuffled)
    for i in range(count):
        if i < len(shuffled):
            plan.append(shuffled[i])
        else:
            plan.append(random.choice(pool))
    return plan


# ---------------------------------------------------------------------------
# Gemini API Generation + Sandbox Verification
# ---------------------------------------------------------------------------


def _normalize_words(text: str) -> set[str]:
    stop = {
        "the", "and", "for", "that", "this", "with", "from", "what", "which", "does",
        "will", "when", "into", "your", "output", "python", "code", "print", "following",
        "snippet", "statement", "question", "module", "chapter", "value", "values",
        "correct", "following", "exact", "fill", "blank", "using", "used", "about",
        "complete", "missing", "predict", "produced", "after", "before", "where",
    }
    tokens = re.findall(r"[a-zA-Z_][a-zA-Z0-9_]{2,}", text.lower())
    return {t for t in tokens if t not in stop}


def _mask_answer_in_hint(hint_text: str, answer_text: str) -> str:
    """Avoid verbatim spoiling of short exact answer tokens inside a PDF study hint."""
    ans = (answer_text or "").strip().strip("`\"'")
    if not ans or len(ans) < 2 or len(ans) > 36:
        return hint_text
    if re.fullmatch(r"[A-Za-z_][A-Za-z0-9_]*", ans):
        masked = re.sub(rf"\b{re.escape(ans)}\b", "____", hint_text, flags=re.IGNORECASE)
        return masked
    return hint_text


def _derive_pdf_hint(
    chapter: CurriculumChapterDoc,
    prompt: str = "",
    answer_text: str = "",
    code_snippet: str = "",
    explicit_hint: str = "",
) -> str:
    """Build a concrete, non-spoiler hint grounded strictly in the uploaded module PDF.

    Priority:
    1. Explicit `Hint:` extracted directly from the module PDF (e.g., Backup Questions B1–B10).
    2. Highest-overlap study section bullet or sentence from the module's own PDF text,
       annotated with the PDF section title (redacting verbatim exact-token spoilers).
    3. Most relevant Key Term definition from the module PDF.
    """
    cleaned_explicit = re.sub(r"\s+", " ", (explicit_hint or "").strip())
    if cleaned_explicit and not cleaned_explicit.lower().startswith(("review ", "check the key terms", "trace each statement")):
        return f"PDF Hint ({chapter.title}): {cleaned_explicit}"

    query_words = _normalize_words(f"{prompt} {code_snippet}")
    ans_clean = (answer_text or "").strip().strip("`\"'").lower()

    candidates: list[tuple[int, str]] = []

    for sec in chapter.study_sections:
        sec_label = f"{chapter.title} — {sec.title}"
        # Score bullets first (concise, great as hints)
        for b in sec.bullets:
            b_clean = re.sub(r"\s+", " ", b).strip()
            if len(b_clean) < 18:
                continue
            words = _normalize_words(b_clean)
            overlap = len(query_words & words)
            # Small bonus if section title matches prompt
            overlap += len(query_words & _normalize_words(sec.title)) * 2
            masked = _mask_answer_in_hint(b_clean, answer_text)
            if masked.count("____") <= 2:
                candidates.append((overlap + 1, f"From {sec_label}: {masked[:190]}"))

        # Score prose sentences from the study section
        for sent in re.split(r"(?<=[.!?])\s+", sec.body):
            s_clean = re.sub(r"\s+", " ", sent).strip()
            if not (24 <= len(s_clean) <= 210):
                continue
            words = _normalize_words(s_clean)
            overlap = len(query_words & words)
            overlap += len(query_words & _normalize_words(sec.title)) * 2
            masked = _mask_answer_in_hint(s_clean, answer_text)
            if masked.count("____") <= 2:
                candidates.append((overlap, f"From {sec_label}: {masked}"))

    # Also consider Key Terms from the PDF (when the question isn't directly asking for that exact term's definition)
    for kt in chapter.key_term_definitions:
        term = str(kt.get("term", "")).strip()
        defn = str(kt.get("definition", "")).strip()
        if not term or not defn:
            continue
        if defn.lower() in prompt.lower() or term.lower() == ans_clean:
            continue
        overlap = len(query_words & _normalize_words(f"{term} {defn}"))
        if overlap > 0:
            masked = _mask_answer_in_hint(defn, answer_text)
            candidates.append((overlap + 1, f"From {chapter.title} Key Terms ({term}): {masked[:180]}"))

    if candidates:
        candidates.sort(key=lambda item: item[0], reverse=True)
        return candidates[0][1]

    # Last fallback: cite the first study section or learning objective directly from the PDF
    if chapter.study_sections:
        first_sec = chapter.study_sections[0]
        excerpt = (first_sec.bullets[0] if first_sec.bullets else first_sec.body[:160]).strip()
        if excerpt:
            return f"From {chapter.title} — {first_sec.title}: {_mask_answer_in_hint(excerpt, answer_text)}"
    if chapter.learning_objectives:
        return f"From {chapter.title} Objectives: {chapter.learning_objectives[0]}"
    return f"Review the study notes in {chapter.title}."


def _verify_and_convert_gemini_item(
    item: _GeminiQuestionItem,
    chapter: CurriculumChapterDoc,
    module_id: int,
    lesson_id: int | None,
    xp_reward: int,
    points: int,
) -> DynamicQuestionDoc | None:
    """Validate a Gemini-generated question and verify code/output via sandbox.py."""
    qtype = item.question_type.strip().lower()
    if qtype not in SUPPORTED_QUESTION_TYPES:
        return None
    diff = item.difficulty.strip().lower()
    if diff not in SUPPORTED_DIFFICULTIES:
        diff = "medium"

    prompt = item.prompt.strip()
    if len(prompt) < 8:
        return None

    choices = [str(c).strip() for c in item.choices if str(c).strip()]
    correct_idx = item.correct_choice_index
    accepted = [str(a).strip() for a in item.accepted_answers if str(a).strip()]
    expected_out = item.expected_output.strip()
    expected_kw = [str(k) for k in item.expected_keywords if str(k).strip()]
    code_snippet = item.code_snippet.strip()
    starter_code = item.starter_code.strip()

    if qtype == "mcq":
        if len(choices) < 2:
            return None
        if correct_idx is None or not (0 <= correct_idx < len(choices)):
            return None
        # Ensure unique choices
        if len(set(choices)) < len(choices):
            return None
    elif qtype == "fill_blank":
        if not accepted and expected_out:
            accepted = [expected_out]
        if not accepted:
            return None
        choices = []
        correct_idx = None
    elif qtype == "output_prediction":
        if not code_snippet:
            return None
        # Execute code_snippet in sandbox to guarantee 100% accurate expected_output
        res = execute_python_safely(code_snippet)
        if not res.success or not res.stdout.strip():
            return None
        verified_out = res.stdout.strip()
        expected_out = verified_out
        if choices:
            if verified_out not in choices:
                if correct_idx is not None and 0 <= correct_idx < len(choices):
                    choices[correct_idx] = verified_out
                else:
                    choices[0] = verified_out
                    correct_idx = 0
            else:
                correct_idx = choices.index(verified_out)
            # Deduplicate choices while preserving verified_out; drop choice mode if <2 unique
            deduped: list[str] = []
            for c in choices:
                if c not in deduped:
                    deduped.append(c)
            if len(deduped) >= 2:
                choices = deduped
                correct_idx = choices.index(verified_out)
            else:
                choices = []
                correct_idx = None
        if not accepted:
            accepted = [verified_out]
    elif qtype in ("debugging", "code"):
        ref_code = item.reference_solution.strip()
        if not ref_code:
            return None
        ref_res = execute_python_safely(ref_code)
        if not ref_res.success or not ref_res.stdout.strip():
            return None
        expected_out = ref_res.stdout.strip()
        # Ensure expected_keywords actually appear in the reference solution
        expected_kw = [kw for kw in expected_kw if kw in ref_code]
        if not expected_out:
            return None
        if qtype == "debugging":
            if not starter_code:
                return None
            # Verify buggy starter_code doesn't already print the exact expected output
            bug_res = execute_python_safely(starter_code)
            if bug_res.success and bug_res.stdout.strip() == expected_out:
                return None
        choices = []
        correct_idx = None

    qhash = compute_question_hash(qtype, prompt, code_snippet, starter_code)
    ans_for_hint = (
        choices[correct_idx]
        if (qtype == "mcq" and correct_idx is not None and correct_idx < len(choices))
        else (accepted[0] if accepted else expected_out)
    )
    grounded_hint = _derive_pdf_hint(
        chapter,
        prompt=prompt,
        answer_text=ans_for_hint,
        code_snippet=code_snippet or starter_code,
        explicit_hint=item.hint.strip(),
    )
    return DynamicQuestionDoc(
        id=f"dq_{uuid.uuid4().hex[:10]}",
        question_type=qtype,
        difficulty=diff,
        topic=item.topic.strip() or (chapter.topics[0] if chapter.topics else chapter.title),
        module_id=module_id,
        lesson_id=lesson_id,
        title=item.title.strip() or f"{chapter.title} Challenge",
        concept_intro=item.concept_intro.strip() or chapter.description,
        prompt=prompt,
        code_snippet=code_snippet,
        starter_code=starter_code,
        choices=choices,
        correct_choice_index=correct_idx,
        accepted_answers=accepted,
        expected_output=expected_out,
        expected_keywords=expected_kw,
        hint=grounded_hint,
        explanation=item.explanation.strip(),
        points=points,
        xp_reward=xp_reward,
        question_hash=qhash,
        source="gemini",
    )


def _generate_with_gemini(
    chapters: list[CurriculumChapterDoc],
    module_id_map: dict[int, int],
    count: int,
    difficulty_plan: list[str],
    type_plan: list[str],
    seen_hashes: set[str],
    recent_summaries: list[str],
    topic_focus: str = "",
    lesson_id: int | None = None,
    xp_reward: int = 25,
    points: int = 20,
) -> list[DynamicQuestionDoc]:
    """Call Gemini API with strict syllabus grounding and structured JSON schema."""
    if not is_gemini_configured():
        return []

    try:
        from google import genai
        from google.genai import types
    except Exception:
        return []

    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    model_name = os.getenv("GEMINI_MODEL", "gemini-2.5-flash").strip() or "gemini-2.5-flash"

    # Build grounded syllabus context capped to a reasonable token budget
    context_blocks: list[str] = []
    per_ch_budget = max(1200, 9000 // max(1, len(chapters)))
    for ch in chapters:
        block = (
            f"### {ch.title} (Chapter {ch.order_index}, Difficulty: {ch.difficulty})\n"
            f"Topics: {', '.join(ch.topics)}\n"
            f"Study Material Excerpt:\n{ch.raw_text[:per_ch_budget]}\n"
        )
        if ch.code_examples:
            block += "Code Examples in Syllabus:\n" + "\n---\n".join(ch.code_examples[:5]) + "\n"
        pdf_hints = [
            str(q.get("hint", "")).strip()
            for q in ch.extracted_questions
            if q.get("hint")
        ][:6]
        if pdf_hints:
            block += "Example Hints from this Module PDF:\n" + "\n".join(f"- {h}" for h in pdf_hints) + "\n"
        context_blocks.append(block)

    avoid_block = (
        "\n".join(f"- {s}" for s in recent_summaries)
        if recent_summaries
        else "(none yet)"
    )

    spec_lines = [
        f"{i + 1}. chapter_order={chapters[i % len(chapters)].order_index}, "
        f"type={type_plan[i]}, difficulty={difficulty_plan[i]}"
        for i in range(count)
    ]

    prompt = (
        "You are the Pyrex Python RPG Quiz Master. Generate fresh, varied Python questions "
        "grounded STRICTLY in the provided curriculum study material.\n\n"
        "RULES:\n"
        "1. STRICT SYLLABUS GROUNDING: Every question, concept, hint, and Python feature MUST come "
        "ONLY from the uploaded module PDF text below. Do NOT introduce topics from other modules or outside this PDF.\n"
        "2. PDF-GROUNDED HINTS: Every `hint` MUST reference a specific rule, definition, or concept taught in the provided study material (without revealing the exact answer).\n"
        "3. SANDBOX SAFETY: All Python code snippets and reference solutions must use ONLY "
        "built-in Python (no imports, no input(), no file I/O, no dunder access other than __init__ in classes).\n"
        "4. QUESTION TYPES:\n"
        "   - mcq: 4 distinct choices and valid 0-based correct_choice_index.\n"
        "   - fill_blank: Include `____` in prompt or code_snippet; provide exact short accepted_answers.\n"
        "   - output_prediction: Provide runnable Python in code_snippet that prints output; put exact stdout in expected_output (and optionally 4 choices).\n"
        "   - debugging: Provide buggy Python in starter_code, fixed code in reference_solution, and exact expected_output.\n"
        "   - code: Provide starter_code template, working reference_solution, expected_output, and 1-2 expected_keywords.\n"
        "5. NO REPETITION: Do NOT repeat or closely paraphrase any previous questions listed below.\n"
        f"{f'6. TOPIC FOCUS: Prioritize this topic from the chapter: {topic_focus}' if topic_focus else ''}\n\n"
        f"REQUESTED QUESTIONS ({count} total):\n" + "\n".join(spec_lines) + "\n\n"
        f"PREVIOUSLY ASKED (AVOID REPEATING):\n{avoid_block}\n\n"
        "CURRICULUM STUDY MATERIAL:\n" + "\n\n".join(context_blocks)
    )

    try:
        http_opts = getattr(types, "HttpOptions", None)
        client = (
            genai.Client(api_key=api_key, http_options=http_opts(timeout=15000))
            if http_opts is not None
            else genai.Client(api_key=api_key)
        )
        response = client.models.generate_content(
            model=model_name,
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=_GeminiQuestionBatch,
                temperature=0.85,
            ),
        )
        raw_text = response.text or ""
        batch = _GeminiQuestionBatch.model_validate(json.loads(raw_text))
    except Exception as exc:
        logger.warning("Gemini question generation failed (falling back to curriculum engine): %s", exc)
        return []

    validated: list[DynamicQuestionDoc] = []
    local_hashes = set(seen_hashes)
    chapters_by_order = {ch.order_index: ch for ch in chapters}

    for idx, item in enumerate(batch.questions):
        ch = (
            chapters_by_order.get(item.chapter_order)
            if item.chapter_order is not None
            else None
        ) or chapters[idx % len(chapters)]
        mod_id = module_id_map.get(ch.order_index, ch.order_index)
        doc = _verify_and_convert_gemini_item(
            item,
            chapter=ch,
            module_id=mod_id,
            lesson_id=lesson_id,
            xp_reward=xp_reward,
            points=points,
        )
        if doc is None or doc.question_hash in local_hashes:
            continue
        local_hashes.add(doc.question_hash)
        validated.append(doc)
        if len(validated) >= count:
            break

    return validated


# ---------------------------------------------------------------------------
# Curriculum-Grounded Parametric Fallback Engine (No Hardcoded Static Bank)
# ---------------------------------------------------------------------------


def _chapter_concept_tags(chapter: CurriculumChapterDoc) -> set[str]:
    """Detect Python concepts ACTUALLY taught in this chapter (strictly scoped to prevent cross-module leakage)."""
    title_lower = chapter.title.lower()
    heading_blob = " ".join([chapter.title, chapter.subtitle, " ".join(chapter.topics)]).lower()
    code_blob = "\n".join(chapter.code_examples)
    tags: set[str] = set()

    # Exact single-topic module title matching first (prevents e.g. 'Sets' from leaking 'Lists' or 'Dictionaries')
    if re.search(r"\bintroduction\b", title_lower):
        return {"intro_print"}
    if re.search(r"\bfundamentals\b", title_lower):
        tags.update({"variables", "operators"})
        if any(k in heading_blob for k in ("conditional", "if, elif", "branching")):
            tags.add("conditionals")
        return tags
    if re.search(r"\blists?\b", title_lower) and "tuple" not in title_lower and "dict" not in title_lower:
        return {"lists"}
    if re.search(r"\bloops?\b", title_lower):
        return {"loops"}
    if re.search(r"\bsets?\b", title_lower) and "dict" not in title_lower and "tuple" not in title_lower:
        return {"sets"}
    if re.search(r"\btuples?\b", title_lower) and "list" not in title_lower and "dict" not in title_lower:
        return {"tuples"}
    if re.search(r"\bstrings?\b", title_lower):
        return {"strings"}
    if re.search(r"\bdictionar(?:y|ies)\b|\bdicts?\b", title_lower) and "set" not in title_lower and "tuple" not in title_lower:
        return {"dictionaries"}
    if re.search(r"\bfunctions?\b", title_lower) and "oop" not in title_lower and "class" not in title_lower:
        return {"functions"}

    # Combined/custom chapter fallback (e.g. multi-topic chapters from a combined PDF)
    if any(k in heading_blob for k in ("variable", "data type", "int, float")):
        tags.add("variables")
    if any(k in heading_blob for k in ("operator", "expression", "arithmetic", "floor division", "modulus")):
        tags.add("operators")
    if any(k in heading_blob for k in ("conditional", "if, elif", "branching")) or re.search(r"^\s*if\s+.+:", code_blob, re.M):
        tags.add("conditionals")
    if any(k in heading_blob for k in ("for loop", "while loop", "control flow", "loops", "range(", "break", "continue", "iteration")) or re.search(r"^\s*(for|while)\s+", code_blob, re.M):
        tags.add("loops")
    if any(k in heading_blob for k in ("string", "f-string", "substring")):
        tags.add("strings")
    if any(k in heading_blob for k in ("list", "slicing", "comprehension", "data structure")) or re.search(r"=\s*\[.+\]", code_blob):
        tags.add("lists")
    if any(k in heading_blob for k in ("tuple", "unpacking")):
        tags.add("tuples")
    if any(k in heading_blob for k in ("set", "unique elements", "union", "intersection")):
        tags.add("sets")
    if any(k in heading_blob for k in ("dict", "dictionary", "key-value")):
        tags.add("dictionaries")
    if any(k in heading_blob for k in ("functions", "defining functions", "recursion", "scope", "parameter")) or re.search(r"^\s*def\s+", code_blob, re.M):
        tags.add("functions")
    if any(k in heading_blob for k in ("oop", "classes", "inheritance", "methods & objects", "object-oriented programming")) or re.search(r"^\s*class\s+", code_blob, re.M):
        tags.add("oop")

    if not tags or any(k in heading_blob for k in ("introduction", "first python program", "basic syntax", "print()")):
        tags.add("intro_print")

    return tags


def _make_numeric_distractors(correct: int, count: int = 3) -> list[str]:
    """Generate plausible distinct integer distractors around `correct`."""
    offsets = [-3, -2, -1, 1, 2, 3, 4, 5, -4, 6, 10]
    random.shuffle(offsets)
    vals: list[str] = []
    for off in offsets:
        cand = str(correct + off)
        if cand != str(correct) and cand not in vals:
            vals.append(cand)
        if len(vals) >= count:
            break
    return vals


def _build_shuffled_mcq(correct_str: str, distractors: list[str]) -> tuple[list[str], int]:
    """Assemble 4 unique choices and return (choices, correct_index)."""
    unique_dist: list[str] = []
    for d in distractors:
        ds = str(d).strip()
        if ds and ds != correct_str and ds not in unique_dist:
            unique_dist.append(ds)
        if len(unique_dist) == 3:
            break
    idx = 1
    while len(unique_dist) < 3:
        cand = f"Option {idx}"
        if cand != correct_str and cand not in unique_dist:
            unique_dist.append(cand)
        idx += 1
    choices = [correct_str, *unique_dist]
    random.shuffle(choices)
    return choices, choices.index(correct_str)


def _replace_token_span(code: str, start: tuple[int, int], end: tuple[int, int], replacement: str) -> str:
    """Replace an exact (line, col) span in Python source code cleanly."""
    lines = code.splitlines(keepends=True)
    s_line, s_col = start
    e_line, e_col = end
    if s_line != e_line or s_line < 1 or s_line > len(lines):
        return code
    ln = lines[s_line - 1]
    lines[s_line - 1] = ln[:s_col] + replacement + ln[e_col:]
    return "".join(lines)


def _jitter_int_tokens(code: str) -> str:
    """Lightly vary standalone integer tokens only (never inside strings, comments, or floats)."""
    try:
        tokens = list(tokenize.generate_tokens(io.StringIO(code).readline))
    except tokenize.TokenError:
        return code
    edits: list[tuple[tuple[int, int], tuple[int, int], str]] = []
    for tok in tokens:
        if tok.type == tokenize.NUMBER and tok.string.isdigit():
            val = int(tok.string)
            if 2 <= val <= 50:
                delta = random.choice([-1, 0, 1, 2])
                new_val = str(max(2, val + delta))
                if new_val != tok.string:
                    edits.append((tok.start, tok.end, new_val))
    result = code
    for start, end, repl in reversed(edits):
        result = _replace_token_span(result, start, end, repl)
    return result


def _pick_fill_blank_candidates(code: str, chapter_order: int) -> list[tuple[str, str]]:
    """Return `(keyword, blanked_code)` candidates using Python tokenizer (never blanking inside strings/comments).

    Prioritizes chapter-specific tokens over `print` on Modules 2+ so fill-in-the-blank
    questions test actual topic keywords/methods instead of repeating `print`.
    """
    priority_tokens = [
        "return", "range", "len", "for", "while", "elif", "continue", "break",
        "def", "class", "set", "tuple", "dict", "list", "append", "extend", "pop",
        "insert", "sort", "add", "discard", "remove", "union", "intersection",
        "get", "keys", "values", "items", "update", "upper", "lower", "strip",
        "split", "replace", "join", "count", "index", "in", "not", "and", "or",
        "global", "type", "int", "float", "str", "bool",
    ]
    if chapter_order <= 1:
        ordered_pool = ["print"] + priority_tokens
    else:
        ordered_pool = priority_tokens + ["print"]

    try:
        tokens = list(tokenize.generate_tokens(io.StringIO(code).readline))
    except tokenize.TokenError:
        return []

    found_by_kw: dict[str, tuple[tuple[int, int], tuple[int, int]]] = {}
    for tok in tokens:
        if tok.type == tokenize.NAME and tok.string in ordered_pool and tok.string not in found_by_kw:
            found_by_kw[tok.string] = (tok.start, tok.end)

    # Shuffle non-print matches for variety while keeping `print` last on Modules 2+
    non_print = [kw for kw in found_by_kw if kw != "print"]
    random.shuffle(non_print)
    ordered_hits = (["print"] + non_print) if (chapter_order <= 1 and "print" in found_by_kw) else (
        non_print + (["print"] if "print" in found_by_kw else [])
    )

    candidates: list[tuple[str, str]] = []
    for kw in ordered_hits:
        start, end = found_by_kw[kw]
        candidates.append((kw, _replace_token_span(code, start, end, "____")))
    return candidates


def _inject_token_bug(code: str) -> str | None:
    """Inject a single syntax-aware operator/builtin bug outside string literals and comments."""
    op_swaps = {"+": "-", ">=": "<", "+=": "-=", "*": "+", "==": "!="}
    try:
        tokens = list(tokenize.generate_tokens(io.StringIO(code).readline))
    except tokenize.TokenError:
        return None
    for tok in tokens:
        if tok.type == tokenize.OP and tok.string in op_swaps:
            return _replace_token_span(code, tok.start, tok.end, op_swaps[tok.string])
    for tok in tokens:
        if tok.type == tokenize.NAME and tok.string == "print":
            return _replace_token_span(code, tok.start, tok.end, "Print")
    return None


def _synthesize_from_pdf_code_example(
    chapter: CurriculumChapterDoc,
    qtype: str,
    difficulty: str,
    module_id: int,
    lesson_id: int | None,
    xp_reward: int,
    points: int,
    used_hashes: set[str] | None = None,
) -> DynamicQuestionDoc | None:
    """Turn an actual code snippet extracted from the chapter PDF into a non-repeating dynamic question."""
    if not chapter.code_examples:
        return None
    blocked = used_hashes or set()
    examples = list(chapter.code_examples)
    random.shuffle(examples)

    for raw_code in examples:
        varied_code = _jitter_int_tokens(raw_code)
        ok, out = _cached_execute_snippet(varied_code)
        if not ok or not out:
            ok, out = _cached_execute_snippet(raw_code)
            varied_code = raw_code
        if not ok or not out:
            continue
        topic = chapter.topics[0] if chapter.topics else chapter.title

        if qtype == "output_prediction":
            prompt = f"Predict the exact console output produced by this Python snippet from {chapter.title}:"
            qhash = compute_question_hash("output_prediction", "pdf_code", varied_code)
            if qhash in blocked:
                continue
            return DynamicQuestionDoc(
                id=f"dq_{uuid.uuid4().hex[:10]}",
                question_type="output_prediction",
                difficulty=difficulty,
                topic=topic,
                module_id=module_id,
                lesson_id=lesson_id,
                title=f"Predict Output: {topic[:28]}",
                concept_intro=chapter.description,
                prompt=prompt,
                code_snippet=varied_code,
                expected_output=out,
                accepted_answers=[out],
                hint=_derive_pdf_hint(chapter, prompt=prompt, answer_text=out, code_snippet=varied_code),
                explanation=f"Executing this snippet from {chapter.title} outputs: {out}",
                points=points,
                xp_reward=xp_reward,
                question_hash=qhash,
                source="curriculum_pdf",
            )

        if qtype == "mcq" and "\n" not in out and len(out) <= 40:
            prompt = f"What does this Python snippet from {chapter.title} output?"
            qhash = compute_question_hash("mcq", prompt, varied_code)
            if qhash in blocked:
                continue
            if re.fullmatch(r"-?\d+", out):
                distractors = _make_numeric_distractors(int(out), 3)
            elif out in ("True", "False"):
                distractors = ["False" if out == "True" else "True", "None", "Error"]
            else:
                distractors = ["None", "Error", "[]", f"'{out}'" if not out.startswith("'") else out.strip("'")]
            choices, c_idx = _build_shuffled_mcq(out, distractors)
            return DynamicQuestionDoc(
                id=f"dq_{uuid.uuid4().hex[:10]}",
                question_type="mcq",
                difficulty=difficulty,
                topic=topic,
                module_id=module_id,
                lesson_id=lesson_id,
                title=f"Code Output Check: {topic[:24]}",
                concept_intro=chapter.description,
                prompt=prompt,
                code_snippet=varied_code,
                choices=choices,
                correct_choice_index=c_idx,
                expected_output=out,
                hint=_derive_pdf_hint(chapter, prompt=prompt, answer_text=out, code_snippet=varied_code),
                explanation=f"Executing this snippet from {chapter.title} outputs `{out}`.",
                points=points,
                xp_reward=xp_reward,
                question_hash=qhash,
                source="curriculum_pdf",
            )

        if qtype == "fill_blank":
            for kw, blanked in _pick_fill_blank_candidates(varied_code, chapter.order_index):
                prompt = f"Fill in the missing Python keyword/method (`____`) from {chapter.title} so this snippet outputs `{out}`:"
                qhash = compute_question_hash("fill_blank", prompt, blanked)
                if qhash in blocked:
                    continue
                return DynamicQuestionDoc(
                    id=f"dq_{uuid.uuid4().hex[:10]}",
                    question_type="fill_blank",
                    difficulty=difficulty,
                    topic=topic,
                    module_id=module_id,
                    lesson_id=lesson_id,
                    title=f"Fill the Blank: {topic[:28]}",
                    concept_intro=chapter.description,
                    prompt=prompt,
                    code_snippet=blanked,
                    accepted_answers=[kw],
                    expected_output=kw,
                    hint=_derive_pdf_hint(chapter, prompt=prompt, answer_text=kw, code_snippet=blanked),
                    explanation=f"The missing token is `{kw}` (from {chapter.title}).",
                    points=points,
                    xp_reward=xp_reward,
                    question_hash=qhash,
                    source="curriculum_pdf",
                )

        if qtype == "debugging":
            buggy = _inject_token_bug(varied_code)
            if buggy:
                prompt = f"Fix the bug in this Python snippet from {chapter.title} so it outputs exactly `{out}`:"
                qhash = compute_question_hash("debugging", prompt, starter_code=buggy)
                if qhash in blocked:
                    continue
                bug_ok, bug_out = _cached_execute_snippet(buggy)
                if not bug_ok or bug_out != out:
                    return DynamicQuestionDoc(
                        id=f"dq_{uuid.uuid4().hex[:10]}",
                        question_type="debugging",
                        difficulty=difficulty,
                        topic=topic,
                        module_id=module_id,
                        lesson_id=lesson_id,
                        title=f"Debug Spell: {topic[:28]}",
                        concept_intro=chapter.description,
                        prompt=prompt,
                        starter_code=buggy,
                        expected_output=out,
                        expected_keywords=[],
                        hint=_derive_pdf_hint(chapter, prompt=prompt, answer_text=out, code_snippet=varied_code),
                        explanation=f"Fixing the bug restores the expected output `{out}` (from {chapter.title}).",
                        points=points,
                        xp_reward=xp_reward,
                        question_hash=qhash,
                        source="curriculum_pdf",
                    )

        if qtype == "code" and len(varied_code.splitlines()) >= 2 and "print(" in varied_code:
            # Turn the PDF snippet into a guided code-completion quest by blanking the final print line
            lines = varied_code.splitlines()
            print_idx = next((i for i in range(len(lines) - 1, -1, -1) if "print(" in lines[i]), None)
            if print_idx is not None and print_idx > 0:
                starter = "\n".join(lines[:print_idx]) + "\n# Complete the print(...) statement to produce the expected output\n"
                prompt = (
                    f"Using the concepts from {chapter.title}, complete this Python snippet so it prints:\n`{out}`"
                )
                qhash = compute_question_hash("code", prompt, starter_code=starter)
                if qhash in blocked:
                    continue
                return DynamicQuestionDoc(
                    id=f"dq_{uuid.uuid4().hex[:10]}",
                    question_type="code",
                    difficulty=difficulty,
                    topic=topic,
                    module_id=module_id,
                    lesson_id=lesson_id,
                    title=f"Code Practice: {topic[:24]}",
                    concept_intro=chapter.description,
                    prompt=prompt,
                    starter_code=starter,
                    expected_output=out,
                    expected_keywords=["print("],
                    hint=_derive_pdf_hint(chapter, prompt=prompt, answer_text=out, code_snippet=varied_code),
                    explanation=f"Completing the snippet prints `{out}` (from {chapter.title}).",
                    points=points,
                    xp_reward=xp_reward,
                    question_hash=qhash,
                    source="curriculum_pdf",
                )

    return None


def _synthesize_from_pdf_prose(
    chapter: CurriculumChapterDoc,
    qtype: str,
    difficulty: str,
    module_id: int,
    lesson_id: int | None,
    xp_reward: int,
    points: int,
    used_hashes: set[str] | None = None,
) -> DynamicQuestionDoc | None:
    """Generate a non-repeating syllabus-grounded fill_blank or mcq directly from PDF study sections."""
    blocked = used_hashes or set()
    source_prose = (
        "\n".join(
            f"{sec.body}\n" + "\n".join(sec.bullets) for sec in chapter.study_sections
        )
        if chapter.study_sections
        else chapter.raw_text
    )
    sentences = [
        re.sub(r"\s+", " ", s).strip()
        for s in re.split(r"(?<=[.!?])\s+", source_prose)
        if 35 <= len(s.strip()) <= 200 and not s.strip().endswith("?")
    ]
    if not sentences or not chapter.key_terms:
        return None

    random.shuffle(sentences)
    terms = list(chapter.key_terms)
    random.shuffle(terms)

    for sent in sentences:
        for term in terms:
            if len(term) < 3:
                continue
            m = re.search(rf"\b({re.escape(term)})\b", sent, re.IGNORECASE)
            if not m:
                continue
            exact_word = m.group(1)
            cloze = sent[: m.start()] + "____" + sent[m.end() :]
            topic = chapter.topics[0] if chapter.topics else chapter.title

            if qtype == "fill_blank":
                prompt = f"Complete this concept from {chapter.title}:\n\"{cloze}\""
                qhash = compute_question_hash("fill_blank", prompt)
                if qhash in blocked:
                    continue
                return DynamicQuestionDoc(
                    id=f"dq_{uuid.uuid4().hex[:10]}",
                    question_type="fill_blank",
                    difficulty=difficulty,
                    topic=topic,
                    module_id=module_id,
                    lesson_id=lesson_id,
                    title=f"Syllabus Cloze: {topic[:26]}",
                    concept_intro=chapter.description,
                    prompt=prompt,
                    accepted_answers=[exact_word, exact_word.lower()],
                    expected_output=exact_word,
                    hint=_derive_pdf_hint(chapter, prompt=prompt, answer_text=exact_word),
                    explanation=f"From {chapter.title}: {sent}",
                    points=points,
                    xp_reward=xp_reward,
                    question_hash=qhash,
                    source="curriculum_pdf",
                )

            if qtype == "mcq":
                # Distractors MUST come strictly from THIS uploaded module's own key terms
                module_term_pool = [t for t in chapter.key_terms if t.lower() != exact_word.lower()]
                for kt in chapter.key_term_definitions:
                    t = str(kt.get("term", "")).strip()
                    if t and t.lower() != exact_word.lower() and t.lower() not in {x.lower() for x in module_term_pool}:
                        module_term_pool.append(t)
                if len(module_term_pool) < 3:
                    continue
                prompt = f"Which syllabus term correctly completes this statement from {chapter.title}?\n\"{cloze}\""
                qhash = compute_question_hash("mcq", prompt)
                if qhash in blocked:
                    continue
                choices, correct_idx = _build_shuffled_mcq(exact_word, module_term_pool)
                return DynamicQuestionDoc(
                    id=f"dq_{uuid.uuid4().hex[:10]}",
                    question_type="mcq",
                    difficulty=difficulty,
                    topic=topic,
                    module_id=module_id,
                    lesson_id=lesson_id,
                    title=f"Concept Check: {topic[:26]}",
                    concept_intro=chapter.description,
                    prompt=prompt,
                    choices=choices,
                    correct_choice_index=correct_idx,
                    hint=_derive_pdf_hint(chapter, prompt=prompt, answer_text=exact_word),
                    explanation=f"Correct answer: `{exact_word}` — {sent}",
                    points=points,
                    xp_reward=xp_reward,
                    question_hash=qhash,
                    source="curriculum_pdf",
                )
    return None


def _synthesize_parametric_question(
    chapter: CurriculumChapterDoc,
    qtype: str,
    difficulty: str,
    module_id: int,
    lesson_id: int | None,
    xp_reward: int,
    points: int,
) -> DynamicQuestionDoc:
    """Dynamically synthesize a fresh, randomized, sandbox-verified Python question matching chapter concepts."""
    tags = _chapter_concept_tags(chapter)
    topic = random.choice(chapter.topics) if chapter.topics else chapter.title

    # Pick a concept family strictly from tags present in this chapter
    if not tags:
        prose_q = _synthesize_from_pdf_prose(
            chapter,
            qtype if qtype in ("mcq", "fill_blank") else "mcq",
            difficulty,
            module_id,
            lesson_id,
            xp_reward,
            points,
        )
        if prose_q is not None:
            return prose_q
        tags = {"intro_print"}

    # If the chapter has higher-level concepts AND intro_print, prefer the specific tags unless intro-only
    specific_tags = tags - {"intro_print"}
    chosen_tag = random.choice(sorted(specific_tags)) if specific_tags else "intro_print"
    var = random.choice(_VAR_NAMES)
    hero = random.choice(_HERO_NAMES)
    item = random.choice(_ITEM_WORDS)

    # --- 0. STRICT INTRO / PRINT()-ONLY CHAPTERS (e.g., Module 01: Introduction to Python) ---
    if chosen_tag == "intro_print":
        greetings = [
            f"Hello, {hero}!",
            "Welcome to Python Programming",
            f"Learning Python with {hero}",
            "Hello, World!",
            f"Python Quest: {item.title()}",
        ]
        msg = random.choice(greetings)
        a_num, b_num = random.randint(2, 12), random.randint(2, 12)

        if qtype == "code":
            if difficulty == "hard":
                msg2 = random.choice(["Course: Python Programming", "Ready to code!", f"Hero: {hero}"])
                exp_out = f"{msg}\n{msg2}"
                prompt = (
                    f'Using two `print()` statements, display `{msg}` on the first line and `{msg2}` on the second line.'
                )
                starter = '# Write two print() statements below\n'
            else:
                exp_out = msg
                prompt = f'Write a Python statement using `print()` to display exactly: `{msg}`'
                starter = '# Display the exact message using print()\nprint("...")\n'
            return DynamicQuestionDoc(
                id=f"dq_{uuid.uuid4().hex[:10]}",
                question_type="code",
                difficulty=difficulty,
                topic=topic,
                module_id=module_id,
                lesson_id=lesson_id,
                title=f"First Python Output: {hero}",
                concept_intro=chapter.description,
                prompt=prompt,
                starter_code=starter,
                expected_output=exp_out,
                expected_keywords=["print("],
                hint="Use lowercase `print(...)` with matching straight quotation marks.",
                explanation=f"`print()` sends the string directly to standard output: `{exp_out}`.",
                points=points,
                xp_reward=xp_reward,
                question_hash=compute_question_hash("code", prompt, starter_code=starter),
                source="curriculum_pdf",
            )

        if qtype == "debugging":
            bug_variant = random.choice(["case", "math"])
            if bug_variant == "case":
                buggy = f'# Bug: wrong capitalization on function name!\nPrint("{msg}")\n'
                exp_out = msg
                prompt = f'Fix the beginner syntax mistake in this Python program so it prints `{msg}`:'
                hint = "Python is case-sensitive: built-in `print` must be all lowercase!"
            else:
                buggy = f'# Bug: printed the expression as text instead of calculating it!\nprint("{a_num} + {b_num}")\n'
                exp_out = str(a_num + b_num)
                prompt = f"Fix this `print()` call so Python outputs the numeric sum `{exp_out}` instead of the literal text:"
                hint = "Remove the quotation marks around the math expression so Python evaluates it."
            return DynamicQuestionDoc(
                id=f"dq_{uuid.uuid4().hex[:10]}",
                question_type="debugging",
                difficulty=difficulty,
                topic=topic,
                module_id=module_id,
                lesson_id=lesson_id,
                title="Debug Beginner Syntax",
                concept_intro=chapter.description,
                prompt=prompt,
                starter_code=buggy,
                expected_output=exp_out,
                expected_keywords=["print("],
                hint=hint,
                explanation=f"Once corrected, Python executes `print()` cleanly and outputs `{exp_out}`.",
                points=points,
                xp_reward=xp_reward,
                question_hash=compute_question_hash("debugging", prompt, starter_code=buggy),
                source="curriculum_pdf",
            )

        if qtype == "fill_blank":
            code_snip = f'____("{msg}")'
            prompt = f'Fill in the built-in Python function (`____`) to display `{msg}` on the screen:'
            return DynamicQuestionDoc(
                id=f"dq_{uuid.uuid4().hex[:10]}",
                question_type="fill_blank",
                difficulty=difficulty,
                topic=topic,
                module_id=module_id,
                lesson_id=lesson_id,
                title="Complete the Python Statement",
                concept_intro=chapter.description,
                prompt=prompt,
                code_snippet=code_snip,
                accepted_answers=["print"],
                expected_output="print",
                hint="It is Python's built-in lowercase function for displaying output.",
                explanation="`print()` displays strings and values in the console.",
                points=points,
                xp_reward=xp_reward,
                question_hash=compute_question_hash("fill_blank", prompt, code_snip),
                source="curriculum_pdf",
            )

        # output_prediction or mcq grounded strictly in Module 01's print() / print(a + b)
        use_math = random.random() < 0.5
        if use_math:
            snippet = f"print({a_num} + {b_num})"
            actual_out = str(a_num + b_num)
            distractors = [f"{a_num}{b_num}", f"{a_num} + {b_num}", "Error"]
            hint = "Without quotes around numbers, Python adds them before printing."
        else:
            snippet = f'print("{msg}")'
            actual_out = msg
            distractors = [f'"{msg}"', "print", "SyntaxError"]
            hint = "`print()` displays the text inside quotes without printing the quotes themselves."

        if qtype == "output_prediction":
            prompt = "Predict the exact output produced by this Python statement:"
            return DynamicQuestionDoc(
                id=f"dq_{uuid.uuid4().hex[:10]}",
                question_type="output_prediction",
                difficulty=difficulty,
                topic=topic,
                module_id=module_id,
                lesson_id=lesson_id,
                title="Predict Python Output",
                concept_intro=chapter.description,
                prompt=prompt,
                code_snippet=snippet,
                expected_output=actual_out,
                accepted_answers=[actual_out],
                hint=hint,
                explanation=f"Executing `{snippet}` prints `{actual_out}`.",
                points=points,
                xp_reward=xp_reward,
                question_hash=compute_question_hash("output_prediction", prompt, snippet),
                source="curriculum_pdf",
            )

        choices, c_idx = _build_shuffled_mcq(actual_out, distractors)
        prompt = "What is the output of this Python statement?"
        return DynamicQuestionDoc(
            id=f"dq_{uuid.uuid4().hex[:10]}",
            question_type="mcq",
            difficulty=difficulty,
            topic=topic,
            module_id=module_id,
            lesson_id=lesson_id,
            title="Output Check",
            concept_intro=chapter.description,
            prompt=prompt,
            code_snippet=snippet,
            choices=choices,
            correct_choice_index=c_idx,
            expected_output=actual_out,
            hint=hint,
            explanation=f"Python prints `{actual_out}`.",
            points=points,
            xp_reward=xp_reward,
            question_hash=compute_question_hash("mcq", prompt, snippet),
            source="curriculum_pdf",
        )

    # --- 1. CODE QUESTION ---
    if qtype == "code":
        if chosen_tag == "oop":
            init_hp = random.randint(40, 90)
            boost = random.randint(10, 35)
            target = init_hp + boost
            prompt = (
                f"Define a class `Hero` with `__init__(self, hp)` and a method `heal(self, amt)` "
                f"that adds `amt` to `self.hp`. Create `h = Hero({init_hp})`, call `h.heal({boost})`, and print `h.hp` (`{target}`)."
            )
            starter = (
                "class Hero:\n"
                "    def __init__(self, hp):\n"
                "        self.hp = hp\n"
                "    # Add heal(self, amt) method\n\n"
                f"h = Hero({init_hp})\n"
                f"# Call h.heal({boost}) and print h.hp\n"
            )
            return DynamicQuestionDoc(
                id=f"dq_{uuid.uuid4().hex[:10]}",
                question_type="code",
                difficulty=difficulty,
                topic=topic,
                module_id=module_id,
                lesson_id=lesson_id,
                title=f"Class Forge: {hero}",
                concept_intro=chapter.description,
                prompt=prompt,
                starter_code=starter,
                expected_output=str(target),
                expected_keywords=["class ", "def ", "print("],
                hint="Inside `heal(self, amt)`, update `self.hp += amt`.",
                explanation=f"`Hero({init_hp})` healed by `{boost}` results in `{target}`.",
                points=points,
                xp_reward=xp_reward,
                question_hash=compute_question_hash("code", prompt, starter_code=starter),
                source="curriculum_engine",
            )

        if chosen_tag == "functions":
            mult = random.randint(2, 5)
            arg = random.randint(4, 15)
            add_bonus = random.randint(3, 12) if difficulty != "easy" else 0
            target = arg * mult + add_bonus
            if add_bonus:
                prompt = (
                    f"Write a function `calc(n)` that returns `n * {mult} + {add_bonus}`, "
                    f"then call `print(calc({arg}))` to output `{target}`."
                )
            else:
                prompt = (
                    f"Write a function `scale(n)` that returns `n * {mult}`, "
                    f"then print `scale({arg})` (`{target}`)."
                )
            fn_name = "calc" if add_bonus else "scale"
            starter = f"def {fn_name}(n):\n    # Return the computed value\n    pass\n\nprint({fn_name}({arg}))\n"
            return DynamicQuestionDoc(
                id=f"dq_{uuid.uuid4().hex[:10]}",
                question_type="code",
                difficulty=difficulty,
                topic=topic,
                module_id=module_id,
                lesson_id=lesson_id,
                title=f"Function Spell: {fn_name}",
                concept_intro=chapter.description,
                prompt=prompt,
                starter_code=starter,
                expected_output=str(target),
                expected_keywords=["def ", "return", "print("],
                hint="Replace `pass` with a `return` statement computing the requested formula.",
                explanation=f"`{fn_name}({arg})` returns `{target}`.",
                points=points,
                xp_reward=xp_reward,
                question_hash=compute_question_hash("code", prompt, starter_code=starter),
                source="curriculum_engine",
            )

        if chosen_tag == "strings":
            word = random.choice(["python", "pyrex", "coding", "hello", "academy"])
            target = word.upper()
            prompt = f'Given `text = "{word}"`, print `text.upper()` so it outputs `{target}`.'
            starter = f'text = "{word}"\n# Print text converted to uppercase\n'
            return DynamicQuestionDoc(
                id=f"dq_{uuid.uuid4().hex[:10]}",
                question_type="code",
                difficulty=difficulty,
                topic=topic,
                module_id=module_id,
                lesson_id=lesson_id,
                title=f"String Practice: {topic[:22]}",
                concept_intro=chapter.description,
                prompt=prompt,
                starter_code=starter,
                expected_output=target,
                expected_keywords=["upper(", "print("],
                hint=_derive_pdf_hint(chapter, prompt=prompt, answer_text=target, code_snippet=starter),
                explanation=f"`text.upper()` returns `{target}` (from {chapter.title}).",
                points=points,
                xp_reward=xp_reward,
                question_hash=compute_question_hash("code", prompt, starter_code=starter),
                source="curriculum_pdf",
            )

        if chosen_tag == "sets":
            nums = [random.randint(1, 5) for _ in range(5)]
            extra = random.randint(6, 9)
            target = len(set(nums) | {extra})
            prompt = (
                f"Start with `items = set({nums})`, add `{extra}` using `.add({extra})`, "
                f"and print `len(items)` (`{target}`)."
            )
            starter = f"items = set({nums})\n# Add {extra} to the set and print len(items)\n"
            return DynamicQuestionDoc(
                id=f"dq_{uuid.uuid4().hex[:10]}",
                question_type="code",
                difficulty=difficulty,
                topic=topic,
                module_id=module_id,
                lesson_id=lesson_id,
                title=f"Set Practice: {topic[:22]}",
                concept_intro=chapter.description,
                prompt=prompt,
                starter_code=starter,
                expected_output=str(target),
                expected_keywords=["add(", "print("],
                hint=_derive_pdf_hint(chapter, prompt=prompt, answer_text=str(target), code_snippet=starter),
                explanation=f"A Python set stores unique elements, giving length `{target}` (from {chapter.title}).",
                points=points,
                xp_reward=xp_reward,
                question_hash=compute_question_hash("code", prompt, starter_code=starter),
                source="curriculum_pdf",
            )

        if chosen_tag == "tuples":
            t_vals = (random.randint(5, 25), random.randint(5, 25), random.randint(5, 25))
            target = t_vals[0] + t_vals[-1]
            prompt = (
                f"Given the tuple `coords = {t_vals}`, unpack or index it to print the sum of the first and last elements (`{target}`)."
            )
            starter = f"coords = {t_vals}\n# Print coords[0] + coords[-1]\n"
            return DynamicQuestionDoc(
                id=f"dq_{uuid.uuid4().hex[:10]}",
                question_type="code",
                difficulty=difficulty,
                topic=topic,
                module_id=module_id,
                lesson_id=lesson_id,
                title=f"Tuple Practice: {topic[:22]}",
                concept_intro=chapter.description,
                prompt=prompt,
                starter_code=starter,
                expected_output=str(target),
                expected_keywords=["coords", "print("],
                hint=_derive_pdf_hint(chapter, prompt=prompt, answer_text=str(target), code_snippet=starter),
                explanation=f"Tuple indexing gives `{t_vals[0]} + {t_vals[-1]} = {target}` (from {chapter.title}).",
                points=points,
                xp_reward=xp_reward,
                question_hash=compute_question_hash("code", prompt, starter_code=starter),
                source="curriculum_pdf",
            )

        if chosen_tag == "dictionaries":
            k1, k2 = random.sample(["hp", "mp", "atk", "score", "level"], 2)
            v1, v2 = random.randint(15, 60), random.randint(10, 45)
            target = v1 + v2
            prompt = (
                f'Given `stats = {{"{k1}": {v1}, "{k2}": {v2}}}`, '
                f'print the sum of `stats["{k1}"]` and `stats["{k2}"]` (`{target}`).'
            )
            starter = f'stats = {{"{k1}": {v1}, "{k2}": {v2}}}\n# Print the total of both dictionary values\n'
            return DynamicQuestionDoc(
                id=f"dq_{uuid.uuid4().hex[:10]}",
                question_type="code",
                difficulty=difficulty,
                topic=topic,
                module_id=module_id,
                lesson_id=lesson_id,
                title=f"Dictionary Practice: {topic[:20]}",
                concept_intro=chapter.description,
                prompt=prompt,
                starter_code=starter,
                expected_output=str(target),
                expected_keywords=["stats", "print("],
                hint=_derive_pdf_hint(chapter, prompt=prompt, answer_text=str(target), code_snippet=starter),
                explanation=f"Accessing dictionary values by key gives `{target}` (from {chapter.title}).",
                points=points,
                xp_reward=xp_reward,
                question_hash=compute_question_hash("code", prompt, starter_code=starter),
                source="curriculum_pdf",
            )

        if chosen_tag == "lists":
            nums = [random.randint(2, 12) for _ in range(4)]
            extra = random.randint(3, 15)
            target = sum(nums) + extra
            prompt = (
                f"Start with `loot = {nums}`, append `{extra}` to `loot`, "
                f"and print `sum(loot)` (`{target}`)."
            )
            starter = f"loot = {nums}\n# Append {extra} and print sum(loot)\n"
            return DynamicQuestionDoc(
                id=f"dq_{uuid.uuid4().hex[:10]}",
                question_type="code",
                difficulty=difficulty,
                topic=topic,
                module_id=module_id,
                lesson_id=lesson_id,
                title=f"List Practice: {topic[:22]}",
                concept_intro=chapter.description,
                prompt=prompt,
                starter_code=starter,
                expected_output=str(target),
                expected_keywords=["append(", "print("],
                hint=_derive_pdf_hint(chapter, prompt=prompt, answer_text=str(target), code_snippet=starter),
                explanation=f"After `.append({extra})`, `sum(loot)` is `{target}` (from {chapter.title}).",
                points=points,
                xp_reward=xp_reward,
                question_hash=compute_question_hash("code", prompt, starter_code=starter),
                source="curriculum_pdf",
            )

        if chosen_tag == "loops":
            start = random.randint(1, 3)
            stop = start + random.randint(3, 5)
            expected_lines = "\n".join(str(i) for i in range(start, stop))
            if difficulty == "hard":
                total = sum(range(start, stop))
                prompt = (
                    f"Use a `for` loop with `range({start}, {stop})` to compute the sum of those numbers and print `{total}`."
                )
                starter = f"total = 0\nfor n in range({start}, {stop}):\n    # Add n to total\nprint(total)\n"
                exp_out = str(total)
            else:
                prompt = (
                    f"Use a `for` loop with `range({start}, {stop})` to print each number on its own line."
                )
                starter = f"for i in range({start}, {stop}):\n    # Print i\n"
                exp_out = expected_lines
            return DynamicQuestionDoc(
                id=f"dq_{uuid.uuid4().hex[:10]}",
                question_type="code",
                difficulty=difficulty,
                topic=topic,
                module_id=module_id,
                lesson_id=lesson_id,
                title="Loop Trail Challenge",
                concept_intro=chapter.description,
                prompt=prompt,
                starter_code=starter,
                expected_output=exp_out,
                expected_keywords=["for ", "range("],
                hint="Remember `range(start, stop)` stops one before `stop`.",
                explanation=f"Iterating over `range({start}, {stop})` produces `{exp_out}`.",
                points=points,
                xp_reward=xp_reward,
                question_hash=compute_question_hash("code", prompt, starter_code=starter),
                source="curriculum_engine",
            )

        # Fundamentals code task
        base = random.randint(20, 80)
        delta = random.randint(5, 35)
        target = base + delta
        if chosen_tag == "conditionals":
            prompt = (
                f'Given `{var} = {target}`, write an `if` statement that prints `Ready!` when `{var} >= {base}`.'
            )
            starter = f"{var} = {target}\nif {var} >= {base}:\n    # Print Ready!\n"
            exp_out = "Ready!"
            kw = ["if ", "print("]
        else:
            prompt = (
                f"Create `{var} = {base}`, add `{delta}` to `{var}`, and print the updated value (`{target}`)."
            )
            starter = f"{var} = {base}\n# Add {delta} to {var} and print it\n"
            exp_out = str(target)
            kw = [var, "print("]
        return DynamicQuestionDoc(
            id=f"dq_{uuid.uuid4().hex[:10]}",
            question_type="code",
            difficulty=difficulty,
            topic=topic,
            module_id=module_id,
            lesson_id=lesson_id,
            title=f"Python Spell: {var.upper()}",
            concept_intro=chapter.description,
            prompt=prompt,
            starter_code=starter,
            expected_output=exp_out,
            expected_keywords=kw,
            hint="Assign or branch properly, then call `print(...)` with the exact result.",
            explanation=f"Expected output is `{exp_out}`.",
            points=points,
            xp_reward=xp_reward,
            question_hash=compute_question_hash("code", prompt, starter_code=starter),
            source="curriculum_engine",
        )

    # --- 2. DEBUGGING QUESTION ---
    if qtype == "debugging":
        if chosen_tag == "loops":
            n_max = random.randint(4, 7)
            expected = sum(range(1, n_max + 1))
            buggy = (
                f"total = 0\n"
                f"for i in range(1, {n_max}):  # Bug: misses {n_max}!\n"
                f"    total += i\n"
                f"print(total)\n"
            )
            prompt = f"Debug this loop so it sums all integers from 1 through {n_max} inclusive (expected output: `{expected}`)."
            hint = f"`range(1, {n_max})` stops at {n_max - 1}. Change the stop argument!"
        elif chosen_tag == "functions":
            a = random.randint(3, 9)
            b = random.randint(4, 9)
            expected = a * b
            buggy = (
                f"def multiply(x, y):\n"
                f"    result = x + y  # Bug: wrong operator!\n"
                f"    return result\n\n"
                f"print(multiply({a}, {b}))\n"
            )
            prompt = f"Fix the bug in `multiply(x, y)` so `multiply({a}, {b})` prints `{expected}`."
            hint = "Look closely at the arithmetic operator inside `multiply`."
        elif chosen_tag == "strings":
            word = random.choice(["python", "hello", "pyrex"])
            expected = word.upper()
            buggy = (
                f'text = "{word}"\n'
                f"# Bug: calls .lower() instead of .upper()\n"
                f"print(text.lower())\n"
            )
            prompt = f"Fix the string method bug so this snippet prints `{expected}`."
            hint = _derive_pdf_hint(chapter, prompt=prompt, answer_text="upper", code_snippet=buggy)
        elif chosen_tag == "sets":
            base_s = random.randint(1, 5)
            a_set = {base_s, base_s + 1, base_s + 2}
            b_set = {base_s + 2, base_s + 3, base_s + 4}
            expected = len(a_set | b_set)
            buggy = (
                f"a = {sorted(a_set)}\n"
                f"b = {sorted(b_set)}\n"
                f"# Bug: converts to set and intersects instead of union\n"
                f"print(len(set(a) & set(b)))\n"
            )
            prompt = f"Fix the set operator so this snippet prints the size of the UNION of both sets (`{expected}`)."
            hint = _derive_pdf_hint(chapter, prompt=prompt, answer_text="|", code_snippet=buggy)
        elif chosen_tag == "tuples":
            first_v, mid_v, last_v = random.sample(range(10, 45), 3)
            vals = (first_v, mid_v, last_v)
            expected = vals[-1]
            buggy = (
                f"coords = {vals}\n"
                f"# Bug: prints the first element instead of the last element\n"
                f"print(coords[0])\n"
            )
            prompt = f"Fix the tuple indexing bug so this snippet prints the LAST element of `coords` (`{expected}`)."
            hint = _derive_pdf_hint(chapter, prompt=prompt, answer_text="-1", code_snippet=buggy)
        elif chosen_tag == "dictionaries":
            v1 = random.randint(20, 60)
            v2 = random.randint(5, 19)
            expected = v1
            buggy = (
                f'scores = {{"alice": {v1}, "bob": {v2}}}\n'
                f"# Bug: looks up the wrong key\n"
                f'print(scores["bob"])\n'
            )
            prompt = f'Fix the dictionary lookup so this snippet prints Alice\'s score (`{expected}`).'
            hint = _derive_pdf_hint(chapter, prompt=prompt, answer_text="alice", code_snippet=buggy)
        elif chosen_tag == "lists":
            vals = random.sample(range(10, 45), 3)
            expected = vals[-1]
            buggy = (
                f"items = {vals}\n"
                f"# Bug: prints the first item instead of the last item\n"
                f"print(items[0])\n"
            )
            prompt = f"Fix the indexing bug so this snippet prints the LAST element of `items` (`{expected}`)."
            hint = _derive_pdf_hint(chapter, prompt=prompt, answer_text="-1", code_snippet=buggy)
        else:
            a = random.randint(15, 50)
            b = random.randint(5, 25)
            expected = a + b
            buggy = (
                f"{var} = {a}\n"
                f"bonus = {b}\n"
                f"# Bug: subtracts bonus instead of adding it\n"
                f"print({var} - bonus)\n"
            )
            prompt = f"Fix the operator bug so this script adds `bonus` to `{var}` and prints `{expected}`."
            hint = "Replace `-` with `+` inside `print(...)`."

        return DynamicQuestionDoc(
            id=f"dq_{uuid.uuid4().hex[:10]}",
            question_type="debugging",
            difficulty=difficulty,
            topic=topic,
            module_id=module_id,
            lesson_id=lesson_id,
            title=f"Bug Hunt: {topic[:24]}",
            concept_intro=chapter.description,
            prompt=prompt,
            starter_code=buggy,
            expected_output=str(expected),
            expected_keywords=["print("],
            hint=hint,
            explanation=f"Once fixed, the code prints `{expected}`.",
            points=points,
            xp_reward=xp_reward,
            question_hash=compute_question_hash("debugging", prompt, starter_code=buggy),
            source="curriculum_engine",
        )

    # --- 3. FILL-IN-THE-BLANK QUESTION ---
    if qtype == "fill_blank":
        if chosen_tag == "loops":
            step = random.choice([2, 3])
            n_end = random.randint(5, 9)
            if difficulty == "easy":
                code_snip = f"for i in ____(1, {n_end}):\n    print(i)"
                ans = ["range"]
                prompt = "Fill in the built-in Python function (`____`) used to generate integer sequences in a `for` loop:"
                hint = "This built-in function creates a sequence from start up to (not including) stop."
            else:
                code_snip = f"for n in range(1, {n_end}):\n    if n % {step} == 0:\n        ____\n    print(n)"
                ans = ["continue"]
                prompt = "Fill in the Python keyword (`____`) that skips the rest of the current iteration and continues the loop:"
                hint = "Unlike `break`, this keyword jumps straight to the next iteration."
        elif chosen_tag == "strings":
            sample_w = random.choice(["python", "pyrex", "coding", "guild"])
            if random.choice([True, False]):
                code_snip = f'word = "{sample_w}"\nprint(word.____())  # outputs {sample_w.upper()}'
                ans = ["upper"]
                prompt = "Fill in the string method (`____`) that converts all characters to uppercase:"
            else:
                code_snip = f'word = "{sample_w.upper()}"\nprint(word.____())  # outputs {sample_w}'
                ans = ["lower"]
                prompt = "Fill in the string method (`____`) that converts all characters to lowercase:"
            hint = _derive_pdf_hint(chapter, prompt=prompt, answer_text=ans[0], code_snippet=code_snip)
        elif chosen_tag == "sets":
            val = random.randint(10, 50)
            code_snip = f"nums = {{1, 2, 3}}\nnums.____({val})\nprint({val} in nums)"
            ans = ["add"]
            prompt = f"Fill in the set method (`____`) to insert `{val}` into the set `nums`:"
            hint = _derive_pdf_hint(chapter, prompt=prompt, answer_text="add", code_snippet=code_snip)
        elif chosen_tag == "tuples":
            tv = random.randint(10, 30)
            code_snip = f"point = ({tv}, {tv + 10}, {tv})\nprint(point.____({tv}))  # outputs 2"
            ans = ["count"]
            prompt = f"Fill in the tuple method (`____`) that returns how many times `{tv}` appears in `point`:"
            hint = _derive_pdf_hint(chapter, prompt=prompt, answer_text="count", code_snippet=code_snip)
        elif chosen_tag == "dictionaries":
            code_snip = f'bag = {{"{item}": {random.randint(2, 9)}}}\nprint(bag.____("gold", 0))'
            ans = ["get"]
            prompt = "Fill in the dictionary method (`____`) that safely returns a default value `0` when a key is missing:"
            hint = _derive_pdf_hint(chapter, prompt=prompt, answer_text="get", code_snippet=code_snip)
        elif chosen_tag == "lists":
            val = random.randint(10, 99)
            code_snip = f"scores = [10, 20]\nscores.____({val})\nprint(scores)"
            ans = ["append"]
            prompt = f"Fill in the list method (`____`) to add `{val}` to the end of `scores`:"
            hint = _derive_pdf_hint(chapter, prompt=prompt, answer_text="append", code_snippet=code_snip)
        elif chosen_tag == "functions":
            fn_name = random.choice(["greet", "welcome", "hail", "format_hero"])
            code_snip = f"____ {fn_name}(name):\n    return f'Hi {{name}}'"
            ans = ["def"]
            prompt = "Fill in the Python keyword (`____`) used to define a new function:"
            hint = "Every standard Python function definition starts with this 3-letter keyword."
        elif chosen_tag == "oop":
            code_snip = "class Wizard:\n    def ____(self, name):\n        self.name = name"
            ans = ["__init__"]
            prompt = "Fill in the special constructor method name (`____`) called when creating a new class instance:"
            hint = "It starts and ends with double underscores."
        else:
            a = random.randint(15, 35)
            b = random.randint(3, 6)
            code_snip = f"print({a} ____ {b})  # outputs {a // b}"
            ans = ["//"]
            prompt = f"Fill in the floor-division operator (`____`) so `{a} ____ {b}` evaluates to the integer `{a // b}`:"
            hint = "Floor division uses two forward slashes."

        return DynamicQuestionDoc(
            id=f"dq_{uuid.uuid4().hex[:10]}",
            question_type="fill_blank",
            difficulty=difficulty,
            topic=topic,
            module_id=module_id,
            lesson_id=lesson_id,
            title=f"Fill the Blank: {topic[:22]}",
            concept_intro=chapter.description,
            prompt=prompt,
            code_snippet=code_snip,
            accepted_answers=ans,
            expected_output=ans[0],
            hint=hint,
            explanation=f"The correct token to fill in is `{ans[0]}`.",
            points=points,
            xp_reward=xp_reward,
            question_hash=compute_question_hash("fill_blank", prompt, code_snip),
            source="curriculum_engine",
        )

    # --- 4. OUTPUT PREDICTION & 5. MCQ (Sandbox-Verified Dynamic Snippets) ---
    if chosen_tag == "operators":
        a = random.randint(11, 39)
        b = random.randint(3, 8)
        op = random.choice(["//", "%"]) if difficulty != "hard" else "**"
        if op == "**":
            a = random.randint(2, 5)
            b = random.randint(2, 4)
        snippet = f"print({a} {op} {b})"
        hint = "Evaluate the Python arithmetic operator carefully (`//` floors, `%` gives remainder, `**` raises to a power)."
    elif chosen_tag == "conditionals":
        val = random.randint(5, 25)
        thresh = val + random.choice([-4, 0, 4])
        snippet = (
            f"{var} = {val}\n"
            f"if {var} > {thresh}:\n"
            f'    print("HIGH")\n'
            f"elif {var} == {thresh}:\n"
            f'    print("EQUAL")\n'
            f"else:\n"
            f'    print("LOW")'
        )
        hint = f"Compare `{val}` against `{thresh}` in order: `if`, then `elif`, then `else`."
    elif chosen_tag == "loops":
        s = random.randint(1, 3)
        e = s + random.randint(3, 5)
        skip = random.randint(s + 1, e - 1)
        if difficulty == "easy":
            snippet = f"total = 0\nfor i in range({s}, {e}):\n    total += i\nprint(total)"
        else:
            snippet = (
                f"total = 0\n"
                f"for i in range({s}, {e}):\n"
                f"    if i == {skip}:\n"
                f"        continue\n"
                f"    total += i\n"
                f"print(total)"
            )
        hint = f"`range({s}, {e})` produces integers from {s} up to {e - 1}."
    elif chosen_tag == "lists":
        nums = [random.randint(1, 9) for _ in range(5)]
        if difficulty == "hard" and "comprehension" in chapter.raw_text.lower():
            k = random.randint(2, 4)
            snippet = f"nums = {nums[:4]}\nprint([x * {k} for x in nums if x > {min(nums[:4])}])"
        else:
            start_i = random.randint(1, 2)
            end_i = start_i + 2
            snippet = f"data = {nums}\nprint(data[{start_i}:{end_i}])"
        hint = _derive_pdf_hint(chapter, prompt="list indexing slicing", code_snippet=snippet)
    elif chosen_tag == "strings":
        word = random.choice(["Python", "Pyrex", "Coding", "Strings"])
        end_i = random.randint(2, 4)
        snippet = f'text = "{word}"\nprint(text[:{end_i}].upper())'
        hint = _derive_pdf_hint(chapter, prompt="string slicing upper", code_snippet=snippet)
    elif chosen_tag == "sets":
        vals = [random.randint(1, 4) for _ in range(6)]
        snippet = f"bag = {vals}\nprint(len(set(bag)))"
        hint = _derive_pdf_hint(chapter, prompt="set unique elements duplicates", code_snippet=snippet)
    elif chosen_tag == "tuples":
        t_vals = (random.randint(2, 9), random.randint(2, 9), random.randint(2, 9))
        snippet = f"t = {t_vals}\na, b, c = t\nprint(a + c)"
        hint = _derive_pdf_hint(chapter, prompt="tuple unpacking indexing", code_snippet=snippet)
    elif chosen_tag == "dictionaries":
        v1, v2 = random.randint(10, 40), random.randint(5, 20)
        snippet = f'hero = {{"hp": {v1}}}\nprint(hero.get("mp", {v2}) + hero["hp"])'
        hint = _derive_pdf_hint(chapter, prompt="dictionary key lookup get", code_snippet=snippet)
    elif chosen_tag == "functions":
        base = random.randint(5, 18)
        bonus = random.randint(2, 9)
        if difficulty == "hard" and "recursion" in chapter.raw_text.lower():
            n = random.randint(3, 5)
            snippet = (
                "def tri(n):\n"
                "    return 1 if n <= 1 else n + tri(n - 1)\n"
                f"print(tri({n}))"
            )
        else:
            snippet = f"def boost(x, bonus={bonus}):\n    return x + bonus\nprint(boost({base}))"
        hint = _derive_pdf_hint(chapter, prompt="function default parameter return", code_snippet=snippet)
    elif chosen_tag == "oop":
        hp = random.randint(30, 80)
        dmg = random.randint(5, 20)
        snippet = (
            "class Unit:\n"
            "    def __init__(self, hp):\n"
            "        self.hp = hp\n"
            "    def hit(self, dmg):\n"
            "        self.hp -= dmg\n"
            f"u = Unit({hp})\n"
            f"u.hit({dmg})\n"
            "print(u.hp)"
        )
        hint = "`__init__` sets `self.hp`, and `hit` subtracts `dmg` from it."
    else:
        a = random.randint(10, 40)
        b = random.randint(3, 15)
        snippet = f"{var} = {a}\n{var} += {b}\nprint({var})"
        hint = f"Start with `{a}` and add `{b}`."

    run_res = execute_python_safely(snippet)
    if not run_res.success or not run_res.stdout.strip():
        # Never corrupt an answer key to "0"; fall back to a verified snippet
        a_fb = random.randint(10, 40)
        b_fb = random.randint(3, 15)
        snippet = f"{var} = {a_fb}\n{var} += {b_fb}\nprint({var})"
        hint = f"Start with `{a_fb}` and add `{b_fb}`."
        run_res = execute_python_safely(snippet)
    actual_out = run_res.stdout.strip()

    if qtype == "output_prediction":
        prompt = "What exact output does this Python code print?"
        return DynamicQuestionDoc(
            id=f"dq_{uuid.uuid4().hex[:10]}",
            question_type="output_prediction",
            difficulty=difficulty,
            topic=topic,
            module_id=module_id,
            lesson_id=lesson_id,
            title=f"Trace Output: {topic[:24]}",
            concept_intro=chapter.description,
            prompt=prompt,
            code_snippet=snippet,
            expected_output=actual_out,
            accepted_answers=[actual_out],
            hint=hint,
            explanation=f"Running this code prints `{actual_out}`.",
            points=points,
            xp_reward=xp_reward,
            question_hash=compute_question_hash("output_prediction", prompt, snippet),
            source="curriculum_engine",
        )

    # MCQ with choices
    if re.fullmatch(r"-?\d+", actual_out):
        distractors = _make_numeric_distractors(int(actual_out), 3)
    elif actual_out in ("HIGH", "EQUAL", "LOW"):
        distractors = [x for x in ("HIGH", "EQUAL", "LOW", "ERROR") if x != actual_out]
    elif actual_out.startswith("[") and actual_out.endswith("]"):
        distractors = ["[]", "[0]", "None", "Error", "()"]
    else:
        alt_case = actual_out.lower() if actual_out != actual_out.lower() else actual_out.upper()
        alt_rev = actual_out[::-1] if len(actual_out) > 1 else f"{actual_out}!"
        distractors = [alt_case, alt_rev, "None", "Error", "[]"]
    choices, correct_idx = _build_shuffled_mcq(actual_out, distractors)
    prompt = f"What is the output of this Python snippet ({topic})?"

    return DynamicQuestionDoc(
        id=f"dq_{uuid.uuid4().hex[:10]}",
        question_type="mcq",
        difficulty=difficulty,
        topic=topic,
        module_id=module_id,
        lesson_id=lesson_id,
        title=f"Quiz Trial: {topic[:24]}",
        concept_intro=chapter.description,
        prompt=prompt,
        code_snippet=snippet,
        choices=choices,
        correct_choice_index=correct_idx,
        expected_output=actual_out,
        hint=hint,
        explanation=f"The snippet evaluates and prints `{actual_out}`.",
        points=points,
        xp_reward=xp_reward,
        question_hash=compute_question_hash("mcq", prompt, snippet),
        source="curriculum_engine",
    )


# ---------------------------------------------------------------------------
# Public Entrypoint: Generate Dynamic Questions from Active Curriculum
# ---------------------------------------------------------------------------


def generate_dynamic_questions(
    db: Database[dict[str, Any]],
    *,
    chapter_orders: list[int] | None = None,
    count: int = 5,
    difficulty: str = "auto",
    preferred_types: list[str] | None = None,
    allow_code_execution: bool = True,
    user: UserDoc | None = None,
    scope: str = "general",
    topic_focus: str = "",
    lesson_id: int | None = None,
    xp_reward: int = 25,
    points: int = 20,
) -> tuple[list[DynamicQuestionDoc], str, CurriculumDocumentDoc]:
    """Generate `count` fresh, non-repeating questions grounded strictly in the active curriculum.

    Returns `(questions, generation_source, curriculum_doc)`.
    """
    curr_doc = get_active_curriculum_document(db)
    modules_by_order = {
        int(m["order_index"]): int(m["id"]) for m in db["modules"].find({}, {"id": 1, "order_index": 1})
    }

    if chapter_orders:
        target_chapters = [ch for ch in curr_doc.chapters if ch.order_index in chapter_orders]
    else:
        target_chapters = list(curr_doc.chapters)
    if not target_chapters:
        target_chapters = list(curr_doc.chapters[:1])

    first_order = target_chapters[0].order_index if target_chapters else 1
    difficulty_plan = resolve_difficulty_plan(
        count=count,
        requested_difficulty=difficulty,
        chapter_order=first_order,
        user=user,
    )
    type_plan = resolve_type_plan(
        count=count,
        preferred_types=preferred_types,
        allow_code_execution=allow_code_execution,
    )

    seen_hashes, recent_summaries = get_recent_history(
        db, user.id if user else None, scope=scope
    )

    # 1. Try Gemini API first when configured
    questions = _generate_with_gemini(
        chapters=target_chapters,
        module_id_map=modules_by_order,
        count=count,
        difficulty_plan=difficulty_plan,
        type_plan=type_plan,
        seen_hashes=seen_hashes,
        recent_summaries=recent_summaries,
        topic_focus=topic_focus,
        lesson_id=lesson_id,
        xp_reward=xp_reward,
        points=points,
    )
    gen_source = "gemini" if len(questions) == count else "curriculum_engine"

    # 2. Fill remaining slots via curriculum-grounded PDF + parametric synthesis
    used_hashes = set(seen_hashes) | {q.question_hash for q in questions}
    idx = len(questions)
    attempts = 0
    max_attempts = count * 12

    while len(questions) < count and attempts < max_attempts:
        attempts += 1
        ch = target_chapters[idx % len(target_chapters)]
        mod_id = modules_by_order.get(ch.order_index, ch.order_index)
        qtype = type_plan[idx % len(type_plan)]
        diff = difficulty_plan[idx % len(difficulty_plan)]

        candidate: DynamicQuestionDoc | None = None

        # 1. STRICT PDF-NATIVE FIRST: Extracted MCQs (Q1..Q10 + B1..B10 with PDF hints!)
        pdf_mcqs = [q for q in ch.extracted_questions if q.get("kind") != "key_term" and q.get("choices")]
        pdf_key_terms = (
            ch.key_term_definitions
            or [q for q in ch.extracted_questions if q.get("kind") == "key_term" and q.get("term")]
        )

        if qtype == "mcq" and pdf_mcqs:
            shuffled_mcqs = list(pdf_mcqs)
            random.shuffle(shuffled_mcqs)
            for raw_eq in shuffled_mcqs:
                qhash = compute_question_hash("mcq", raw_eq["prompt"])
                if qhash in used_hashes:
                    continue
                orig_choices = list(raw_eq["choices"])
                correct_val = orig_choices[int(raw_eq["correct_choice_index"])]
                shuffled_choices = list(orig_choices)
                random.shuffle(shuffled_choices)
                pdf_hint = _derive_pdf_hint(
                    ch,
                    prompt=raw_eq["prompt"],
                    answer_text=correct_val,
                    explicit_hint=str(raw_eq.get("hint") or ""),
                )
                candidate = DynamicQuestionDoc(
                    id=f"dq_{uuid.uuid4().hex[:10]}",
                    question_type="mcq",
                    difficulty=diff,
                    topic=ch.topics[0] if ch.topics else ch.title,
                    module_id=mod_id,
                    lesson_id=lesson_id,
                    title=f"Knowledge Check: {ch.title[:24]}",
                    concept_intro=ch.description,
                    prompt=raw_eq["prompt"],
                    choices=shuffled_choices,
                    correct_choice_index=shuffled_choices.index(correct_val),
                    hint=pdf_hint,
                    explanation=f"Correct answer: `{correct_val}` (from {ch.title}).",
                    points=points,
                    xp_reward=xp_reward,
                    question_hash=qhash,
                    source="curriculum_pdf",
                )
                break

        # 2. PDF Code Examples (for output_prediction, debugging, fill_blank, code, or fallback mcq)
        if candidate is None and ch.code_examples and qtype in ("output_prediction", "fill_blank", "debugging", "code", "mcq"):
            candidate = _synthesize_from_pdf_code_example(
                ch, qtype, diff, mod_id, lesson_id, xp_reward, points, used_hashes=used_hashes
            )

        # 3. PDF Key Terms (for mcq & fill_blank)
        if candidate is None and pdf_key_terms and qtype in ("mcq", "fill_blank"):
            shuffled_kts = list(pdf_key_terms)
            random.shuffle(shuffled_kts)
            for kt in shuffled_kts:
                term = str(kt["term"]).strip()
                definition = str(kt["definition"]).strip()
                if qtype == "mcq" and len(pdf_key_terms) >= 4:
                    distractors = [str(x["term"]).strip() for x in pdf_key_terms if str(x["term"]).strip().lower() != term.lower()]
                    choices, c_idx = _build_shuffled_mcq(term, distractors)
                    prompt = f"Which key term from {ch.title} is defined as: \"{definition}\"?"
                    qhash = compute_question_hash("mcq", prompt)
                    if qhash not in used_hashes:
                        candidate = DynamicQuestionDoc(
                            id=f"dq_{uuid.uuid4().hex[:10]}",
                            question_type="mcq",
                            difficulty=diff,
                            topic="Key Terms",
                            module_id=mod_id,
                            lesson_id=lesson_id,
                            title=f"Key Term Check: {ch.title[:22]}",
                            concept_intro=ch.description,
                            prompt=prompt,
                            choices=choices,
                            correct_choice_index=c_idx,
                            hint=_derive_pdf_hint(ch, prompt=prompt, answer_text=term),
                            explanation=f"`{term}`: {definition}",
                            points=points,
                            xp_reward=xp_reward,
                            question_hash=qhash,
                            source="curriculum_pdf",
                        )
                        break
                elif qtype == "fill_blank":
                    prompt = f"Fill in the key term (`____`) from {ch.title} that matches this definition:\n\"{definition}\""
                    qhash = compute_question_hash("fill_blank", prompt)
                    if qhash not in used_hashes:
                        candidate = DynamicQuestionDoc(
                            id=f"dq_{uuid.uuid4().hex[:10]}",
                            question_type="fill_blank",
                            difficulty=diff,
                            topic="Key Terms",
                            module_id=mod_id,
                            lesson_id=lesson_id,
                            title=f"Key Term Blank: {ch.title[:22]}",
                            concept_intro=ch.description,
                            prompt=prompt,
                            accepted_answers=[term, term.lower()],
                            expected_output=term,
                            hint=_derive_pdf_hint(ch, prompt=prompt, answer_text=term),
                            explanation=f"`{term}`: {definition}",
                            points=points,
                            xp_reward=xp_reward,
                            question_hash=qhash,
                            source="curriculum_pdf",
                        )
                        break

        # 4. PDF Study Section Prose Cloze (for fill_blank & mcq)
        if candidate is None and qtype in ("fill_blank", "mcq") and ch.raw_text:
            candidate = _synthesize_from_pdf_prose(
                ch, qtype, diff, mod_id, lesson_id, xp_reward, points, used_hashes=used_hashes
            )

        # 5. Strictly Module-Scoped Sandbox-Verified Synthesis (with PDF-derived hints)
        if candidate is None:
            candidate = _synthesize_parametric_question(
                ch, qtype, diff, mod_id, lesson_id, xp_reward, points
            )
            # Ensure even fallback questions carry a hint grounded in the uploaded module PDF
            if not candidate.hint.startswith(("PDF Hint", "From ")):
                candidate.hint = _derive_pdf_hint(
                    ch,
                    prompt=candidate.prompt,
                    answer_text=candidate.expected_output,
                    code_snippet=candidate.code_snippet or candidate.starter_code,
                )

        if candidate.question_hash in used_hashes:
            # Allow graceful reuse only if history was exhausted after many retries
            if attempts < max_attempts - count:
                continue

        used_hashes.add(candidate.question_hash)
        questions.append(candidate)
        idx += 1

    if questions and all(q.source == "gemini" for q in questions):
        gen_source = "gemini"
    elif any(q.source == "gemini" for q in questions):
        gen_source = "gemini+curriculum_engine"

    record_question_history(
        db,
        user.id if user else None,
        scope=scope,
        questions=questions,
        module_id=modules_by_order.get(first_order, first_order) if len(target_chapters) == 1 else None,
    )

    return questions, gen_source, curr_doc


# ---------------------------------------------------------------------------
# Unified Server-Side Grading for All 5 Question Types
# ---------------------------------------------------------------------------


def _normalize_text_answer(val: str) -> str:
    return re.sub(r"\s+", " ", val.strip()).strip("`\"'")


def _normalize_stdout_answer(val: str) -> str:
    """Normalize line endings/trailing line whitespace without stripping quotes from Python stdout."""
    lines = [ln.rstrip() for ln in val.strip().replace("\r\n", "\n").splitlines()]
    return "\n".join(lines).strip()


def _code_without_comments(code: str) -> str:
    """Strip Python comments so keyword checks cannot be bypassed with `# for` comments."""
    try:
        tokens = list(tokenize.generate_tokens(io.StringIO(code).readline))
        parts: list[str] = []
        for tok in tokens:
            if tok.type == tokenize.COMMENT:
                continue
            parts.append(tok.string)
        return " ".join(parts)
    except tokenize.TokenError:
        return re.sub(r"#.*", "", code)


def _code_contains_keyword(code: str, keyword: str) -> bool:
    """Check whether required Python construct appears in real (non-comment) code."""
    stripped_no_comments = "\n".join(
        re.sub(r"#.*", "", ln) for ln in code.splitlines()
    )
    kw = keyword.strip()
    if not kw:
        return True
    # Allow optional whitespace before '(' (e.g. `print (x)` matches `print(`)
    if kw.endswith("("):
        stem = re.escape(kw[:-1].strip())
        return bool(re.search(rf"\b{stem}\s*\(", stripped_no_comments))
    if kw.isalnum() or "_" in kw:
        return bool(re.search(rf"\b{re.escape(kw)}\b", stripped_no_comments))
    return kw in stripped_no_comments


def grade_dynamic_question(
    question: DynamicQuestionDoc,
    *,
    selected_choice_index: int | None = None,
    text_answer: str | None = None,
    code: str | None = None,
) -> dict[str, Any]:
    """Grade a single DynamicQuestionDoc server-side across all 5 question types."""
    qtype = question.question_type
    stdout = ""
    error: str | None = None
    correct = False
    feedback = ""

    if qtype == "mcq":
        if selected_choice_index is None:
            feedback = "Pick one of the answer choices before checking!"
        else:
            correct = selected_choice_index == question.correct_choice_index
            feedback = (
                "Awesome! Nailed it—your syllabus mastery is growing!"
                if correct
                else f"Not quite! Hint: {question.hint}"
            )

    elif qtype == "fill_blank":
        raw = (text_answer or "").strip()
        if not raw:
            feedback = "Type your answer into the blank before checking!"
        else:
            norm_user = _normalize_text_answer(raw)
            accepted = question.accepted_answers or (
                [question.expected_output] if question.expected_output else []
            )
            norm_accepted = {_normalize_text_answer(a) for a in accepted if a}
            if question.code_snippet.strip():
                # Python code blanks are case-sensitive (e.g. `print` != `Print`, `def` != `DEF`)
                correct = norm_user in norm_accepted
            else:
                norm_accepted_lower = {a.lower() for a in norm_accepted}
                correct = norm_user in norm_accepted or norm_user.lower() in norm_accepted_lower
            feedback = (
                "Spot on! You filled in the exact Python concept!"
                if correct
                else f"Not quite! Hint: {question.hint}"
            )

    elif qtype == "output_prediction":
        if question.choices and selected_choice_index is not None:
            correct = selected_choice_index == question.correct_choice_index
            feedback = (
                "Exact trace! Your mental Python interpreter is sharp!"
                if correct
                else f"Not quite! Hint: {question.hint}"
            )
        else:
            raw = (text_answer or "").strip()
            if not raw:
                feedback = "Enter the predicted output (or choose an option) before checking!"
            else:
                expected_clean = _normalize_stdout_answer(question.expected_output)
                accepted = [expected_clean] + [
                    _normalize_stdout_answer(a) for a in question.accepted_answers if a.strip()
                ]
                correct = _normalize_stdout_answer(raw) in accepted
                feedback = (
                    "Bullseye! Your predicted output matches Python's stdout!"
                    if correct
                    else f"Not quite! Trace carefully—Hint: {question.hint}"
                )

    else:
        # "code" or "debugging" — execute safely in sandbox.py
        submitted_code = (code or text_answer or "").strip()
        if not submitted_code:
            feedback = "Your editor is empty! Write or fix the Python code first."
        else:
            res = execute_python_safely(submitted_code)
            stdout = res.stdout
            error = res.error
            if not res.success:
                feedback = "Python hit an error! Check the console output and try again."
            else:
                missing_kw = [
                    kw for kw in question.expected_keywords if not _code_contains_keyword(submitted_code, kw)
                ]
                actual_out = stdout.strip()
                expected_out = question.expected_output.strip()
                if missing_kw:
                    feedback = f"Your code ran, but make sure your solution uses `{missing_kw[0]}`!"
                elif actual_out == expected_out:
                    correct = True
                    feedback = (
                        "Bug squashed! Clean execution and exact output!"
                        if qtype == "debugging"
                        else "Pure Python magic! Output matched perfectly!"
                    )
                else:
                    feedback = f"Almost there! Expected `{expected_out}` but got `{actual_out or '(nothing)'}`."

    return {
        "question_id": question.id,
        "correct": correct,
        "stdout": stdout,
        "error": error,
        "feedback": feedback,
        "explanation": question.explanation if correct else "",
    }
