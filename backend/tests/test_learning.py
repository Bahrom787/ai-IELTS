import uuid
from datetime import UTC, datetime, timedelta

from sqlalchemy import update

from app.db import SessionLocal
from app.models import Attempt

from .conftest import first, parse_sse


async def test_vocabulary_crud_and_search(client, other):
    r = await client.post("/api/vocabulary", json={"word": " mitigate ", "definition": "make less severe", "tags": ["Writing", "writing", " env "]})
    assert r.status_code == 201
    item = r.json()
    assert item["word"] == "mitigate" and item["tags"] == ["writing", "env"] and item["mastered"] is False
    assert (await client.post("/api/vocabulary", json={"word": "Mitigate"})).status_code == 409
    await client.post("/api/vocabulary", json={"word": "abundant", "translation": "обильный"})
    assert [i["word"] for i in (await client.get("/api/vocabulary", params={"q": "обиль"})).json()] == ["abundant"]
    assert [i["word"] for i in (await client.get("/api/vocabulary", params={"tag": "env"})).json()] == ["mitigate"]
    patched = (await client.patch(f"/api/vocabulary/{item['id']}", json={"notes": "formal"})).json()
    assert patched["notes"] == "formal" and patched["definition"] == "make less severe"
    assert (await other.patch(f"/api/vocabulary/{item['id']}", json={"notes": "x"})).status_code == 404
    assert (await client.delete(f"/api/vocabulary/{item['id']}")).status_code == 204
    assert len((await client.get("/api/vocabulary")).json()) == 1


async def test_flashcards_review(client):
    item = (await client.post("/api/vocabulary", json={"word": "scarce"})).json()
    due = (await client.get("/api/flashcards/due")).json()
    assert [d["id"] for d in due] == [item["id"]]
    r = (await client.post(f"/api/flashcards/{item['id']}/review", json={"grade": "good"})).json()
    assert r["interval_days"] == 1 and r["repetitions"] == 1
    assert (await client.get("/api/flashcards/due")).json() == []
    assert (await client.post(f"/api/flashcards/{item['id']}/review", json={"grade": "meh"})).status_code == 422


async def test_explain_word(client, fake_ai):
    await client.patch("/api/auth/me", json={"native_language": "Russian"})
    r = await client.post("/api/vocabulary/explain", json={"word": "mitigate", "context": "to mitigate noise"})
    assert r.status_code == 200
    body = r.json()
    assert body["definition"] and body["translation"] == "смягчать" and body["synonyms"] == ["reduce"]
    fake_ai.fail_status = 500
    assert (await client.post("/api/vocabulary/explain", json={"word": "x"})).status_code == 502


async def test_progress_summary(client, content):
    empty = (await client.get("/api/progress/summary")).json()
    assert empty["overall_estimate"] is None and len(empty["activity"]) == 30 and len(empty["weak_areas"]) == 4
    await client.patch("/api/auth/me", json={"target_band": 8})
    test = await first(client, "listening")
    a = (await client.post("/api/attempts", json={"kind": "listening", "content_id": test["id"]})).json()
    await client.post(f"/api/attempts/{a['id']}/submit", json={"answers": {"1": "x"}, "time_spent_seconds": 1800})
    await client.post("/api/vocabulary", json={"word": "scarce"})
    p = (await client.get("/api/progress/summary")).json()
    assert p["skills"]["listening"]["attempts"] == 1 and p["skills"]["listening"]["latest_band"] is not None
    assert p["overall_estimate"] == p["skills"]["listening"]["latest_band"]
    assert p["study_minutes"] == 30 and p["study_days"] == 1 and p["total_attempts"] == 1
    assert p["timeline"][0]["attempt_id"] == a["id"] and p["activity"][-1]["attempts"] == 1
    assert p["vocabulary"] == {"total": 1, "due": 1, "mastered": 0}
    assert any(w["skill"] == "listening" and "цель 8" in w["note"] for w in p["weak_areas"])



async def test_study_days_do_not_drop_after_a_break(client, content):
    """Days of practice are a plain total: there is no streak that a missed day resets."""
    test = await first(client, "listening")
    for days_ago in (20, 19, 5):
        a = (await client.post("/api/attempts", json={"kind": "listening", "content_id": test["id"]})).json()
        await client.post(f"/api/attempts/{a['id']}/submit", json={"answers": {"1": "x"}, "time_spent_seconds": 600})
        async with SessionLocal() as db:
            await db.execute(update(Attempt).where(Attempt.id == uuid.UUID(a["id"])).values(
                submitted_at=datetime.now(UTC) - timedelta(days=days_ago)))
            await db.commit()
    p = (await client.get("/api/progress/summary")).json()
    assert p["study_days"] == 3 and "streak_days" not in p
    assert [d["attempts"] for d in p["activity"]].count(1) == 3

