"""Answers from a program on the owner's computer. The program here is a stand-in without a model."""

import json

import httpx
import pytest

from app.config import get_settings
from app.services import ai

from .conftest import first, parse_sse
from .fake_openrouter import WRITING
from .test_attempts import ESSAY, _upload


class FakeLMStudio:
    def __init__(self) -> None:
        self.requests: list[httpx.Request] = []

    def handler(self, request: httpx.Request) -> httpx.Response:
        self.requests.append(request)
        path = request.url.path
        if path == "/v1/models":
            return httpx.Response(200, json={"data": [{"id": "small"}, {"id": "qwen"}, {"id": "embed"}]})
        if path == "/api/v1/models":
            return httpx.Response(200, json={"models": [
                {"type": "llm", "key": "small", "loaded_instances": [], "max_context_length": 8192},
                {"type": "llm", "key": "qwen", "loaded_instances": [{"id": "qwen", "config": {"context_length": 32768}}], "max_context_length": 262144},
                {"type": "embedding", "key": "embed", "loaded_instances": [], "max_context_length": 2048},
            ]})
        body = json.loads(request.content)
        assert path == "/v1/chat/completions" and body["stream"] is True
        text = json.dumps(WRITING, ensure_ascii=False) if "response_format" in body else "Локальный ответ"
        chunks = [{"choices": [{"delta": {"reasoning_content": "думаю"}}]}, {"choices": [{"delta": {"content": text}, "finish_reason": "stop"}]},
                  {"choices": [], "usage": {"prompt_tokens": 900, "completion_tokens": 40}}]
        return httpx.Response(200, text="".join(f"data: {json.dumps(c)}\n\n" for c in chunks) + "data: [DONE]\n\n", headers={"content-type": "text/event-stream"})

    @property
    def chats(self) -> list[dict]:
        return [json.loads(r.content) for r in self.requests if r.url.path.endswith("/chat/completions")]


@pytest.fixture
def lmstudio(monkeypatch):
    fake = FakeLMStudio()
    ai.set_transport(httpx.MockTransport(fake.handler))
    monkeypatch.setattr(get_settings(), "ai_provider", "lmstudio")
    return fake


async def test_writing_is_assessed_by_the_loaded_model(client, admin, content, lmstudio):
    task = await first(client, "writing", task_type=2)
    a = (await client.post("/api/attempts", json={"kind": "writing", "content_id": task["id"]})).json()
    await client.post(f"/api/attempts/{a['id']}/submit", json={"answers": {"text": ESSAY}})
    done = (await client.get(f"/api/attempts/{a['id']}")).json()
    assert done["status"] == "completed", done
    sent = lmstudio.chats[0]
    assert sent["model"] == "qwen" and sent["response_format"]["type"] == "json_schema"  # LM Studio takes no json_object
    assert {r.url.host for r in lmstudio.requests} == {"127.0.0.1"}
    assert all("authorization" not in r.headers for r in lmstudio.requests)  # the OpenRouter key stays home
    usage = (await admin.get("/api/admin/ai-usage")).json()
    assert usage[0]["model"] == "qwen" and usage[0]["prompt_tokens"] == 900


async def test_tutor_and_status(client, lmstudio):
    conv = (await client.post("/api/tutor/conversations", json={})).json()
    events = parse_sse((await client.post(f"/api/tutor/conversations/{conv['id']}/messages", json={"content": "hi"})).text)
    assert [d["text"] for e, d in events if e == "delta"] == ["Локальный ответ"] and events[-1][0] == "done"
    status = (await client.get("/api/ai/status")).json()
    assert (status["configured"], status["provider"], status["local"], status["audio_model"]) == (True, "LM Studio", True, "")


async def test_recordings_do_not_leave_without_permission(client, content, lmstudio, fake_ai, monkeypatch):
    topic = await first(client, "speaking")
    a = (await client.post("/api/attempts", json={"kind": "speaking", "content_id": topic["id"]})).json()
    r = await _upload(client, a["id"], 1, 0)
    assert r.status_code == 503 and "AI_AUDIO_PROVIDER" in r.json()["detail"] and not lmstudio.requests
    monkeypatch.setattr(get_settings(), "ai_audio_provider", "openrouter")
    ai.set_transport(fake_ai.transport())
    assert (await _upload(client, a["id"], 1, 0)).status_code == 200 and fake_ai.count("transcribe") == 1


async def test_program_that_is_not_running(client, monkeypatch):
    def refuse(request):
        raise httpx.ConnectError("refused")

    ai.set_transport(httpx.MockTransport(refuse))
    monkeypatch.setattr(get_settings(), "ai_provider", "magnitude")
    r = await client.post("/api/vocabulary/explain", json={"word": "scarce"})
    assert r.status_code == 502 and "Magnitude не отвечает" in r.json()["detail"]
    assert (await client.get("/api/content/reading")).status_code == 200  # the rest of the app works


async def test_daily_limit_of_a_paid_service(client, fake_ai, monkeypatch):
    monkeypatch.setattr(get_settings(), "ai_daily_tokens_per_user", 200)
    codes = [(await client.post("/api/vocabulary/explain", json={"word": w})).status_code for w in ("one", "two", "three")]
    assert codes == [200, 200, 502] and fake_ai.count("explain") == 2  # 150 tokens each


async def test_wrong_setting_is_explained(client, monkeypatch):
    monkeypatch.setattr(get_settings(), "ai_provider", "nope")
    status = (await client.get("/api/ai/status")).json()
    assert status["configured"] is False and "AI_PROVIDER" in status["error"]
