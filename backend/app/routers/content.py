import uuid
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from ..db import get_db
from ..models import ContentItem, User
from ..security import get_current_user
from ..services import ai
from ..services.content import public_view, summary

router = APIRouter(prefix="/api", tags=["content"])
Kind = Literal["listening", "reading", "writing", "speaking", "mock"]


@router.get("/ai/status")
async def ai_status(_: User = Depends(get_current_user)):
    return ai.status()


@router.get("/content/{kind}")
async def list_content(
    kind: Kind,
    module: Literal["academic", "general"] | None = None,
    task_type: int | None = Query(default=None, ge=1, le=2),
    _: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    q = select(ContentItem).where(ContentItem.kind == kind, ContentItem.published.is_(True))
    if module:
        q = q.where(ContentItem.module.in_([module, "both"]))
    items = (await db.execute(q.order_by(ContentItem.title))).scalars().all()
    out = [summary(i) for i in items]
    if task_type is not None:
        out = [s for s in out if s["task_type"] == task_type]
    return out


async def get_published(db: AsyncSession, kind: str, content_id: uuid.UUID, user: User) -> ContentItem:
    item = await db.get(ContentItem, content_id)
    if item is None or item.kind != kind or (not item.published and user.role != "admin"):
        raise HTTPException(404, "Материал не найден")
    return item


@router.get("/content/{kind}/{content_id}")
async def get_content(kind: Kind, content_id: uuid.UUID, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    item = await get_published(db, kind, content_id, user)
    return await public_view(db, item)
