"""AI assessment of Writing and Speaking via OpenRouter.

The model judges against the four public IELTS criteria (described below in our own words).
The server computes the overall band itself from the criterion bands, adds deterministic text
statistics, and always labels the result as an unofficial estimate.
"""

from __future__ import annotations

import uuid

from . import ai
from .scoring import clamp_band, round_half
from .text_analysis import filler_counts, text_stats, word_count, words_per_minute

DISCLAIMER_AI = (
    "Это приблизительная оценка, сделанная ИИ по открытым критериям IELTS. Она не является официальным баллом IELTS "
    "и может отличаться от оценки сертифицированного экзаменатора."
)
SPEAKING_LIMITATIONS = (
    "Речь распознаётся моделью ИИ, а произношение оценивается по её заметкам о прослушанной записи. "
    "Акцент, интонация и отдельные звуки оцениваются менее надёжно, чем лексика и грамматика; качество микрофона "
    "и шум влияют на распознавание. Используйте оценку как ориентир, а не как точный балл."
)
ERROR_CATEGORIES = {"grammar", "vocabulary", "spelling", "punctuation", "style", "coherence"}

WRITING_CRITERIA = """Assess with the four IELTS Writing criteria, each on the 0-9 band scale (whole or half bands):
- task_achievement: for Task 1, "Task Achievement" — covers the requirements, gives a clear overview of the main
  trends/differences (Academic) or fulfils the purpose of the letter with all bullet points covered and an appropriate
  tone (General); data reported accurately and selectively. For Task 2, "Task Response" — answers all parts of the
  question, presents a clear position throughout, develops and supports ideas with relevant extended examples.
- coherence_cohesion: logical organisation and progression, clear paragraphing with one central idea each, a range
  of cohesive devices used accurately and naturally (not mechanically), clear referencing.
- lexical_resource: range and precision of vocabulary, collocation, less common items, appropriate style,
  word formation and spelling accuracy.
- grammatical_range_accuracy: range of simple and complex structures, proportion of error-free sentences,
  control of grammar and punctuation.
Penalise memorised/off-topic content and responses under the minimum length (Task Achievement/Response).
Be a strict, realistic examiner: do not inflate scores; band 7+ requires genuinely strong performance."""

WRITING_SCHEMA = """Return ONLY a JSON object:
{
  "criteria": {
    "task_achievement": {"band": number, "comment": "2-4 sentences, specific to this text"},
    "coherence_cohesion": {"band": number, "comment": "..."},
    "lexical_resource": {"band": number, "comment": "..."},
    "grammatical_range_accuracy": {"band": number, "comment": "..."}
  },
  "summary": "3-4 sentence overall assessment",
  "errors": [{"original": "exact substring copied from the candidate's text", "correction": "corrected version",
              "explanation": "why, briefly", "category": "grammar|vocabulary|spelling|punctuation|style|coherence"}],
  "structure": {"introduction": "comment", "body": "comment", "conclusion": "comment (for letters: opening/closing)",
                "paragraph_feedback": [{"paragraph": 1, "comment": "..."}]},
  "strengths": ["..."],
  "recommendations": ["concrete, actionable advice ..."],
  "improved_paragraph": "a rewritten version of the weakest paragraph at about band 8, keeping the candidate's ideas"
}
List up to 20 of the most important errors; "original" must be copied exactly from the text so it can be highlighted.
Write all comments, explanations and recommendations in {lang}; keep corrections and the improved paragraph in English."""

SPEAKING_CRITERIA = """Assess with the four IELTS Speaking criteria, each on the 0-9 band scale (whole or half bands):
- fluency_coherence: speaking at length without noticeable effort, hesitation, repetition or self-correction;
  logical sequencing and use of discourse markers; relevance and development of answers.
- lexical_resource: range and precision of vocabulary, idiomatic and less common items, paraphrasing ability.
- grammatical_range_accuracy: range of structures (complex sentences, tenses, conditionals), frequency of errors.
- pronunciation: intelligibility, word/sentence stress, intonation, individual sounds. Base this ONLY on the
  "audio notes" (written by a model that listened to each recording) plus indirect signals (recognition problems);
  if evidence is weak, stay conservative and say so in the comment.
Transcripts are verbatim from speech recognition and may contain recognition errors; do not penalise obvious
mis-recognitions. Very short answers limit fluency and lexical scores. Be a strict, realistic examiner."""

