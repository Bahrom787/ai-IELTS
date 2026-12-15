"""SM-2 style spaced repetition for flashcards."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta

GRADES = {"again": 1, "hard": 3, "good": 4, "easy": 5}
MASTERED_INTERVAL = 21


def review(ease: float, interval: int, repetitions: int, grade: str, now: datetime | None = None) -> tuple[float, int, int, datetime]:
    """Returns (ease, interval_days, repetitions, due_at) after a review."""
    now = now or datetime.now(UTC)
    q = GRADES[grade]
    ease = max(1.3, ease + 0.1 - (5 - q) * (0.08 + (5 - q) * 0.02))
    if q < 3:
        return ease, 0, 0, now + timedelta(minutes=10)
    repetitions += 1
    if repetitions == 1:
        interval = 1 if q < 5 else 3
    elif repetitions == 2:
        interval = 3 if q == 3 else 6
    else:
        factor = 1.2 if q == 3 else ease * (1.3 if q == 5 else 1.0)
        interval = max(interval + 1, round(interval * factor))
    return ease, interval, repetitions, now + timedelta(days=interval)
