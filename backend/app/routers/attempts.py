import uuid
from datetime import UTC, datetime
from typing import Literal

from fastapi import APIRouter, BackgroundTasks, Depends, File, Form, HTTPException, UploadFile
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from ..config import get_settings
from ..db import get_db
from ..models import Attempt, ContentItem, User
from ..security import get_current_user, limit_ai
from ..serializers import attempt_out, attempt_summary
from ..services import ai
from ..services.attempts import children_of, finalize_mock, mock_part_ids, run_evaluation, try_finalize_mock
from ..services.evaluation import speaking_questions
from ..services.scoring import score_objective
from ..services.text_analysis import word_count, words_per_minute

router = APIRouter(prefix="/api/attempts", tags=["attempts"])
MAX_TEXT = 20000


class AttemptIn(BaseModel):
    kind: Literal["listening", "reading", "writing", "speaking", "mock"]
    content_id: uuid.UUID
    mode: Literal["practice", "exam"] = "practice"
    parent_id: uuid.UUID | None = None


class AnswersIn(BaseModel):
    answers: dict


class SubmitIn(BaseModel):
    answers: dict | None = None
    time_spent_seconds: int = Field(default=0, ge=0, le=24 * 3600)


async def _own(db: AsyncSession, attempt_id: uuid.UUID, user: User, *, lock: bool = False) -> Attempt:
    q = select(Attempt).where(Attempt.id == attempt_id, Attempt.user_id == user.id)
    if lock:
        q = q.with_for_update()
    attempt = (await db.execute(q)).scalar_one_or_none()
    if attempt is None:
        raise HTTPException(404, "Попытка не найдена")
    return attempt


async def _out(db: AsyncSession, attempt: Attempt) -> dict:
    if attempt.kind == "mock":
        if attempt.status == "evaluating":
            await try_finalize_mock(db, attempt.id)
            await db.refresh(attempt)
        return attempt_out(attempt, await children_of(db, attempt.id))
    return attempt_out(attempt)


def _clean_answers(kind: str, answers: dict) -> dict:
    if kind in ("listening", "reading"):
        out = {}
        for k, v in answers.items():
            if not str(k).isdigit():
                raise HTTPException(422, "Ключи ответов должны быть номерами вопросов")
            out[str(int(k))] = str(v if v is not None else "")[:300]
        return out
    if kind == "writing":
        text = str(answers.get("text") or "")
        if len(text) > MAX_TEXT:
            raise HTTPException(422, "Текст слишком длинный")
        return {"text": text}
    raise HTTPException(422, "Ответы Speaking сохраняются через загрузку аудио")


