from datetime import date
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm.attributes import flag_modified

from ..db import get_db
from ..models import Attempt, StudyPlan, User
from ..security import get_current_user, limit_ai
from ..serializers import iso
from ..services import ai, planner

router = APIRouter(prefix="/api/study-plan", tags=["study-plan"])


class GenerateIn(BaseModel):
    target_band: float = Field(ge=4, le=9)
    exam_date: date | None = None
    exam_type: Literal["academic", "general"] = "academic"
    hours_per_week: float = Field(ge=1, le=60)
    focus_skills: list[Literal["listening", "reading", "writing", "speaking"]] = []
    use_ai: bool = False


class TaskPatch(BaseModel):
    done: bool


def plan_out(p: StudyPlan) -> dict:
    d = p.data or {}
    return {
        "id": str(p.id), "source": p.source, "created_at": iso(p.created_at), "model": p.model,
        "target_band": d.get("target_band"), "exam_date": d.get("exam_date"), "exam_type": d.get("exam_type"),
        "hours_per_week": d.get("hours_per_week"), "summary": d.get("summary", ""), "weeks": d.get("weeks", []), "tips": d.get("tips", []),
    }


async def _current(db: AsyncSession, user: User) -> StudyPlan | None:
    return (await db.execute(select(StudyPlan).where(StudyPlan.user_id == user.id))).scalar_one_or_none()


async def _latest_bands(db: AsyncSession, user: User) -> dict:
    rows = (await db.execute(
        select(Attempt).where(Attempt.user_id == user.id, Attempt.status == "completed", Attempt.band.is_not(None)).order_by(Attempt.started_at)
    )).scalars()
    return {a.kind: a.band for a in rows if a.kind in planner.SKILLS}


@router.get("")
async def get_plan(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    plan = await _current(db, user)
    return plan_out(plan) if plan else None


@router.post("/generate")
async def generate(body: GenerateIn, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    bands = await _latest_bands(db, user)
    target = round(body.target_band * 2) / 2
    params = dict(target_band=target, exam_date=body.exam_date, exam_type=body.exam_type, hours_per_week=body.hours_per_week,
                  focus_skills=list(body.focus_skills), skill_bands=bands)
    if body.use_ai:
        if not ai.is_configured():
            raise HTTPException(503, ai.status()["error"])
        limit_ai(user)
        try:
            data, source = await planner.ai_plan(user_id=user.id, native_language=user.native_language, **params)
        except ai.AIError as exc:
            raise HTTPException(502, str(exc)) from exc
    else:
        data, source = planner.rule_plan(**params), "rule"
    data.update(target_band=target, exam_date=iso(body.exam_date), exam_type=body.exam_type, hours_per_week=body.hours_per_week)
    model = data.pop("model", None)
    plan = await _current(db, user)
    if plan is None:
        plan = StudyPlan(user_id=user.id, source=source, model=model, data=data)
        db.add(plan)
    else:
        from ..models import utcnow

        plan.source, plan.model, plan.data, plan.created_at = source, model, data, utcnow()
    # keep the profile in step with the plan
    user.target_band, user.exam_type = target, body.exam_type
    if body.exam_date:
        user.exam_date = body.exam_date
    await db.commit()
    await db.refresh(plan)
    return plan_out(plan)


@router.patch("/tasks/{task_id}")
async def set_task(task_id: str, body: TaskPatch, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    plan = await _current(db, user)
    if plan is None:
        raise HTTPException(404, "План не найден")
    data = plan.data
    for week in data.get("weeks", []):
        for task in week.get("tasks", []):
            if task["id"] == task_id:
                task["done"] = body.done
                plan.data = data
                flag_modified(plan, "data")
                await db.commit()
                await db.refresh(plan)
                return plan_out(plan)
    raise HTTPException(404, "Задача не найдена")