SPEAKING_SCHEMA = """Return ONLY a JSON object:
{
  "criteria": {
    "fluency_coherence": {"band": number, "comment": "2-4 sentences, specific"},
    "lexical_resource": {"band": number, "comment": "..."},
    "grammatical_range_accuracy": {"band": number, "comment": "..."},
    "pronunciation": {"band": number, "comment": "..."}
  },
  "summary": "3-4 sentence overall assessment",
  "feedback": [{"part": 1, "question_index": 0, "comment": "1-2 sentences on this answer"}],
  "errors": [{"original": "exact words from a transcript", "correction": "...", "explanation": "...",
              "category": "grammar|vocabulary|style|coherence"}],
  "vocabulary_suggestions": [{"instead_of": "simple word/phrase the candidate used", "try": "more precise/idiomatic alternatives"}],
  "pronunciation_notes": ["..."],
  "recommendations": ["concrete, actionable advice ..."]
}
Up to 15 errors and 8 vocabulary suggestions. Write comments, explanations and recommendations in {lang};
keep corrections and vocabulary in English."""


def _lang(native_language: str | None) -> str:
    return "Russian" if not native_language else f"the student's language ({native_language}); if unsure, Russian"


def _criteria(raw: dict, names: list[str]) -> dict:
    out = {}
    for name in names:
        c = raw.get(name) if isinstance(raw, dict) else None
        c = c if isinstance(c, dict) else {}
        out[name] = {"band": clamp_band(c.get("band")), "comment": str(c.get("comment") or "").strip()}
    return out


def _str_list(value, limit: int = 10) -> list[str]:
    if not isinstance(value, list):
        return []
    return [str(v).strip() for v in value if str(v).strip()][:limit]


def _errors(value, source_text: str, limit: int) -> list[dict]:
    out = []
    for e in value if isinstance(value, list) else []:
        if not isinstance(e, dict):
            continue
        original = str(e.get("original") or "").strip()
        correction = str(e.get("correction") or "").strip()
        if not original or original == correction:
            continue
        if original.lower() not in source_text.lower():
            continue  # cannot be located in the text: drop rather than show a phantom mistake
        category = str(e.get("category") or "grammar").lower()
        out.append(
            {
                "original": original,
                "correction": correction,
                "explanation": str(e.get("explanation") or "").strip(),
                "category": category if category in ERROR_CATEGORIES else "grammar",
            }
        )
    return out[:limit]


def _overall(criteria: dict) -> float:
    bands = [c["band"] for c in criteria.values()]
    return round_half(sum(bands) / len(bands))


def short_writing_result(text: str, min_words: int) -> dict:
    """Result for empty or near-empty answers, without calling the model."""
    stats = text_stats(text)
    band = 0.0 if stats["word_count"] == 0 else 1.0
    crit = {k: {"band": band, "comment": "Недостаточно текста для оценки."} for k in
            ("task_achievement", "coherence_cohesion", "lexical_resource", "grammatical_range_accuracy")}
    return {
        "type": "writing",
        "overall_band": band,
        "criteria": crit,
        "summary": "Текст слишком короткий для оценки: напишите хотя бы несколько полноценных предложений.",
        "errors": [],
        "structure": {"introduction": "", "body": "", "conclusion": "", "paragraph_feedback": []},
        "strengths": [],
        "recommendations": [f"Напишите не меньше {min_words} слов."],
        "improved_paragraph": None,
        "stats": stats,
        "under_length": True,
        "model": "",
        "disclaimer": DISCLAIMER_AI,
    }


