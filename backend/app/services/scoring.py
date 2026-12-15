"""Objective scoring for Listening/Reading and IELTS band arithmetic.

Raw-score → band tables are approximations of the commonly published IELTS conversion
guidance (the exact table varies slightly between test versions). Results are always shown
as approximate. Tests shorter than 40 questions are scaled to the 40-question scale.
"""

from __future__ import annotations

import math
import re
import unicodedata

from ..content_schema import question_groups

DISCLAIMER_OBJECTIVE = (
    "Балл рассчитан по приблизительной шкале перевода (из 40 вопросов) и не является официальным результатом IELTS."
)

# (minimum raw score out of 40, band), highest first
LISTENING_TABLE = [(39, 9.0), (37, 8.5), (35, 8.0), (32, 7.5), (30, 7.0), (26, 6.5), (23, 6.0), (18, 5.5), (16, 5.0), (13, 4.5), (10, 4.0), (8, 3.5), (6, 3.0), (4, 2.5), (2, 2.0), (1, 1.0)]
ACADEMIC_READING_TABLE = [(39, 9.0), (37, 8.5), (35, 8.0), (33, 7.5), (30, 7.0), (27, 6.5), (23, 6.0), (19, 5.5), (15, 5.0), (13, 4.5), (10, 4.0), (8, 3.5), (6, 3.0), (4, 2.5), (2, 2.0), (1, 1.0)]
GENERAL_READING_TABLE = [(40, 9.0), (39, 8.5), (37, 8.0), (36, 7.5), (34, 7.0), (32, 6.5), (30, 6.0), (27, 5.5), (23, 5.0), (19, 4.5), (15, 4.0), (12, 3.5), (9, 3.0), (6, 2.5), (3, 2.0), (1, 1.0)]

_ARTICLES = re.compile(r"^(a|an|the)\s+")
_TFNG_ALIASES = {"T": "TRUE", "F": "FALSE", "NG": "NOT GIVEN", "NOTGIVEN": "NOT GIVEN", "Y": "YES", "N": "NO"}


def normalize(text: str) -> str:
    """Lenient comparison form for free-text answers."""
    t = unicodedata.normalize("NFKC", text or "").lower().strip()
    t = t.replace("’", "'").replace("‘", "'").replace("“", '"').replace("”", '"').replace("–", "-").replace("—", "-")
    t = re.sub(r"(?<=\d),(?=\d{3}\b)", "", t)  # 1,500 -> 1500
    t = re.sub(r"\s+", " ", t)
    t = t.strip(" .,;:!?\"'()")
    t = _ARTICLES.sub("", t)
    return t


def normalize_choice(text: str) -> str:
    t = re.sub(r"\s+", " ", (text or "").strip().upper()).strip(" .")
    return _TFNG_ALIASES.get(t.replace(" ", ""), t)


def is_correct(qtype: str, given: str, accepted: list[str]) -> bool:
    if not (given or "").strip():
        return False
    if qtype in ("multiple_choice", "matching", "true_false_not_given", "yes_no_not_given"):
        g = normalize_choice(given)
        return any(g == normalize_choice(a) for a in accepted)
    g = normalize(given)
    return any(g == normalize(a) for a in accepted)


def band_from_raw(correct: int, total: int, table: list[tuple[int, float]]) -> float:
    if total <= 0:
        return 0.0
    scaled = round(correct * 40 / total)
    for minimum, band in table:
        if scaled >= minimum:
            return band
    return 0.0


def table_for(kind: str, module: str) -> list[tuple[int, float]]:
    if kind == "listening":
        return LISTENING_TABLE
    return GENERAL_READING_TABLE if module == "general" else ACADEMIC_READING_TABLE


def score_objective(kind: str, module: str, data: dict, answers: dict) -> dict:
    items = []
    correct = 0
    for group in question_groups(kind, data):
        for q in group["questions"]:
            given = str(answers.get(str(q["number"])) or "").strip()
            ok = is_correct(group["type"], given, q["answer"])
            correct += ok
            items.append(
                {
                    "number": q["number"],
                    "your_answer": given,
                    "correct_answers": q["answer"],
                    "is_correct": ok,
                    "explanation": q.get("explanation"),
                }
            )
    total = len(items)
    return {
        "type": "objective",
        "correct": correct,
        "total": total,
        "band": band_from_raw(correct, total, table_for(kind, module)),
        "items": items,
        "disclaimer": DISCLAIMER_OBJECTIVE,
    }


def round_overall(value: float) -> float:
    """IELTS overall-band rounding: .25 rounds up to .5, .75 rounds up to the next whole band."""
    quarters = math.floor(value * 4 + 1e-9) / 4
    frac = quarters - math.floor(quarters)
    if abs(frac - 0.25) < 1e-9 or abs(frac - 0.75) < 1e-9:
        quarters += 0.25
    return round(quarters * 2) / 2


def round_half(value: float) -> float:
    """Nearest half band (x.25 → x.5, x.75 → x+1)."""
    return math.floor(value * 2 + 0.5) / 2


def clamp_band(value) -> float:
    try:
        v = float(value)
    except (TypeError, ValueError):
        return 0.0
    if math.isnan(v):
        return 0.0
    return round_half(min(9.0, max(0.0, v)))
