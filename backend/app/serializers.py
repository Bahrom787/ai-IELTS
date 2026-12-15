"""ORM -> JSON dicts matching frontend/src/lib/types.ts."""

from __future__ import annotations

from datetime import date, datetime

from .models import Attempt, User, VocabItem


def iso(value: datetime | date | None) -> str | None:
    return value.isoformat() if value else None


def user_out(u: User) -> dict:
    return {
        "id": str(u.id),
        "email": u.email,
        "name": u.name,
        "role": u.role,
        "target_band": u.target_band,
        "exam_type": u.exam_type,
        "exam_date": iso(u.exam_date),
        "native_language": u.native_language,
        "created_at": iso(u.created_at),
    }


def attempt_summary(a: Attempt) -> dict:
    return {
        "id": str(a.id),
        "kind": a.kind,
        "content_id": str(a.content_id) if a.content_id else None,
        "content_title": a.content_title,
        "module": a.module,
        "mode": a.mode,
        "status": a.status,
        "score": a.score,
        "max_score": a.max_score,
        "band": a.band,
        "parent_id": str(a.parent_id) if a.parent_id else None,
        "started_at": iso(a.started_at),
        "submitted_at": iso(a.submitted_at),
        "time_spent_seconds": a.time_spent_seconds,
    }


def attempt_out(a: Attempt, children: list[Attempt] | None = None) -> dict:
    out = attempt_summary(a)
    out.update({"answers": a.answers or {}, "result": a.result, "error": a.error})
    out["children"] = [attempt_summary(c) for c in children] if children is not None else []
    return out


def vocab_out(v: VocabItem) -> dict:
    return {
        "id": str(v.id),
        "word": v.word,
        "definition": v.definition,
        "example": v.example,
        "translation": v.translation,
        "part_of_speech": v.part_of_speech,
        "notes": v.notes,
        "tags": v.tags or [],
        "source": v.source,
        "ease": v.ease,
        "interval_days": v.interval_days,
        "repetitions": v.repetitions,
        "due_at": iso(v.due_at),
        "mastered": (v.interval_days or 0) >= 21,
        "created_at": iso(v.created_at),
    }
