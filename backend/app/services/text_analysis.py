"""Deterministic text statistics used alongside the AI assessment."""

from __future__ import annotations

import re
from collections import Counter

WORD_RE = re.compile(r"[A-Za-z0-9À-ɏ'’-]+")

LINKING_WORDS = [
    "however", "moreover", "furthermore", "in addition", "additionally", "therefore", "thus", "consequently",
    "as a result", "nevertheless", "nonetheless", "on the other hand", "in contrast", "whereas", "while",
    "although", "even though", "despite", "in spite of", "for example", "for instance", "such as", "in particular",
    "firstly", "secondly", "finally", "lastly", "in conclusion", "to conclude", "overall", "to sum up",
    "similarly", "likewise", "meanwhile", "subsequently", "hence", "accordingly", "in other words", "namely",
    "to begin with", "on balance", "by contrast", "as well as", "not only",
]

FILLERS = ["um", "uh", "er", "erm", "ah", "hmm", "you know", "i mean", "kind of", "sort of", "like"]


def words(text: str) -> list[str]:
    return WORD_RE.findall(text or "")


def word_count(text: str) -> int:
    return len(words(text))


def text_stats(text: str) -> dict:
    ws = words(text)
    n = len(ws)
    paragraphs = [p for p in re.split(r"\n\s*\n|\n", (text or "").strip()) if p.strip()]
    sentences = [s for s in re.split(r"(?<=[.!?])\s+", (text or "").strip()) if WORD_RE.search(s)]
    lower = (text or "").lower()
    linking = [w for w in LINKING_WORDS if re.search(rf"(?<![a-z]){re.escape(w)}(?![a-z])", lower)]
    unique = len({w.lower() for w in ws})
    return {
        "word_count": n,
        "sentence_count": len(sentences),
        "paragraph_count": len(paragraphs),
        "avg_sentence_length": round(n / len(sentences), 1) if sentences else 0.0,
        "unique_word_ratio": round(unique / n, 2) if n else 0.0,
        "linking_words": linking,
        "long_words_ratio": round(sum(1 for w in ws if len(w) >= 7) / n, 2) if n else 0.0,
    }


def filler_counts(text: str) -> dict[str, int]:
    lower = f" {(text or '').lower()} "
    counts: Counter[str] = Counter()
    for f in FILLERS:
        if f == "like":
            continue  # too ambiguous to count reliably
        hits = len(re.findall(rf"(?<![a-z']){re.escape(f)}(?![a-z'])", lower))
        if hits:
            counts[f] = hits
    return dict(counts)


def words_per_minute(text: str, seconds: float) -> float:
    if seconds <= 0:
        return 0.0
    return round(word_count(text) / (seconds / 60), 1)