async def test_rule_study_plan(client):
    assert (await client.get("/api/study-plan")).json() is None
    r = await client.post("/api/study-plan/generate", json={"target_band": 7, "exam_date": None, "exam_type": "academic",
                                                            "hours_per_week": 6, "focus_skills": ["writing"], "use_ai": False})
    assert r.status_code == 200, r.text
    plan = r.json()
    assert plan["source"] == "rule" and len(plan["weeks"]) == 4 and plan["model"] is None
    tasks = [t for w in plan["weeks"] for t in w["tasks"]]
    assert all(t["link"] and t["minutes"] > 0 and 1 <= t["day"] <= 7 for t in tasks)
    assert sum(t["skill"] == "writing" for t in plan["weeks"][0]["tasks"]) >= 2
    tid = tasks[0]["id"]
    done = (await client.patch(f"/api/study-plan/tasks/{tid}", json={"done": True})).json()
    assert [t for w in done["weeks"] for t in w["tasks"] if t["id"] == tid][0]["done"] is True
    assert (await client.get("/api/study-plan")).json()["id"] == plan["id"]
    assert (await client.patch("/api/study-plan/tasks/nope", json={"done": True})).status_code == 404
    assert (await client.get("/api/auth/me")).json()["target_band"] == 7


async def test_ai_study_plan(client, fake_ai):
    body = {"target_band": 6.5, "exam_date": "2027-01-20", "exam_type": "general", "hours_per_week": 5, "focus_skills": [], "use_ai": True}
    plan = (await client.post("/api/study-plan/generate", json=body)).json()
    assert plan["source"] == "ai" and plan["model"] and plan["exam_type"] == "general"
    skills = [t["skill"] for t in plan["weeks"][0]["tasks"]]
    assert skills == ["writing", "review"]  # unknown skill mapped to review
    fake_ai.fail_status = 500
    assert (await client.post("/api/study-plan/generate", json=body)).status_code == 502  # no silent fallback


async def test_tutor_streaming(client, other, fake_ai):
    conv = (await client.post("/api/tutor/conversations", json={})).json()
    assert conv["title"] == "Новый диалог"
    r = await client.post(f"/api/tutor/conversations/{conv['id']}/messages", json={"content": "Объясни Present Perfect"})
    assert r.status_code == 200 and r.headers["content-type"].startswith("text/event-stream")
    events = parse_sse(r.text)
    assert [e for e, _ in events] == ["delta", "delta", "delta", "done"]
    assert events[-1][1]["title"] == "Объясни Present Perfect"
    full = (await client.get(f"/api/tutor/conversations/{conv['id']}")).json()
    assert [m["role"] for m in full["messages"]] == ["user", "assistant"]
    assert full["messages"][1]["content"].startswith("Present Perfect")
    sent = [x for x in fake_ai.requests if x["kind"] == "tutor"][0]["body"]
    assert sent["messages"][0]["role"] == "system" and sent["stream"] is True
    assert (await other.get(f"/api/tutor/conversations/{conv['id']}")).status_code == 404
    assert len((await client.get("/api/tutor/conversations")).json()) == 1
    assert (await client.delete(f"/api/tutor/conversations/{conv['id']}")).status_code == 204


async def test_tutor_error_event(client, fake_ai):
    conv = (await client.post("/api/tutor/conversations", json={"title": "Тест"})).json()
    fake_ai.fail_status = 429
    events = parse_sse((await client.post(f"/api/tutor/conversations/{conv['id']}/messages", json={"content": "hi"})).text)
    assert events[-1][0] == "error" and "429" in events[-1][1]["detail"]


async def test_ai_usage_is_recorded(admin, fake_ai):
    await admin.post("/api/vocabulary/explain", json={"word": "scarce"})
    fake_ai.fail_status = 401
    await admin.post("/api/vocabulary/explain", json={"word": "scarce"})
    usage = (await admin.get("/api/admin/ai-usage")).json()
    assert [u["status"] for u in usage] == ["error", "ok"]
    assert usage[1]["feature"] == "explain" and usage[1]["prompt_tokens"] == 100 and usage[1]["user_email"] == "admin@example.com"
