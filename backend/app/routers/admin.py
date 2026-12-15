import uuid
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Literal

from fastapi import APIRouter, Body, Depends, File, HTTPException, Response, UploadFile
from fastapi.exceptions import RequestValidationError
from pydantic import BaseModel, ConfigDict, Field, ValidationError
from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm.attributes import flag_modified

from ..config import get_settings
from ..content_schema import DATA_MODELS, SLUG_RE, ContentDocument
from ..db import get_db
from ..models import AIUsage, Attempt, ContentItem, User, utcnow
from ..security import require_admin
from ..serializers import iso, user_out

router = APIRouter(prefix="/api/admin", tags=["admin"])
KINDS = ("listening", "reading", "writing", "speaking", "mock")
AUDIO_EXT = {".mp3", ".wav", ".ogg", ".m4a"}


class ContentMeta(BaseModel):
    model_config = ConfigDict(extra="forbid")
    kind: Literal["listening", "reading", "writing", "speaking", "mock"]
    slug: str = Field(pattern=SLUG_RE, max_length=120)
    title: str = Field(min_length=1, max_length=200)
    module: Literal["academic", "general", "both"] = "both"
    published: bool = True


class UserPatch(BaseModel):
    role: Literal["user", "admin"] | None = None
    is_active: bool | None = None


def content_out(c: ContentItem) -> dict:
    return {"id": str(c.id), "kind": c.kind, "slug": c.slug, "title": c.title, "module": c.module, "published": c.published,
            "data": c.data, "created_at": iso(c.created_at), "updated_at": iso(c.updated_at)}


async def _admin_user_out(db: AsyncSession, u: User) -> dict:
    count = await db.scalar(select(func.count()).select_from(Attempt).where(Attempt.user_id == u.id)) or 0
    return {**user_out(u), "is_active": u.is_active, "attempts_count": count, "last_activity": iso(u.last_activity_at)}


@router.get("/stats")
async def stats(_: User = Depends(require_admin), db: AsyncSession = Depends(get_db)):
    now = datetime.now(UTC)
    week = now - timedelta(days=7)
    by_kind = dict((await db.execute(select(Attempt.kind, func.count()).group_by(Attempt.kind))).all())
    content = dict((await db.execute(select(ContentItem.kind, func.count()).group_by(ContentItem.kind))).all())
    start = (now - timedelta(days=13)).date()
    users = (await db.execute(select(User.created_at).where(User.created_at >= datetime.combine(start, datetime.min.time(), UTC)))).scalars()
    per_day: dict[str, int] = {}
    for created in users:
        key = created.astimezone(UTC).date().isoformat()
        per_day[key] = per_day.get(key, 0) + 1
    return {
        "users": await db.scalar(select(func.count()).select_from(User)) or 0,
        "active_users_7d": await db.scalar(select(func.count()).select_from(User).where(User.last_activity_at >= week)) or 0,
        "attempts_total": sum(by_kind.values()),
        "attempts_by_kind": {k: by_kind.get(k, 0) for k in KINDS},
        "ai_requests_7d": await db.scalar(select(func.count()).select_from(AIUsage).where(AIUsage.created_at >= week)) or 0,
        "ai_errors_7d": await db.scalar(select(func.count()).select_from(AIUsage).where(AIUsage.created_at >= week, AIUsage.status == "error")) or 0,
        "content_counts": {k: content.get(k, 0) for k in KINDS},
        "signups_by_day": [{"date": (start + timedelta(days=i)).isoformat(), "count": per_day.get((start + timedelta(days=i)).isoformat(), 0)} for i in range(14)],
    }


@router.get("/users")
async def users(q: str | None = None, _: User = Depends(require_admin), db: AsyncSession = Depends(get_db)):
    stmt = select(User).order_by(User.created_at.desc()).limit(500)
    if q:
        like = f"%{q.strip().lower()}%"
        stmt = stmt.where(or_(func.lower(User.email).like(like), func.lower(User.name).like(like)))
    return [await _admin_user_out(db, u) for u in (await db.execute(stmt)).scalars()]


