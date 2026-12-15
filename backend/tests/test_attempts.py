import asyncio
import io
import struct
import wave

from app.db import SessionLocal
from app.models import ContentItem

from .conftest import first


async def _answers_for(content_id: str, wrong_after: int = 40) -> dict:
    async with SessionLocal() as db:
        item = await db.get(ContentItem, content_id)
    from app.content_schema import question_groups

    out = {}
    for g in question_groups(item.kind, item.data):
        for q in g["questions"]:
            out[str(q["number"])] = q["answer"][0] if q["number"] <= wrong_after else "zzz"
    return out


async def test_listening_attempt_scored(client, content):
    test = await first(client, "listening")
    r = await client.post("/api/attempts", json={"kind": "listening", "content_id": test["id"], "mode": "exam"})
    assert r.status_code == 201
    a = r.json()
    assert a["status"] == "in_progress" and a["children"] == []
    answers = await _answers_for(test["id"], wrong_after=30)
    saved = await client.put(f"/api/attempts/{a['id']}/answers", json={"answers": {"1": answers["1"]}})
    assert saved.json()["answers"] == {"1": answers["1"]}
    done = await client.post(f"/api/attempts/{a['id']}/submit", json={"answers": answers, "time_spent_seconds": 1500})
    res = done.json()
    assert res["status"] == "completed" and res["score"] == 30 and res["max_score"] == 40
    assert res["result"]["type"] == "objective" and res["band"] == res["result"]["band"]
    wrong = [i for i in res["result"]["items"] if not i["is_correct"]]
    assert len(wrong) == 10 and all(i["correct_answers"] for i in wrong)
    # cannot submit twice or edit afterwards
    assert (await client.post(f"/api/attempts/{a['id']}/submit", json={})).status_code == 409
    assert (await client.put(f"/api/attempts/{a['id']}/answers", json={"answers": {}})).status_code == 409


async def test_reading_perfect_score(client, content):
    test = await first(client, "reading", module="academic")
    a = (await client.post("/api/attempts", json={"kind": "reading", "content_id": test["id"]})).json()
    res = (await client.post(f"/api/attempts/{a['id']}/submit", json={"answers": await _answers_for(test["id"]), "time_spent_seconds": 10})).json()
    assert res["score"] == 40 and res["band"] == 9.0


async def test_attempts_are_private(client, other, content):
    test = await first(client, "reading")
    a = (await client.post("/api/attempts", json={"kind": "reading", "content_id": test["id"]})).json()
    assert (await other.get(f"/api/attempts/{a['id']}")).status_code == 404
    assert (await other.get("/api/attempts")).json() == []
    assert len((await client.get("/api/attempts", params={"kind": "reading"})).json()) == 1


async def test_kind_mismatch_rejected(client, content):
    w = await first(client, "writing")
    assert (await client.post("/api/attempts", json={"kind": "reading", "content_id": w["id"]})).status_code == 404


ESSAY = (
    "Many peoples believe that working from home is the future of employment. In my opinion, remote work brings "
    "clear benefits for both employees and companies, although it also creates some challenges.\n\n"
    "On the one hand, employees save time because they do not need to commute every day. This time can be used for "
    "rest, family or further study, which improves wellbeing and productivity.\n\n"
    "On the other hand, some workers feel isolated and find it difficult to separate work from private life. "
    "Companies therefore need clear rules and regular meetings.\n\n"
    "In conclusion, I believe the advantages of remote work outweigh its drawbacks if it is organised well."
)


async def test_writing_evaluation(client, content, fake_ai):
    task = await first(client, "writing", task_type=2)
    a = (await client.post("/api/attempts", json={"kind": "writing", "content_id": task["id"]})).json()
    r = await client.post(f"/api/attempts/{a['id']}/submit", json={"answers": {"text": ESSAY}, "time_spent_seconds": 2400})
    assert r.status_code == 200 and r.json()["status"] == "evaluating"
    done = (await client.get(f"/api/attempts/{a['id']}")).json()
    assert done["status"] == "completed", done
    res = done["result"]
    assert res["type"] == "writing"
    assert res["overall_band"] == 6.5  # mean(6.5, 7, 6, 6) = 6.375 -> 6.5
    assert [e["original"] for e in res["errors"]] == ["peoples"]  # phantom error dropped
    assert res["stats"]["word_count"] > 100 and res["under_length"] is True  # Task 2 needs 250
    assert "не является официальным" in res["disclaimer"]
    assert fake_ai.count("writing") == 1
    body = fake_ai.requests[0]["body"]
    assert body["response_format"] == {"type": "json_object"} and ESSAY[:40] in body["messages"][1]["content"]


