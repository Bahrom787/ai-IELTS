from .conftest import first


async def test_requires_login(anon, content):
    assert (await anon.get("/api/content/reading")).status_code == 401


async def test_catalogue_and_filters(client, content):
    assert content["created"] >= 20
    listening = (await client.get("/api/content/listening")).json()
    assert len(listening) >= 2 and all(i["question_count"] == 40 for i in listening)
    general = (await client.get("/api/content/reading", params={"module": "general"})).json()
    assert general and all(i["module"] in ("general", "both") for i in general)
    task1 = (await client.get("/api/content/writing", params={"task_type": 1})).json()
    assert task1 and all(i["task_type"] == 1 for i in task1)
    mocks = (await client.get("/api/content/mock")).json()
    assert {m["module"] for m in mocks} == {"academic", "general"}


async def test_detail_never_leaks_answers(client, content):
    for kind in ("listening", "reading"):
        item = await first(client, kind)
        r = await client.get(f"/api/content/{kind}/{item['id']}")
        assert r.status_code == 200
        text = r.text
        assert '"answer"' not in text and '"explanation"' not in text
        body = r.json()
        groups = [g for s in body.get("sections", body.get("passages", [])) for g in s["question_groups"]]
        assert sum(len(g["questions"]) for g in groups) == 40


async def test_writing_speaking_mock_detail(client, content):
    w = await first(client, "writing", task_type=1)
    body = (await client.get(f"/api/content/writing/{w['id']}")).json()
    assert body["task_type"] == 1 and body["min_words"] == 150
    s = await first(client, "speaking")
    sp = (await client.get(f"/api/content/speaking/{s['id']}")).json()
    assert sp["part2"]["bullets"] and sp["part1"]["questions"]
    m = await first(client, "mock")
    mock = (await client.get(f"/api/content/mock/{m['id']}")).json()
    assert set(mock["parts"]) == {"listening", "reading", "writing_task1", "writing_task2", "speaking"}
    assert all(p and p["id"] and p["title"] for p in mock["parts"].values())


async def test_wrong_kind_is_404(client, content):
    w = await first(client, "writing")
    assert (await client.get(f"/api/content/reading/{w['id']}")).status_code == 404


async def test_seed_is_idempotent(content):
    from app.db import SessionLocal
    from app.services.content import seed

    async with SessionLocal() as db:
        again = await seed(db)
    assert again == {"created": 0, "updated": 0}


async def test_ai_status(client):
    r = (await client.get("/api/ai/status")).json()
    assert r["configured"] is True and r["text_model"] and r["error"] is None