@router.patch("/users/{user_id}")
async def patch_user(user_id: uuid.UUID, body: UserPatch, admin: User = Depends(require_admin), db: AsyncSession = Depends(get_db)):
    user = await db.get(User, user_id)
    if user is None:
        raise HTTPException(404, "Пользователь не найден")
    if user.id == admin.id and (body.role == "user" or body.is_active is False):
        raise HTTPException(409, "Нельзя снять права или отключить собственный аккаунт")
    if body.role is not None:
        user.role = body.role
    if body.is_active is not None:
        user.is_active = body.is_active
    await db.commit()
    await db.refresh(user)
    return await _admin_user_out(db, user)


@router.get("/content")
async def list_content(kind: Literal["listening", "reading", "writing", "speaking", "mock"] | None = None, _: User = Depends(require_admin), db: AsyncSession = Depends(get_db)):
    stmt = select(ContentItem).order_by(ContentItem.kind, ContentItem.title)
    if kind:
        stmt = stmt.where(ContentItem.kind == kind)
    return [content_out(c) for c in (await db.execute(stmt)).scalars()]


def _validate(body: dict) -> ContentDocument:
    """Validate an admin body; errors come back as a FastAPI-style 422 list with precise locations."""
    if not isinstance(body, dict):
        raise RequestValidationError([{"loc": ["body"], "msg": "Ожидается JSON-объект", "type": "type_error"}])
    meta = {k: v for k, v in body.items() if k != "data"}
    errors = []
    try:
        ContentMeta.model_validate(meta)
    except ValidationError as exc:
        errors += [{"loc": ["body", *e["loc"]], "msg": e["msg"], "type": e["type"]} for e in exc.errors()]
    data = body.get("data")
    kind = body.get("kind")
    if kind in DATA_MODELS:
        if not isinstance(data, dict):
            errors.append({"loc": ["body", "data"], "msg": "data должен быть объектом", "type": "dict_type"})
        else:
            try:
                DATA_MODELS[kind].model_validate(data)
            except ValidationError as exc:
                errors += [{"loc": ["body", "data", *e["loc"]], "msg": e["msg"], "type": e["type"]} for e in exc.errors()]
    if errors:
        raise RequestValidationError(errors)
    try:
        return ContentDocument.model_validate(body)
    except ValidationError as exc:
        raise RequestValidationError([{"loc": ["body", *e["loc"]], "msg": e["msg"], "type": e["type"]} for e in exc.errors()]) from exc


async def _check_mock_refs(db: AsyncSession, doc: ContentDocument) -> None:
    if doc.kind != "mock":
        return
    expected = {"listening": "listening", "reading": "reading", "writing_task1": "writing", "writing_task2": "writing", "speaking": "speaking"}
    errors = []
    for key, kind in expected.items():
        item = (await db.execute(select(ContentItem).where(ContentItem.slug == doc.data[key]))).scalar_one_or_none()
        if item is None or item.kind != kind:
            errors.append({"loc": ["body", "data", key], "msg": f"Нет материала {kind} со slug «{doc.data[key]}»", "type": "value_error"})
        elif key.startswith("writing_task") and item.data.get("task_type") != int(key[-1]):
            errors.append({"loc": ["body", "data", key], "msg": f"Материал должен быть Writing Task {key[-1]}", "type": "value_error"})
    if errors:
        raise RequestValidationError(errors)


@router.post("/content", status_code=201)
async def create_content(body: dict = Body(...), _: User = Depends(require_admin), db: AsyncSession = Depends(get_db)):
    doc = _validate(body)
    await _check_mock_refs(db, doc)
    if (await db.execute(select(ContentItem).where(ContentItem.slug == doc.slug))).scalar_one_or_none():
        raise RequestValidationError([{"loc": ["body", "slug"], "msg": "Такой slug уже занят", "type": "value_error"}])
    item = ContentItem(kind=doc.kind, slug=doc.slug, title=doc.title, module=doc.module, published=doc.published, data=doc.data)
    db.add(item)
    await db.commit()
    await db.refresh(item)
    return content_out(item)