async def test_writing_ai_failure_then_retry(client, content, fake_ai):
    task = await first(client, "writing", task_type=2)
    a = (await client.post("/api/attempts", json={"kind": "writing", "content_id": task["id"]})).json()
    fake_ai.fail_status = 402
    await client.post(f"/api/attempts/{a['id']}/submit", json={"answers": {"text": ESSAY}})
    failed = (await client.get(f"/api/attempts/{a['id']}")).json()
    assert failed["status"] == "failed" and "(402)" in failed["error"]
    fake_ai.fail_status = None
    r = await client.post(f"/api/attempts/{a['id']}/retry")
    assert r.status_code == 200
    assert (await client.get(f"/api/attempts/{a['id']}")).json()["status"] == "completed"
    assert (await client.post(f"/api/attempts/{a['id']}/retry")).status_code == 409


async def test_writing_too_short_skips_ai(client, content, fake_ai):
    task = await first(client, "writing")
    a = (await client.post("/api/attempts", json={"kind": "writing", "content_id": task["id"]})).json()
    assert (await client.post(f"/api/attempts/{a['id']}/submit", json={"answers": {"text": ""}})).status_code == 422
    await client.post(f"/api/attempts/{a['id']}/submit", json={"answers": {"text": "Too short answer here."}})
    done = (await client.get(f"/api/attempts/{a['id']}")).json()
    assert done["status"] == "completed" and done["band"] == 1.0
    assert fake_ai.count("writing") == 0