async def evaluate_writing(task: dict, title: str, module: str, text: str, *, user_id: uuid.UUID, native_language: str | None) -> dict:
    min_words = int(task.get("min_words") or (150 if task.get("task_type") == 1 else 250))
    if word_count(text) < 20:
        return short_writing_result(text, min_words)
    stats = text_stats(text)
    task_type = task.get("task_type")
    kind = "Academic Task 1 (report on a visual)" if task_type == 1 and task.get("visual") else (
        "General Training Task 1 (letter)" if task_type == 1 else "Task 2 (essay)"
    )
    visual = task.get("visual")
    visual_text = ""
    if visual:
        rows = [f"{c}: " + ", ".join(f"{s['name']}={s['values'][i]}" for s in visual["series"]) for i, c in enumerate(visual["categories"])]
        visual_text = f"\nVisual ({visual['kind']}, '{visual['title']}', unit: {visual.get('unit') or '-'}):\n" + "\n".join(rows)
    bullets = "\n".join(f"- {b}" for b in task.get("bullets") or [])
    system = (
        "You are an experienced IELTS Writing examiner and teacher. "
        + WRITING_CRITERIA
        + "\n\n"
        + WRITING_SCHEMA.replace("{lang}", _lang(native_language))
    )
    user = (
        f"Module: {module}. Task type: {kind}. Minimum length: {min_words} words.\n"
        f"Task prompt:\n{task.get('prompt', '')}\n{bullets}{visual_text}\n\n"
        f"Candidate's response ({stats['word_count']} words):\n\"\"\"\n{text}\n\"\"\""
    )
    raw = await ai.complete_json(
        [{"role": "system", "content": system}, {"role": "user", "content": user}],
        feature="writing_eval",
        user_id=user_id,
        temperature=0.1,
        max_tokens=4000,
    )
    criteria = _criteria(raw.get("criteria") or {}, ["task_achievement", "coherence_cohesion", "lexical_resource", "grammatical_range_accuracy"])
    structure = raw.get("structure") if isinstance(raw.get("structure"), dict) else {}
    pf = []
    for p in structure.get("paragraph_feedback") or []:
        if isinstance(p, dict) and str(p.get("comment") or "").strip():
            try:
                pf.append({"paragraph": int(p.get("paragraph") or len(pf) + 1), "comment": str(p["comment"]).strip()})
            except (TypeError, ValueError):
                continue
    improved = str(raw.get("improved_paragraph") or "").strip() or None
    from ..config import get_settings

    return {
        "type": "writing",
        "overall_band": _overall(criteria),
        "criteria": criteria,
        "summary": str(raw.get("summary") or "").strip(),
        "errors": _errors(raw.get("errors"), text, 20),
        "structure": {
            "introduction": str(structure.get("introduction") or "").strip(),
            "body": str(structure.get("body") or "").strip(),
            "conclusion": str(structure.get("conclusion") or "").strip(),
            "paragraph_feedback": pf[:10],
        },
        "strengths": _str_list(raw.get("strengths")),
        "recommendations": _str_list(raw.get("recommendations")),
        "improved_paragraph": improved,
        "stats": stats,
        "under_length": stats["word_count"] < min_words,
        "model": get_settings().openrouter_model,
        "disclaimer": DISCLAIMER_AI,
    }


def speaking_questions(topic: dict) -> dict[tuple[int, int], str]:
    """(part, question_index) -> question text. Part 2 is a single long turn (index 0)."""
    out: dict[tuple[int, int], str] = {}
    for i, q in enumerate(topic["part1"]["questions"]):
        out[(1, i)] = q
    p2 = topic["part2"]
    out[(2, 0)] = p2["cue_card"] + ("\nYou should say: " + "; ".join(p2["bullets"]) if p2.get("bullets") else "")
    for i, q in enumerate(topic["part3"]["questions"]):
        out[(3, i)] = q
    return out