@router.put("/content/{content_id}")
async def update_content(content_id: uuid.UUID, body: dict = Body(...), _: User = Depends(require_admin), db: AsyncSession = Depends(get_db)):
    item = await db.get(ContentItem, content_id)
    if item is None:
        raise HTTPException(404, "Материал не найден")
    doc = _validate(body)
    await _check_mock_refs(db, doc)
    if doc.kind != item.kind:
        raise RequestValidationError([{"loc": ["body", "kind"], "msg": "Тип материала изменить нельзя", "type": "value_error"}])
    clash = (await db.execute(select(ContentItem).where(ContentItem.slug == doc.slug, ContentItem.id != item.id))).scalar_one_or_none()
    if clash:
        raise RequestValidationError([{"loc": ["body", "slug"], "msg": "Такой slug уже занят", "type": "value_error"}])
    item.slug, item.title, item.module, item.published, item.data = doc.slug, doc.title, doc.module, doc.published, doc.data
    item.updated_at = utcnow()
    await db.commit()
    await db.refresh(item)
    return content_out(item)


@router.delete("/content/{content_id}", status_code=204)
async def delete_content(content_id: uuid.UUID, _: User = Depends(require_admin), db: AsyncSession = Depends(get_db)):
    item = await db.get(ContentItem, content_id)
    if item is None:
        raise HTTPException(404, "Материал не найден")
    await db.delete(item)
    await db.commit()
    return Response(status_code=204)


def media_dir() -> Path:
    path = Path(get_settings().media_dir).resolve()
    path.mkdir(parents=True, exist_ok=True)
    return path


@router.post("/content/{content_id}/audio")
async def upload_audio(content_id: uuid.UUID, section: int, file: UploadFile = File(...), _: User = Depends(require_admin), db: AsyncSession = Depends(get_db)):
    item = await db.get(ContentItem, content_id)
    if item is None or item.kind != "listening":
        raise HTTPException(404, "Тест Listening не найден")
    sections = item.data.get("sections", [])
    if not 1 <= section <= len(sections):
        raise HTTPException(422, f"В тесте нет части {section}")
    ext = Path(file.filename or "").suffix.lower()
    if ext not in AUDIO_EXT:
        raise HTTPException(415, "Поддерживаются MP3, WAV, OGG и M4A")
    limit = get_settings().max_media_upload_mb * 1024 * 1024
    data = await file.read(limit + 1)
    if len(data) > limit:
        raise HTTPException(413, f"Файл больше {get_settings().max_media_upload_mb} МБ")
    if not data:
        raise HTTPException(422, "Пустой файл")
    name = f"{uuid.uuid4().hex}{ext}"
    (media_dir() / name).write_bytes(data)
    sections[section - 1]["audio_url"] = f"/api/media/{name}"
    flag_modified(item, "data")
    item.updated_at = utcnow()
    await db.commit()
    await db.refresh(item)
    return content_out(item)


@router.get("/ai-usage")
async def ai_usage(limit: int = 100, _: User = Depends(require_admin), db: AsyncSession = Depends(get_db)):
    stmt = (
        select(AIUsage, User.email).outerjoin(User, User.id == AIUsage.user_id).order_by(AIUsage.created_at.desc()).limit(max(1, min(limit, 1000)))
    )
    return [
        {"id": str(u.id), "user_email": email, "feature": u.feature, "model": u.model, "status": u.status, "prompt_tokens": u.prompt_tokens,
         "completion_tokens": u.completion_tokens, "latency_ms": u.latency_ms, "error": u.error, "created_at": iso(u.created_at)}
        for u, email in (await db.execute(stmt)).all()
    ]