def wav_bytes(seconds: float = 1.0) -> bytes:
    buf = io.BytesIO()
    with wave.open(buf, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(16000)
        w.writeframes(struct.pack("<h", 0) * int(16000 * seconds))
    return buf.getvalue()


async def _upload(client, attempt_id, part, index, data=None):
    return await client.post(
        f"/api/attempts/{attempt_id}/speaking-audio",
        files={"file": ("answer.wav", data or wav_bytes(), "audio/wav")},
        data={"part": str(part), "question_index": str(index), "duration_seconds": "12"},
    )


async def test_speaking_flow(client, content, fake_ai):
    topic = await first(client, "speaking")
    a = (await client.post("/api/attempts", json={"kind": "speaking", "content_id": topic["id"]})).json()
    assert a["answers"] == {"responses": []}
    r = await _upload(client, a["id"], 1, 0)
    assert r.status_code == 200, r.text
    ans = r.json()
    assert ans["transcript"].startswith("Well") and ans["words_per_minute"] > 0 and ans["question"]
    assert (await _upload(client, a["id"], 2, 0)).status_code == 200
    assert (await _upload(client, a["id"], 1, 0)).status_code == 200  # re-record replaces
    assert (await _upload(client, a["id"], 9, 0)).status_code == 422
    assert (await _upload(client, a["id"], 1, 0, data=b"not audio at all")).status_code == 415
    saved = (await client.get(f"/api/attempts/{a['id']}")).json()["answers"]["responses"]
    assert [(x["part"], x["question_index"]) for x in saved] == [(1, 0), (2, 0)]
    audio_req = [x for x in fake_ai.requests if x["kind"] == "transcribe"][0]["body"]
    assert audio_req["model"] == "google/gemini-2.5-flash"

    await client.post(f"/api/attempts/{a['id']}/submit", json={"time_spent_seconds": 600})
    done = (await client.get(f"/api/attempts/{a['id']}")).json()
    assert done["status"] == "completed", done
    res = done["result"]
    assert res["type"] == "speaking" and res["overall_band"] == 6.0  # 6.125 -> 6.0
    assert res["stats"]["total_words"] > 0 and res["limitations"]
    assert res["responses"][0]["feedback"]


async def test_speaking_submit_without_audio(client, content):
    topic = await first(client, "speaking")
    a = (await client.post("/api/attempts", json={"kind": "speaking", "content_id": topic["id"]})).json()
    assert (await client.post(f"/api/attempts/{a['id']}/submit", json={})).status_code == 422


async def test_mock_exam_flow(client, content):
    mock_summary = await first(client, "mock", module="academic")
    mock = (await client.get(f"/api/content/mock/{mock_summary['id']}")).json()
    parent = (await client.post("/api/attempts", json={"kind": "mock", "content_id": mock["id"], "mode": "practice"})).json()
    assert parent["mode"] == "exam"
    pid = parent["id"]
    # a part outside the mock is refused
    other_reading = [r for r in (await client.get("/api/content/reading")).json() if r["id"] != mock["parts"]["reading"]["id"]][0]
    assert (await client.post("/api/attempts", json={"kind": "reading", "content_id": other_reading["id"], "parent_id": pid})).status_code == 422

    async def objective(kind):
        cid = mock["parts"][kind]["id"]
        a = (await client.post("/api/attempts", json={"kind": kind, "content_id": cid, "mode": "practice", "parent_id": pid})).json()
        assert a["mode"] == "exam" and a["parent_id"] == pid
        await client.post(f"/api/attempts/{a['id']}/submit", json={"answers": await _answers_for(cid), "time_spent_seconds": 100})

    await objective("listening")
    await objective("reading")
    for key in ("writing_task1", "writing_task2"):
        a = (await client.post("/api/attempts", json={"kind": "writing", "content_id": mock["parts"][key]["id"], "parent_id": pid})).json()
        await client.post(f"/api/attempts/{a['id']}/submit", json={"answers": {"text": ESSAY}})
    sp = (await client.post("/api/attempts", json={"kind": "speaking", "content_id": mock["parts"]["speaking"]["id"], "parent_id": pid})).json()
    await _upload(client, sp["id"], 1, 0)
    await client.post(f"/api/attempts/{sp['id']}/submit", json={})

    detail = (await client.get(f"/api/attempts/{pid}")).json()
    assert len(detail["children"]) == 5
    r = await client.post(f"/api/attempts/{pid}/submit", json={})
    res = r.json()
    assert res["status"] == "completed"
    m = res["result"]
    assert m["type"] == "mock" and m["complete"] is True
    assert m["bands"] == {"listening": 9.0, "reading": 9.0, "writing": 6.5, "speaking": 6.0}
    assert m["overall"] == 7.5  # (9 + 9 + 6.5 + 6) / 4 = 7.625 -> 7.5
    # finished mock takes no new parts
    assert (await client.post("/api/attempts", json={"kind": "listening", "content_id": mock["parts"]["listening"]["id"], "parent_id": pid})).status_code == 409


async def test_partial_mock(client, content):
    mock_summary = await first(client, "mock", module="general")
    mock = (await client.get(f"/api/content/mock/{mock_summary['id']}")).json()
    pid = (await client.post("/api/attempts", json={"kind": "mock", "content_id": mock["id"]})).json()["id"]
    cid = mock["parts"]["listening"]["id"]
    a = (await client.post("/api/attempts", json={"kind": "listening", "content_id": cid, "parent_id": pid})).json()
    await client.post(f"/api/attempts/{a['id']}/submit", json={"answers": await _answers_for(cid)})
    res = (await client.post(f"/api/attempts/{pid}/submit", json={})).json()["result"]
    assert res["complete"] is False and res["overall"] is None and res["bands"]["listening"] == 9.0 and res["bands"]["writing"] is None


async def test_stale_evaluations_are_swept(client, content):
    from datetime import UTC, datetime, timedelta

    from app.models import Attempt
    from app.services.attempts import sweep_stale

    task = await first(client, "writing")
    a = (await client.post("/api/attempts", json={"kind": "writing", "content_id": task["id"]})).json()
    async with SessionLocal() as db:
        row = await db.get(Attempt, a["id"])
        row.status, row.submitted_at = "evaluating", datetime.now(UTC) - timedelta(hours=1)
        await db.commit()
        assert await sweep_stale(db) == 1
    assert (await client.get(f"/api/attempts/{a['id']}")).json()["status"] == "failed"
    await asyncio.sleep(0)
