"""Attempt lifecycle helpers: AI evaluation in the background, mock-exam totals."""

from __future__ import annotations

import logging
import uuid
from datetime import UTC, datetime, timedelta

from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from ..db import SessionLocal
from ..models import Attempt, ContentItem, User
from . import ai, evaluation
from .content import MOCK_PARTS, by_slug
from .scoring import round_half, round_overall

log = logging.getLogger(__name__)
MOCK_DISCLAIMER = (
    "Итог пробного экзамена приблизительный: Listening и Reading посчитаны по нашим таблицам перевода, Writing и Speaking "
    "оценены ИИ. Это не официальный балл IELTS."
)
STALE_AFTER = timedelta(minutes=10)


async def run_evaluation(attempt_id: uuid.UUID) -> None:
    """Evaluate a writing/speaking attempt that is in status `evaluating`. Never raises."""
    async with SessionLocal() as db:
        attempt = await db.get(Attempt, attempt_id)
        if attempt is None or attempt.status != "evaluating":
            return
        user = await db.get(User, attempt.user_id)
        content = await db.get(ContentItem, attempt.content_id) if attempt.content_id else None
        try:
            if content is None:
                raise ai.AIError("Материал попытки был удалён, оценить её нельзя.")
            lang = user.native_language if user else None
            if attempt.kind == "writing":
                result = await evaluation.evaluate_writing(
                    content.data, content.title, content.module, str((attempt.answers or {}).get("text") or ""), user_id=attempt.user_id, native_language=lang
                )
            else:
                responses = list((attempt.answers or {}).get("responses") or [])
                result = await evaluation.evaluate_speaking(content.data, responses, user_id=attempt.user_id, native_language=lang)
            attempt.result = result
            attempt.band = result["overall_band"]
            attempt.status = "completed"
            attempt.error = None
        except ai.AIError as exc:
            attempt.status = "failed"
            attempt.error = str(exc)
        except Exception as exc:  # pragma: no cover - defensive
            log.exception("evaluation crashed")
            attempt.status = "failed"
            attempt.error = f"Внутренняя ошибка при оценке: {type(exc).__name__}"
        await db.commit()
        if attempt.parent_id:
            await try_finalize_mock(db, attempt.parent_id)


async def children_of(db: AsyncSession, parent_id: uuid.UUID) -> list[Attempt]:
    q = select(Attempt).where(Attempt.parent_id == parent_id).order_by(Attempt.started_at)
    return list((await db.execute(q)).scalars())


def _pick(children: list[Attempt], kind: str, content_id: uuid.UUID | None) -> Attempt | None:
    done = [c for c in children if c.kind == kind and c.content_id == content_id and c.status == "completed"]
    return max(done, key=lambda c: c.submitted_at or c.started_at) if done else None


async def mock_part_ids(db: AsyncSession, mock: ContentItem) -> dict[str, uuid.UUID | None]:
    ids = {}
    for key in MOCK_PARTS:
        item = await by_slug(db, mock.data[key])
        ids[key] = item.id if item else None
    return ids


async def mock_result(db: AsyncSession, parent: Attempt) -> dict:
    mock = await db.get(ContentItem, parent.content_id) if parent.content_id else None
    ids = await mock_part_ids(db, mock) if mock else {k: None for k in MOCK_PARTS}
    children = await children_of(db, parent.id)
    picked = {
        "listening": _pick(children, "listening", ids["listening"]),
        "reading": _pick(children, "reading", ids["reading"]),
        "writing_task1": _pick(children, "writing", ids["writing_task1"]),
        "writing_task2": _pick(children, "writing", ids["writing_task2"]),
        "speaking": _pick(children, "speaking", ids["speaking"]),
    }
    t1, t2 = picked["writing_task1"], picked["writing_task2"]
    if t1 and t2:
        writing = round_half((t1.band + 2 * t2.band) / 3)  # Task 2 counts twice as much as Task 1
    else:
        writing = (t2 or t1).band if (t1 or t2) else None
    bands = {
        "listening": picked["listening"].band if picked["listening"] else None,
        "reading": picked["reading"].band if picked["reading"] else None,
        "writing": writing,
        "speaking": picked["speaking"].band if picked["speaking"] else None,
    }
    values = [b for b in bands.values() if b is not None]
    overall = round_overall(sum(values) / 4) if len(values) == 4 else None
    return {
        "type": "mock",
        "bands": bands,
        "overall": overall,
        "complete": all(picked.values()),
        "disclaimer": MOCK_DISCLAIMER,
    }


async def try_finalize_mock(db: AsyncSession, parent_id: uuid.UUID) -> None:
    """A mock submitted while a part was still being evaluated waits in `evaluating`; finish it when ready."""
    parent = await db.get(Attempt, parent_id)
    if parent is None or parent.status != "evaluating":
        return
    children = await children_of(db, parent.id)
    if any(c.status == "evaluating" for c in children):
        return
    await finalize_mock(db, parent)


async def finalize_mock(db: AsyncSession, parent: Attempt) -> None:
    result = await mock_result(db, parent)
    parent.result = result
    parent.band = result["overall"]
    parent.status = "completed"
    parent.submitted_at = parent.submitted_at or datetime.now(UTC)
    children = await children_of(db, parent.id)
    parent.time_spent_seconds = sum(c.time_spent_seconds or 0 for c in children if c.status != "in_progress")
    await db.commit()


async def sweep_stale(db: AsyncSession) -> int:
    """After a restart, background evaluations are lost: mark long-running ones as failed (they can be retried)."""
    cutoff = datetime.now(UTC) - STALE_AFTER
    res = await db.execute(
        update(Attempt)
        .where(Attempt.status == "evaluating", Attempt.kind.in_(["writing", "speaking"]), Attempt.submitted_at < cutoff)
        .values(status="failed", error="Оценка прервалась (сервер перезапускался). Нажмите «Повторить оценку».")
    )
    await db.commit()
    return res.rowcount or 0
