from collections import defaultdict
from datetime import UTC, date, datetime, timedelta

from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from ..db import get_db
from ..models import Attempt, User, VocabItem
from ..security import get_current_user
from ..services.scoring import round_half, round_overall

router = APIRouter(prefix="/api/progress", tags=["progress"])
SKILLS = ("listening", "reading", "writing", "speaking")
SKILL_RU = {"listening": "Listening", "reading": "Reading", "writing": "Writing", "speaking": "Speaking"}
WRITING_CRIT_RU = {
    "task_achievement": "выполнение задания",
    "coherence_cohesion": "связность и логика",
    "lexical_resource": "словарный запас",
    "grammatical_range_accuracy": "грамматика",
}
SPEAKING_CRIT_RU = {
    "fluency_coherence": "беглость",
    "lexical_resource": "словарный запас",
    "grammatical_range_accuracy": "грамматика",
    "pronunciation": "произношение",
}


def _streak(days: set[date], today: date) -> int:
    start = today if today in days else today - timedelta(days=1)
    n = 0
    while start - timedelta(days=n) in days:
        n += 1
    return n


def _weakest_criterion(attempt: Attempt, names: dict) -> str | None:
    crit = (attempt.result or {}).get("criteria") or {}
    scored = [(v.get("band", 0), k) for k, v in crit.items() if k in names and isinstance(v, dict)]
    return names[min(scored)[1]] if scored else None


@router.get("/summary")
async def summary(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    attempts = list(
        (await db.execute(select(Attempt).where(Attempt.user_id == user.id).order_by(Attempt.started_at))).scalars()
    )
    done = [a for a in attempts if a.status == "completed" and a.kind in SKILLS and a.band is not None]
    skills = {}
    latest: dict[str, Attempt] = {}
    for skill in SKILLS:
        items = [a for a in done if a.kind == skill]
        if items:
            latest[skill] = items[-1]
        bands = [a.band for a in items]
        skills[skill] = {
            "latest_band": bands[-1] if bands else None,
            "best_band": max(bands) if bands else None,
            "average_band": round_half(sum(bands) / len(bands)) if bands else None,
            "attempts": len(items),
        }
    latest_bands = [skills[s]["latest_band"] for s in SKILLS if skills[s]["latest_band"] is not None]
    overall = round_overall(sum(latest_bands) / len(latest_bands)) if latest_bands else None

    today = datetime.now(UTC).date()
    by_day: dict[date, dict] = defaultdict(lambda: {"seconds": 0, "attempts": 0})
    for a in attempts:
        if a.kind == "mock" or not a.submitted_at:
            continue
        d = a.submitted_at.astimezone(UTC).date()
        by_day[d]["seconds"] += a.time_spent_seconds or 0
        by_day[d]["attempts"] += 1
    activity = []
    for i in range(29, -1, -1):
        d = today - timedelta(days=i)
        v = by_day.get(d, {"seconds": 0, "attempts": 0})
        activity.append({"date": d.isoformat(), "minutes": round(v["seconds"] / 60), "attempts": v["attempts"]})

    weak = []
    target = user.target_band
    for skill in SKILLS:
        lb = skills[skill]["latest_band"]
        if lb is None:
            weak.append({"skill": skill, "note": f"{SKILL_RU[skill]} ещё не пройден: начните с одной попытки, чтобы узнать уровень."})
        elif target and lb < target:
            note = f"Последний результат {lb:g}, цель {target:g}."
            if skill == "writing" and (c := _weakest_criterion(latest[skill], WRITING_CRIT_RU)):
                note += f" Слабее всего критерий «{c}»."
            if skill == "speaking" and (c := _weakest_criterion(latest[skill], SPEAKING_CRIT_RU)):
                note += f" Слабее всего критерий «{c}»."
            weak.append({"skill": skill, "note": note})
    weak.sort(key=lambda w: (skills[w["skill"]]["latest_band"] is not None, skills[w["skill"]]["latest_band"] or 0))

    now = datetime.now(UTC)
    vtotal = await db.scalar(select(func.count()).select_from(VocabItem).where(VocabItem.user_id == user.id)) or 0
    vdue = await db.scalar(select(func.count()).select_from(VocabItem).where(VocabItem.user_id == user.id, VocabItem.due_at <= now)) or 0
    vmastered = await db.scalar(select(func.count()).select_from(VocabItem).where(VocabItem.user_id == user.id, VocabItem.interval_days >= 21)) or 0
    return {
        "skills": skills,
        "overall_estimate": overall,
        "target_band": target,
        "total_attempts": len([a for a in attempts if a.kind in SKILLS and a.submitted_at]),
        "study_minutes": round(sum((a.time_spent_seconds or 0) for a in attempts if a.kind in SKILLS and a.submitted_at) / 60),
        "streak_days": _streak(set(by_day), today),
        "timeline": [
            {"date": (a.submitted_at or a.started_at).isoformat(), "kind": a.kind, "band": a.band, "attempt_id": str(a.id)}
            for a in sorted(done, key=lambda a: a.submitted_at or a.started_at)
        ],
        "activity": activity,
        "weak_areas": weak[:4],
        "vocabulary": {"total": vtotal, "due": vdue, "mastered": vmastered},
    }
