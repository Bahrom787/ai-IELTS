import uuid
from datetime import UTC, datetime
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, Field
from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from ..db import get_db
from ..models import User, VocabItem
from ..security import get_current_user, limit_ai
from ..serializers import vocab_out
from ..services import ai, srs

router = APIRouter(prefix="/api", tags=["vocabulary"])


class VocabIn(BaseModel):
    word: str = Field(min_length=1, max_length=120)
    definition: str = Field(default="", max_length=2000)
    example: str = Field(default="", max_length=2000)
    translation: str = Field(default="", max_length=300)
    part_of_speech: str = Field(default="", max_length=40)
    notes: str = Field(default="", max_length=4000)
    tags: list[str] = Field(default_factory=list, max_length=20)
    source: str = Field(default="manual", max_length=200)


class VocabPatch(BaseModel):
    word: str | None = Field(default=None, min_length=1, max_length=120)
    definition: str | None = Field(default=None, max_length=2000)
    example: str | None = Field(default=None, max_length=2000)
    translation: str | None = Field(default=None, max_length=300)
    part_of_speech: str | None = Field(default=None, max_length=40)
    notes: str | None = Field(default=None, max_length=4000)
    tags: list[str] | None = Field(default=None, max_length=20)
    source: str | None = Field(default=None, max_length=200)


class ExplainIn(BaseModel):
    word: str = Field(min_length=1, max_length=120)
    context: str | None = Field(default=None, max_length=1000)


class ReviewIn(BaseModel):
    grade: Literal["again", "hard", "good", "easy"]


def _tags(tags: list[str]) -> list[str]:
    seen = []
    for t in tags:
        t = t.strip().lower()[:40]
        if t and t not in seen:
            seen.append(t)
    return seen


async def _own(db: AsyncSession, item_id: uuid.UUID, user: User) -> VocabItem:
    item = await db.get(VocabItem, item_id)
    if item is None or item.user_id != user.id:
        raise HTTPException(404, "Слово не найдено")
    return item


@router.get("/vocabulary")
async def list_vocab(q: str | None = None, tag: str | None = None, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    stmt = select(VocabItem).where(VocabItem.user_id == user.id)
    if q:
        like = f"%{q.strip().lower()}%"
        stmt = stmt.where(or_(func.lower(VocabItem.word).like(like), func.lower(VocabItem.definition).like(like), func.lower(VocabItem.translation).like(like)))
    items = list((await db.execute(stmt.order_by(VocabItem.created_at.desc()))).scalars())
    if tag:
        items = [i for i in items if tag.strip().lower() in (i.tags or [])]
    return [vocab_out(i) for i in items]


@router.post("/vocabulary", status_code=201)
async def add_vocab(body: VocabIn, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    word = body.word.strip()
    dup = (await db.execute(select(VocabItem).where(VocabItem.user_id == user.id, func.lower(VocabItem.word) == word.lower()))).scalar_one_or_none()
    if dup:
        raise HTTPException(409, f"Слово «{word}» уже есть в словаре")
    data = body.model_dump()
    data.update(word=word, tags=_tags(body.tags))
    item = VocabItem(user_id=user.id, **data)
    db.add(item)
    await db.commit()
    await db.refresh(item)
    return vocab_out(item)


@router.patch("/vocabulary/{item_id}")
async def edit_vocab(item_id: uuid.UUID, body: VocabPatch, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    item = await _own(db, item_id, user)
    for key, value in body.model_dump(exclude_unset=True).items():
        if value is None:
            continue
        if key == "tags":
            value = _tags(value)
        if key == "word":
            value = value.strip()
        setattr(item, key, value)
    await db.commit()
    await db.refresh(item)
    return vocab_out(item)


@router.delete("/vocabulary/{item_id}", status_code=204)
async def delete_vocab(item_id: uuid.UUID, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    await db.delete(await _own(db, item_id, user))
    await db.commit()
    return Response(status_code=204)


@router.post("/vocabulary/explain")
async def explain(body: ExplainIn, user: User = Depends(get_current_user)):
    if not ai.is_configured():
        raise HTTPException(503, ai.status()["error"])
    limit_ai(user)
    lang = user.native_language
    system = (
        "You are an English vocabulary coach for IELTS candidates. Explain the given word or phrase "
        "(in the sense used in the context, if one is given). Return ONLY JSON: "
        '{"word": "...", "definition": "clear learner-friendly definition in English", "part_of_speech": "...", '
        '"example": "one natural example sentence", "synonyms": ["..."], "collocations": ["..."], '
        f'"translation": "{"translation into " + lang if lang else "empty string"}", '
        '"ielts_tip": "one short tip in Russian on using it in IELTS Writing/Speaking (register, common mistakes)"}'
    )
    user_msg = f"Word: {body.word.strip()}" + (f"\nContext: {body.context.strip()}" if body.context else "")
    try:
        data = await ai.complete_json(
            [{"role": "system", "content": system}, {"role": "user", "content": user_msg}], feature="explain", user_id=user.id, temperature=0.2, max_tokens=800
        )
    except ai.AIError as exc:
        raise HTTPException(502, str(exc)) from exc

    def lst(v):
        return [str(x).strip() for x in v if str(x).strip()][:8] if isinstance(v, list) else []

    return {
        "word": str(data.get("word") or body.word).strip(),
        "definition": str(data.get("definition") or "").strip(),
        "part_of_speech": str(data.get("part_of_speech") or "").strip(),
        "example": str(data.get("example") or "").strip(),
        "synonyms": lst(data.get("synonyms")),
        "collocations": lst(data.get("collocations")),
        "translation": str(data.get("translation") or "").strip() if lang else "",
        "ielts_tip": str(data.get("ielts_tip") or "").strip(),
    }


@router.get("/flashcards/due")
async def due_cards(limit: int = 20, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    stmt = (
        select(VocabItem)
        .where(VocabItem.user_id == user.id, VocabItem.due_at <= datetime.now(UTC))
        .order_by(VocabItem.due_at)
        .limit(max(1, min(limit, 100)))
    )
    return [vocab_out(i) for i in (await db.execute(stmt)).scalars()]


@router.post("/flashcards/{item_id}/review")
async def review(item_id: uuid.UUID, body: ReviewIn, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    item = await _own(db, item_id, user)
    now = datetime.now(UTC)
    item.ease, item.interval_days, item.repetitions, item.due_at = srs.review(item.ease, item.interval_days, item.repetitions, body.grade, now)
    item.last_reviewed_at = now
    await db.commit()
    await db.refresh(item)
    return vocab_out(item)
