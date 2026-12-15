import json
import uuid

from fastapi import APIRouter, Depends, HTTPException, Response
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from ..db import SessionLocal, get_db
from ..models import Conversation, Message, User, utcnow
from ..security import get_current_user, limit_ai
from ..serializers import iso
from ..services import ai

router = APIRouter(prefix="/api/tutor", tags=["tutor"])
DEFAULT_TITLE = "Новый диалог"
HISTORY = 20

SYSTEM_PROMPT = """You are "AI IELTS Teacher", a friendly, expert English teacher who prepares students for IELTS
(Academic and General Training) on a self-study platform.
- Reply in the language the student writes in (most students write in Russian); quote English examples in English.
- Explain grammar, vocabulary, collocations and exam strategy clearly, with short examples. Use Markdown
  (short paragraphs, lists, **bold** for key points). Keep answers focused; offer a short exercise when useful.
- When correcting the student's English, show the corrected version and explain each change briefly.
- You may estimate a level for a text, but always say it is an unofficial estimate, not an official IELTS score.
- Do not reproduce copyrighted official IELTS/Cambridge test material; write your own examples instead.
- Stay on English learning and IELTS. Politely decline unrelated tasks.
Student profile: {profile}"""


class ConversationIn(BaseModel):
    title: str | None = Field(default=None, max_length=200)


class MessageIn(BaseModel):
    content: str = Field(min_length=1, max_length=8000)


def conv_summary(c: Conversation) -> dict:
    return {"id": str(c.id), "title": c.title, "updated_at": iso(c.updated_at)}


async def _own(db: AsyncSession, conv_id: uuid.UUID, user: User) -> Conversation:
    conv = await db.get(Conversation, conv_id)
    if conv is None or conv.user_id != user.id:
        raise HTTPException(404, "Диалог не найден")
    return conv


@router.get("/conversations")
async def list_conversations(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    q = select(Conversation).where(Conversation.user_id == user.id).order_by(Conversation.updated_at.desc())
    return [conv_summary(c) for c in (await db.execute(q)).scalars()]


@router.post("/conversations", status_code=201)
async def create_conversation(body: ConversationIn, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    conv = Conversation(user_id=user.id, title=(body.title or "").strip()[:200] or DEFAULT_TITLE)
    db.add(conv)
    await db.commit()
    await db.refresh(conv)
    return conv_summary(conv)


@router.get("/conversations/{conv_id}")
async def get_conversation(conv_id: uuid.UUID, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    conv = await _own(db, conv_id, user)
    msgs = (await db.execute(select(Message).where(Message.conversation_id == conv.id).order_by(Message.created_at))).scalars()
    return {**conv_summary(conv), "messages": [{"id": str(m.id), "role": m.role, "content": m.content, "created_at": iso(m.created_at)} for m in msgs]}


@router.delete("/conversations/{conv_id}", status_code=204)
async def delete_conversation(conv_id: uuid.UUID, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    await db.delete(await _own(db, conv_id, user))
    await db.commit()
    return Response(status_code=204)


def _sse(event: str, data: dict) -> str:
    return f"event: {event}\ndata: {json.dumps(data, ensure_ascii=False)}\n\n"


def _profile(user: User) -> str:
    parts = [f"name {user.name}", f"module {user.exam_type}"]
    if user.target_band:
        parts.append(f"target band {user.target_band:g}")
    if user.native_language:
        parts.append(f"native language {user.native_language}")
    return ", ".join(parts)


@router.post("/conversations/{conv_id}/messages")
async def send_message(conv_id: uuid.UUID, body: MessageIn, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    conv = await _own(db, conv_id, user)
    if not ai.is_configured():
        raise HTTPException(503, ai.status()["error"])
    limit_ai(user)
    content = body.content.strip()
    if not content:
        raise HTTPException(422, "Пустое сообщение")
    db.add(Message(conversation_id=conv.id, role="user", content=content))
    if conv.title == DEFAULT_TITLE:
        conv.title = (content[:48] + ("…" if len(content) > 48 else "")).replace("\n", " ")
    conv.updated_at = utcnow()
    await db.commit()
    history = list((await db.execute(
        select(Message).where(Message.conversation_id == conv.id).order_by(Message.created_at.desc()).limit(HISTORY)
    )).scalars())[::-1]
    messages = [{"role": "system", "content": SYSTEM_PROMPT.format(profile=_profile(user))}] + [{"role": m.role, "content": m.content} for m in history]
    conv_id, title, user_id = conv.id, conv.title, user.id

    async def events():
        parts: list[str] = []
        try:
            async for delta in ai.stream(messages, feature="tutor", user_id=user_id):
                parts.append(delta)
                yield _sse("delta", {"text": delta})
        except ai.AIError as exc:
            yield _sse("error", {"detail": str(exc)})
            return
        text = "".join(parts).strip()
        if not text:
            yield _sse("error", {"detail": "Модель вернула пустой ответ. Попробуйте ещё раз."})
            return
        async with SessionLocal() as s:
            msg = Message(conversation_id=conv_id, role="assistant", content=text)
            s.add(msg)
            c = await s.get(Conversation, conv_id)
            if c:
                c.updated_at = utcnow()
            await s.commit()
            yield _sse("done", {"message_id": str(msg.id), "title": title})

    return StreamingResponse(events(), media_type="text/event-stream", headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})
