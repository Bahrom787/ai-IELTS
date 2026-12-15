"""Content catalogue: seeding from JSON files, public (answer-free) views and summaries."""

from __future__ import annotations

import copy
import json
import logging
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from ..content_schema import ContentDocument, question_count
from ..models import ContentItem

log = logging.getLogger(__name__)
CONTENT_DIR = Path(__file__).resolve().parent.parent / "content"
KINDS = ("listening", "reading", "writing", "speaking", "mock")
SPEAKING_MINUTES = 14
MOCK_MINUTES = 165  # 30 + 60 + 60 + ~14, plus transfer time


def load_documents(directory: Path = CONTENT_DIR) -> list[ContentDocument]:
    docs = []
    for path in sorted(directory.glob("*/*.json")):
        docs.append(ContentDocument.model_validate(json.loads(path.read_text(encoding="utf-8"))))
    return docs


async def seed(db: AsyncSession, *, force: bool = False, directory: Path = CONTENT_DIR) -> dict:
    """Insert content files whose slug is not in the database. With force, overwrite existing ones."""
    created = updated = 0
    existing = {c.slug: c for c in (await db.execute(select(ContentItem))).scalars()}
    for doc in load_documents(directory):
        item = existing.get(doc.slug)
        if item is None:
            db.add(ContentItem(kind=doc.kind, slug=doc.slug, title=doc.title, module=doc.module, published=doc.published, data=doc.data))
            created += 1
        elif force:
            item.kind, item.title, item.module, item.published = doc.kind, doc.title, doc.module, doc.published
            # keep audio uploaded by an admin
            data = copy.deepcopy(doc.data)
            if doc.kind == "listening":
                old = {s["number"]: s.get("audio_url") for s in (item.data or {}).get("sections", [])}
                for s in data["sections"]:
                    if not s.get("audio_url") and old.get(s["number"]):
                        s["audio_url"] = old[s["number"]]
            item.data = data
            updated += 1
    await db.commit()
    return {"created": created, "updated": updated}


def _strip_groups(groups: list[dict]) -> list[dict]:
    out = []
    for g in groups:
        g = copy.deepcopy(g)
        for q in g["questions"]:
            q.pop("answer", None)
            q.pop("explanation", None)
        out.append(g)
    return out


def duration_minutes(item: ContentItem) -> int:
    d = item.data or {}
    if item.kind in ("listening", "reading"):
        return int(d.get("duration_minutes") or (30 if item.kind == "listening" else 60))
    if item.kind == "writing":
        return int(d.get("time_minutes") or 0)
    if item.kind == "speaking":
        return SPEAKING_MINUTES
    return MOCK_MINUTES


def summary(item: ContentItem) -> dict:
    d = item.data or {}
    return {
        "id": str(item.id),
        "kind": item.kind,
        "slug": item.slug,
        "title": item.title,
        "module": item.module,
        "description": d.get("description") or "",
        "difficulty": d.get("difficulty") or "medium",
        "question_count": question_count(item.kind, d) if item.kind in ("listening", "reading") else 0,
        "duration_minutes": duration_minutes(item),
        "task_type": d.get("task_type") if item.kind == "writing" else None,
    }


def _base(item: ContentItem) -> dict:
    s = summary(item)
    return {k: s[k] for k in ("id", "kind", "slug", "title", "module", "description", "difficulty", "duration_minutes")}


async def public_view(db: AsyncSession, item: ContentItem) -> dict:
    """The content as the student sees it: no answers or explanations."""
    d = item.data or {}
    out = _base(item)
    if item.kind == "listening":
        out["question_count"] = question_count("listening", d)
        out["sections"] = [{**{k: v for k, v in s.items() if k != "question_groups"}, "question_groups": _strip_groups(s["question_groups"])} for s in d["sections"]]
    elif item.kind == "reading":
        out["question_count"] = question_count("reading", d)
        out["passages"] = [{**{k: v for k, v in p.items() if k != "question_groups"}, "question_groups": _strip_groups(p["question_groups"])} for p in d["passages"]]
    elif item.kind == "writing":
        for k in ("task_type", "prompt", "instructions", "min_words", "time_minutes", "visual", "bullets"):
            out[k] = d.get(k)
        out["bullets"] = d.get("bullets") or []
    elif item.kind == "speaking":
        for k in ("part1", "part2", "part3"):
            out[k] = d[k]
    elif item.kind == "mock":
        out["parts"] = await mock_parts(db, d)
    return out


async def by_slug(db: AsyncSession, slug: str) -> ContentItem | None:
    return (await db.execute(select(ContentItem).where(ContentItem.slug == slug))).scalar_one_or_none()


MOCK_PARTS = ("listening", "reading", "writing_task1", "writing_task2", "speaking")


async def mock_parts(db: AsyncSession, data: dict) -> dict:
    parts = {}
    for key in MOCK_PARTS:
        item = await by_slug(db, data[key])
        parts[key] = {"id": str(item.id), "title": item.title} if item else None
    return parts