async def evaluate_speaking(topic: dict, responses: list[dict], *, user_id: uuid.UUID, native_language: str | None) -> dict:
    from ..config import get_settings

    responses = sorted(responses, key=lambda r: (r["part"], r["question_index"]))
    all_text = " ".join(r["transcript"] for r in responses)
    total_seconds = sum(float(r.get("duration_seconds") or 0) for r in responses)
    stats = {
        "total_words": word_count(all_text),
        "words_per_minute": words_per_minute(all_text, total_seconds),
        "filler_words": filler_counts(all_text),
        "speaking_seconds": round(total_seconds, 1),
    }
    if stats["total_words"] < 15:
        crit = {k: {"band": 0.0 if stats["total_words"] == 0 else 1.0, "comment": "Недостаточно речи для оценки."} for k in
                ("fluency_coherence", "lexical_resource", "grammatical_range_accuracy", "pronunciation")}
        return {
            "type": "speaking", "overall_band": crit["fluency_coherence"]["band"], "criteria": crit,
            "summary": "Слишком мало распознанной речи для оценки. Проверьте микрофон и отвечайте развёрнуто.",
            "responses": responses, "errors": [], "vocabulary_suggestions": [], "pronunciation_notes": [],
            "recommendations": ["Отвечайте на каждый вопрос хотя бы 2-3 предложениями."],
            "stats": stats, "limitations": SPEAKING_LIMITATIONS, "model": "", "disclaimer": DISCLAIMER_AI,
        }
    lines = []
    for r in responses:
        lines.append(
            f"[Part {r['part']}, Q{r['question_index'] + 1}] Examiner: {r['question']}\n"
            f"Duration: {r['duration_seconds']:.0f}s, {r['words_per_minute']} wpm\n"
            f"Candidate (transcript): {r['transcript'] or '(no speech recognised)'}\n"
            f"Audio notes: {r.get('audio_notes') or '-'}"
        )
    system = (
        "You are an experienced IELTS Speaking examiner and teacher. "
        + SPEAKING_CRITERIA
        + "\n\n"
        + SPEAKING_SCHEMA.replace("{lang}", _lang(native_language))
    )
    user = (
        f"Overall: {stats['total_words']} words in {stats['speaking_seconds']:.0f}s "
        f"({stats['words_per_minute']} wpm), fillers: {stats['filler_words'] or 'none'}.\n\n" + "\n\n".join(lines)
    )
    raw = await ai.complete_json(
        [{"role": "system", "content": system}, {"role": "user", "content": user}],
        feature="speaking_eval",
        user_id=user_id,
        temperature=0.1,
        max_tokens=4000,
    )
    criteria = _criteria(raw.get("criteria") or {}, ["fluency_coherence", "lexical_resource", "grammatical_range_accuracy", "pronunciation"])
    feedback = {}
    for f in raw.get("feedback") or []:
        if isinstance(f, dict):
            try:
                feedback[(int(f.get("part")), int(f.get("question_index")))] = str(f.get("comment") or "").strip()
            except (TypeError, ValueError):
                continue
    enriched = [{**r, "feedback": feedback.get((r["part"], r["question_index"]), "")} for r in responses]
    vocab = []
    for v in raw.get("vocabulary_suggestions") or []:
        if isinstance(v, dict) and v.get("instead_of") and v.get("try"):
            vocab.append({"instead_of": str(v["instead_of"]).strip(), "try": str(v["try"]).strip()})
    return {
        "type": "speaking",
        "overall_band": _overall(criteria),
        "criteria": criteria,
        "summary": str(raw.get("summary") or "").strip(),
        "responses": enriched,
        "errors": _errors(raw.get("errors"), all_text, 15),
        "vocabulary_suggestions": vocab[:8],
        "pronunciation_notes": _str_list(raw.get("pronunciation_notes"), 8),
        "recommendations": _str_list(raw.get("recommendations")),
        "stats": stats,
        "limitations": SPEAKING_LIMITATIONS,
        "model": get_settings().openrouter_model,
        "disclaimer": DISCLAIMER_AI,
    }
