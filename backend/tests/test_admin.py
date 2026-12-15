import json
from pathlib import Path

from .conftest import first

WRITING = {
    "kind": "writing", "slug": "custom-task2", "title": "Custom task", "module": "both", "published": False,
    "data": {"task_type": 2, "prompt": "Some people think cities should ban cars from their centres. Discuss.",
             "instructions": "Write at least 250 words.", "min_words": 250, "time_minutes": 40},
}


async def test_admin_only(client, content):
    for path in ("/api/admin/stats", "/api/admin/users", "/api/admin/content", "/api/admin/ai-usage"):
        assert (await client.get(path)).status_code == 403


async def test_stats_and_users(admin, client, content):
    stats = (await admin.get("/api/admin/stats")).json()
    assert stats["users"] == 2 and stats["content_counts"]["listening"] >= 2 and len(stats["signups_by_day"]) == 14
    assert stats["signups_by_day"][-1]["count"] == 2
    users = (await admin.get("/api/admin/users", params={"q": "ada"})).json()
    assert len(users) == 1 and users[0]["attempts_count"] == 0
    uid = users[0]["id"]
    assert (await admin.patch(f"/api/admin/users/{uid}", json={"is_active": False})).json()["is_active"] is False
    assert (await client.get("/api/auth/me")).status_code == 403
    me = (await admin.get("/api/auth/me")).json()
    assert (await admin.patch(f"/api/admin/users/{me['id']}", json={"role": "user"})).status_code == 409


async def test_content_crud_and_validation(admin, client, content):
    r = await admin.post("/api/admin/content", json=WRITING)
    assert r.status_code == 201, r.text
    item = r.json()
    # unpublished: hidden from students
    assert all(i["id"] != item["id"] for i in (await client.get("/api/content/writing")).json())
    bad = dict(WRITING, slug="Bad Slug", data={**WRITING["data"], "min_words": 5})
    r = await admin.post("/api/admin/content", json=bad)
    assert r.status_code == 422
    locs = [e["loc"] for e in r.json()["detail"]]
    assert ["body", "slug"] in locs and ["body", "data", "min_words"] in locs
    assert (await admin.post("/api/admin/content", json=WRITING)).status_code == 422  # slug taken
    upd = (await admin.put(f"/api/admin/content/{item['id']}", json=dict(WRITING, published=True, title="Renamed"))).json()
    assert upd["published"] is True and upd["title"] == "Renamed"
    assert any(i["id"] == item["id"] for i in (await client.get("/api/content/writing")).json())
    assert (await admin.put(f"/api/admin/content/{item['id']}", json=dict(WRITING, kind="reading"))).status_code == 422
    assert (await admin.delete(f"/api/admin/content/{item['id']}")).status_code == 204


async def test_reading_with_wrong_answer_option_rejected(admin, content):
    reading = (await admin.get("/api/admin/content", params={"kind": "reading"})).json()[0]
    data = json.loads(json.dumps(reading["data"]))
    group = next(g for p in data["passages"] for g in p["question_groups"] if g["type"] == "multiple_choice")
    group["questions"][0]["answer"] = ["Z"]
    r = await admin.put(f"/api/admin/content/{reading['id']}", json={k: reading[k] for k in ("kind", "slug", "title", "module", "published")} | {"data": data})
    assert r.status_code == 422


async def test_mock_references_checked(admin, content):
    body = {"kind": "mock", "slug": "mock-x", "title": "X", "module": "academic", "published": True,
            "data": {"listening": "listening-test-1", "reading": "academic-reading-test-1", "writing_task1": "task2-opinion-remote-work",
                     "writing_task2": "task2-opinion-remote-work", "speaking": "missing-topic"}}
    r = await admin.post("/api/admin/content", json=body)
    assert r.status_code == 422
    locs = [e["loc"][-1] for e in r.json()["detail"]]
    assert set(locs) == {"writing_task1", "speaking"}


async def test_listening_audio_upload(admin, client, content):
    test = await first(admin, "listening")
    r = await admin.post(f"/api/admin/content/{test['id']}/audio", params={"section": 2}, files={"file": ("part2.mp3", b"ID3fakeaudio", "audio/mpeg")})
    assert r.status_code == 200, r.text
    url = r.json()["data"]["sections"][1]["audio_url"]
    assert url.startswith("/api/media/") and url.endswith(".mp3")
    detail = (await client.get(f"/api/content/listening/{test['id']}")).json()
    assert detail["sections"][1]["audio_url"] == url
    media = await client.get(url)
    assert media.status_code == 200 and media.content == b"ID3fakeaudio"
    assert (await client.get("/api/media/..%2F..%2Fetc%2Fpasswd")).status_code == 404
    assert (await admin.post(f"/api/admin/content/{test['id']}/audio", params={"section": 9}, files={"file": ("a.mp3", b"x", "audio/mpeg")})).status_code == 422
    assert (await admin.post(f"/api/admin/content/{test['id']}/audio", params={"section": 1}, files={"file": ("a.exe", b"x", "x")})).status_code == 415
    assert Path(__file__).exists()