@router.post("", status_code=201)
async def create_attempt(body: AttemptIn, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    content = await db.get(ContentItem, body.content_id)
    if content is None or content.kind != body.kind or (not content.published and user.role != "admin"):
        raise HTTPException(404, "Материал не найден")
    mode = body.mode
    if body.kind == "mock":
        if body.parent_id:
            raise HTTPException(422, "Пробный экзамен не может быть частью другого")
        mode = "exam"
    if body.parent_id:
        parent = await _own(db, body.parent_id, user)
        if parent.kind != "mock" or parent.status != "in_progress":
            raise HTTPException(409, "Пробный экзамен уже завершён")
        mock = await db.get(ContentItem, parent.content_id) if parent.content_id else None
        if mock is None:
            raise HTTPException(404, "Пробный экзамен не найден")
        ids = await mock_part_ids(db, mock)
        allowed = {"listening": [ids["listening"]], "reading": [ids["reading"]], "speaking": [ids["speaking"]],
                   "writing": [ids["writing_task1"], ids["writing_task2"]]}[body.kind]
        if content.id not in allowed:
            raise HTTPException(422, "Этот материал не входит в пробный экзамен")
        mode = "exam"
    attempt = Attempt(
        user_id=user.id, kind=body.kind, content_id=content.id, content_title=content.title, module=content.module,
        mode=mode, status="in_progress", answers={"responses": []} if body.kind == "speaking" else {}, parent_id=body.parent_id,
    )
    db.add(attempt)
    await db.commit()
    await db.refresh(attempt)
    return await _out(db, attempt)


@router.get("")
async def list_attempts(
    kind: Literal["listening", "reading", "writing", "speaking", "mock"] | None = None,
    status: Literal["in_progress", "evaluating", "completed", "failed"] | None = None,
    limit: int = 50,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    q = select(Attempt).where(Attempt.user_id == user.id)
    if kind:
        q = q.where(Attempt.kind == kind)
    if status:
        q = q.where(Attempt.status == status)
    q = q.order_by(Attempt.started_at.desc()).limit(max(1, min(limit, 500)))
    return [attempt_summary(a) for a in (await db.execute(q)).scalars()]


@router.get("/{attempt_id}")
async def get_attempt(attempt_id: uuid.UUID, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    return await _out(db, await _own(db, attempt_id, user))


@router.put("/{attempt_id}/answers")
async def save_answers(attempt_id: uuid.UUID, body: AnswersIn, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    attempt = await _own(db, attempt_id, user, lock=True)
    if attempt.status != "in_progress":
        raise HTTPException(409, "Попытка уже отправлена")
    attempt.answers = _clean_answers(attempt.kind, body.answers)
    await db.commit()
    await db.refresh(attempt)
    return await _out(db, attempt)


@router.post("/{attempt_id}/submit")
async def submit(
    attempt_id: uuid.UUID, body: SubmitIn, background: BackgroundTasks, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
):
    attempt = await _own(db, attempt_id, user, lock=True)
    if attempt.status != "in_progress":
        raise HTTPException(409, "Попытка уже отправлена")
    if attempt.kind == "mock":
        children = await children_of(db, attempt.id)
        attempt.submitted_at = datetime.now(UTC)
        if any(c.status == "evaluating" for c in children):
            attempt.status = "evaluating"
            await db.commit()
        else:
            await finalize_mock(db, attempt)
        await db.refresh(attempt)
        return await _out(db, attempt)

    if body.answers is not None and attempt.kind != "speaking":
        attempt.answers = _clean_answers(attempt.kind, body.answers)
    attempt.time_spent_seconds = body.time_spent_seconds
    attempt.submitted_at = datetime.now(UTC)
    content = await db.get(ContentItem, attempt.content_id) if attempt.content_id else None
    if content is None:
        raise HTTPException(404, "Материал попытки был удалён")

    if attempt.kind in ("listening", "reading"):
        result = score_objective(attempt.kind, content.module if content.module != "both" else attempt.module, content.data, attempt.answers or {})
        attempt.result, attempt.score, attempt.max_score, attempt.band = result, result["correct"], result["total"], result["band"]
        attempt.status = "completed"
        await db.commit()
        await db.refresh(attempt)
        return await _out(db, attempt)

    if attempt.kind == "writing" and word_count(str((attempt.answers or {}).get("text") or "")) == 0:
        raise HTTPException(422, "Напишите текст перед отправкой")
    if attempt.kind == "speaking" and not (attempt.answers or {}).get("responses"):
        raise HTTPException(422, "Нет записанных ответов")
    if not ai.is_configured():
        raise HTTPException(503, ai.status()["error"])
    limit_ai(user)
    attempt.status = "evaluating"
    attempt.error = None
    await db.commit()
    background.add_task(run_evaluation, attempt.id)
    await db.refresh(attempt)
    return await _out(db, attempt)


@router.post("/{attempt_id}/retry")
async def retry(attempt_id: uuid.UUID, background: BackgroundTasks, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    attempt = await _own(db, attempt_id, user, lock=True)
    if attempt.status != "failed" or attempt.kind not in ("writing", "speaking"):
        raise HTTPException(409, "Повторить можно только оценку, которая завершилась ошибкой")
    if not ai.is_configured():
        raise HTTPException(503, ai.status()["error"])
    limit_ai(user)
    attempt.status, attempt.error = "evaluating", None
    await db.commit()
    background.add_task(run_evaluation, attempt.id)
    await db.refresh(attempt)
    return await _out(db, attempt)




def _audio_format(data: bytes) -> str | None:
    if data[:4] == b"RIFF" and data[8:12] == b"WAVE":
        return "wav"
    if data[:3] == b"ID3" or data[:2] in (b"\xff\xfb", b"\xff\xf3", b"\xff\xf2"):
        return "mp3"
    return None


@router.post("/{attempt_id}/speaking-audio")
async def speaking_audio(
    attempt_id: uuid.UUID,
    file: UploadFile = File(...),
    part: int = Form(...),
    question_index: int = Form(...),
    duration_seconds: float = Form(...),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    attempt = await _own(db, attempt_id, user)
    if attempt.kind != "speaking":
        raise HTTPException(422, "Аудио принимается только в Speaking")
    if attempt.status != "in_progress":
        raise HTTPException(409, "Попытка уже отправлена")
    content = await db.get(ContentItem, attempt.content_id) if attempt.content_id else None
    if content is None:
        raise HTTPException(404, "Тема была удалена")
    question = speaking_questions(content.data).get((part, question_index))
    if question is None:
        raise HTTPException(422, "Такого вопроса нет в теме")
    limit_bytes = get_settings().max_speaking_audio_mb * 1024 * 1024
    data = await file.read(limit_bytes + 1)
    if len(data) > limit_bytes:
        raise HTTPException(413, f"Запись больше {get_settings().max_speaking_audio_mb} МБ")
    fmt = _audio_format(data)
    if fmt is None:
        raise HTTPException(415, "Нужен файл WAV или MP3")
    if not ai.is_configured():
        raise HTTPException(503, ai.status()["error"])
    limit_ai(user)
    duration = max(0.0, min(float(duration_seconds), 600.0))
    await db.commit()  # release the read transaction while the model works
    try:
        heard = await ai.transcribe(data, fmt, question=question, user_id=user.id)
    except ai.AIError as exc:
        raise HTTPException(502, str(exc)) from exc
    answer = {
        "part": part,
        "question_index": question_index,
        "question": question,
        "transcript": heard["transcript"],
        "duration_seconds": round(duration, 1),
        "words_per_minute": words_per_minute(heard["transcript"], duration),
        "audio_notes": heard["audio_notes"],
    }
    attempt = await _own(db, attempt_id, user, lock=True)
    if attempt.status != "in_progress":
        raise HTTPException(409, "Попытка уже отправлена")
    responses = [r for r in (attempt.answers or {}).get("responses", []) if (r["part"], r["question_index"]) != (part, question_index)]
    responses.append(answer)
    responses.sort(key=lambda r: (r["part"], r["question_index"]))
    attempt.answers = {"responses": responses}
    await db.commit()
    return answer
