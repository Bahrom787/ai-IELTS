"""Real calls to OpenRouter (https://openrouter.ai). The API key never leaves the server.

Every call is recorded in the `ai_usage` table (feature, model, tokens, latency, error) so
admins can see cost drivers and failures.
"""

from __future__ import annotations

import base64
import json
import logging
import re
import time
import uuid
from collections.abc import AsyncIterator
from typing import Any

import httpx

from ..config import get_settings
from ..db import SessionLocal
from ..models import AIUsage

log = logging.getLogger(__name__)


class AIError(Exception):
    """An error whose message is safe to show to the user."""


class AINotConfigured(AIError):
    pass


# Clients are created per call through this factory so tests can inject a mock transport.
_transport: httpx.AsyncBaseTransport | None = None


def set_transport(transport: httpx.AsyncBaseTransport | None) -> None:
    global _transport
    _transport = transport


def _client(timeout: float) -> httpx.AsyncClient:
    return httpx.AsyncClient(timeout=httpx.Timeout(timeout, connect=10.0), transport=_transport)


def is_configured() -> bool:
    return bool(get_settings().openrouter_api_key)


def status() -> dict:
    s = get_settings()
    return {
        "configured": is_configured(),
        "text_model": s.openrouter_model,
        "audio_model": s.openrouter_audio_model,
        "error": None if is_configured() else "OPENROUTER_API_KEY не задан на сервере: ИИ-функции недоступны",
    }


def _headers() -> dict[str, str]:
    s = get_settings()
    if not s.openrouter_api_key:
        raise AINotConfigured("ИИ не настроен: администратор должен задать OPENROUTER_API_KEY на сервере.")
    return {
        "Authorization": f"Bearer {s.openrouter_api_key}",
        "HTTP-Referer": s.openrouter_site_url,
        "X-Title": s.app_name,
    }


def _http_error(status_code: int, body: str) -> str:
    try:
        msg = json.loads(body).get("error", {}).get("message") or body
    except (ValueError, AttributeError):
        msg = body
    hints = {
        401: "OpenRouter отклонил ключ (401). Проверьте OPENROUTER_API_KEY.",
        402: "На балансе OpenRouter недостаточно кредитов (402).",
        429: "OpenRouter ограничил частоту запросов (429). Попробуйте позже.",
    }
    return hints.get(status_code, f"OpenRouter вернул ошибку {status_code}: {str(msg)[:300]}")


async def _record(
    *,
    user_id: uuid.UUID | None,
    feature: str,
    model: str,
    started: float,
    usage: dict | None = None,
    error: str | None = None,
) -> None:
    """Write a usage row in its own session so a failed request is still logged."""
    try:
        async with SessionLocal() as db:
            db.add(
                AIUsage(
                    user_id=user_id,
                    feature=feature,
                    model=model,
                    status="error" if error else "ok",
                    prompt_tokens=(usage or {}).get("prompt_tokens"),
                    completion_tokens=(usage or {}).get("completion_tokens"),
                    latency_ms=int((time.monotonic() - started) * 1000),
                    error=error[:1000] if error else None,
                )
            )
            await db.commit()
    except Exception:  # logging must never break the feature
        log.exception("could not record AI usage")


async def complete(
    messages: list[dict],
    *,
    feature: str,
    user_id: uuid.UUID | None,
    model: str | None = None,
    temperature: float = 0.2,
    max_tokens: int = 3000,
    json_mode: bool = False,
) -> str:
    """One non-streaming chat completion. Returns the assistant text."""
    s = get_settings()
    model = model or s.openrouter_model
    started = time.monotonic()
    payload: dict[str, Any] = {"model": model, "messages": messages, "temperature": temperature, "max_tokens": max_tokens}
    if json_mode:
        payload["response_format"] = {"type": "json_object"}
    try:
        headers = _headers()
        async with _client(s.ai_request_timeout) as client:
            r = await client.post(f"{s.openrouter_base_url}/chat/completions", json=payload, headers=headers)
        if r.status_code >= 400:
            raise AIError(_http_error(r.status_code, r.text))
        data = r.json()
        if "error" in data:
            err = data["error"]
            raise AIError(f"Ошибка модели: {err.get('message', err) if isinstance(err, dict) else err}")
        choices = data.get("choices") or []
        text = ((choices[0].get("message") or {}).get("content") if choices else None) or ""
        if not text.strip():
            raise AIError("Модель вернула пустой ответ. Попробуйте ещё раз.")
    except AINotConfigured:
        raise
    except AIError as exc:
        await _record(user_id=user_id, feature=feature, model=model, started=started, error=str(exc))
        raise
    except httpx.TimeoutException as exc:
        await _record(user_id=user_id, feature=feature, model=model, started=started, error="timeout")
        raise AIError("Модель слишком долго не отвечает (таймаут). Попробуйте ещё раз.") from exc
    except (httpx.HTTPError, ValueError) as exc:
        await _record(user_id=user_id, feature=feature, model=model, started=started, error=type(exc).__name__)
        raise AIError(f"Сетевая ошибка при обращении к модели: {type(exc).__name__}") from exc
    await _record(user_id=user_id, feature=feature, model=model, started=started, usage=data.get("usage"))
    return text


def parse_json(text: str) -> dict:
    """Parse a JSON object from model output, tolerating ```json fences or leading prose."""
    t = text.strip()
    fence = re.search(r"```(?:json)?\s*(.*?)```", t, re.S)
    if fence:
        t = fence.group(1).strip()
    try:
        value = json.loads(t)
    except ValueError:
        start, end = t.find("{"), t.rfind("}")
        if start == -1 or end <= start:
            raise AIError("Модель вернула ответ не в формате JSON") from None
        try:
            value = json.loads(t[start : end + 1])
        except ValueError as exc:
            raise AIError("Модель вернула некорректный JSON") from exc
    if not isinstance(value, dict):
        raise AIError("Модель вернула JSON не того вида")
    return value


async def complete_json(messages: list[dict], *, feature: str, user_id: uuid.UUID | None, model: str | None = None, **kw) -> dict:
    """Chat completion that must return a JSON object; retries once if the JSON is broken."""
    text = await complete(messages, feature=feature, user_id=user_id, model=model, json_mode=True, **kw)
    try:
        return parse_json(text)
    except AIError:
        retry = messages + [
            {"role": "assistant", "content": text[:4000]},
            {"role": "user", "content": "Your previous answer was not valid JSON. Reply again with ONLY the JSON object, no prose."},
        ]
        return parse_json(await complete(retry, feature=feature, user_id=user_id, model=model, json_mode=True, **kw))


async def stream(
    messages: list[dict], *, feature: str, user_id: uuid.UUID | None, model: str | None = None, temperature: float = 0.5
) -> AsyncIterator[str]:
    """Streaming chat completion (OpenRouter SSE). Yields text deltas."""
    s = get_settings()
    model = model or s.openrouter_model
    started = time.monotonic()
    headers = _headers()
    payload = {"model": model, "messages": messages, "stream": True, "temperature": temperature}
    usage: dict | None = None
    try:
        async with _client(s.ai_request_timeout) as client:
            async with client.stream("POST", f"{s.openrouter_base_url}/chat/completions", json=payload, headers=headers) as r:
                if r.status_code >= 400:
                    body = (await r.aread()).decode(errors="replace")
                    raise AIError(_http_error(r.status_code, body))
                async for line in r.aiter_lines():
                    if not line.startswith("data:"):
                        continue  # keep-alive comments and blank lines
                    data = line[5:].strip()
                    if data == "[DONE]":
                        break
                    try:
                        chunk = json.loads(data)
                    except ValueError:
                        continue
                    if "error" in chunk:
                        err = chunk["error"]
                        raise AIError(f"Ошибка модели: {err.get('message', err) if isinstance(err, dict) else err}")
                    if chunk.get("usage"):
                        usage = chunk["usage"]
                    for choice in chunk.get("choices", []):
                        delta = (choice.get("delta") or {}).get("content")
                        if delta:
                            yield delta
    except AIError as exc:
        await _record(user_id=user_id, feature=feature, model=model, started=started, error=str(exc))
        raise
    except httpx.TimeoutException as exc:
        await _record(user_id=user_id, feature=feature, model=model, started=started, error="timeout")
        raise AIError("Модель слишком долго не отвечает (таймаут).") from exc
    except httpx.HTTPError as exc:
        await _record(user_id=user_id, feature=feature, model=model, started=started, error=type(exc).__name__)
        raise AIError(f"Сетевая ошибка при обращении к модели: {type(exc).__name__}") from exc
    await _record(user_id=user_id, feature=feature, model=model, started=started, usage=usage)


TRANSCRIBE_PROMPT = """You are a speech-recognition engine for an English speaking exam.
Transcribe the candidate's answer VERBATIM: keep hesitations (um, uh, er), repetitions,
false starts and grammar mistakes exactly as spoken; do not correct anything. If the audio
has no intelligible speech, return an empty transcript.

Then, from what you HEAR (not from the words), write 1-3 short sentences of notes on
pronunciation and delivery: clarity, individual sounds that were hard to understand,
word stress, intonation, pace, long pauses. Be concrete and honest; if the audio quality
is too poor to judge, say so.

Return ONLY JSON: {"transcript": "...", "audio_notes": "..."}"""


async def transcribe(audio: bytes, audio_format: str, *, question: str, user_id: uuid.UUID | None) -> dict:
    """Speech recognition with an audio-capable model via OpenRouter `input_audio`."""
    s = get_settings()
    b64 = base64.b64encode(audio).decode()
    messages = [
        {
            "role": "user",
            "content": [
                {"type": "text", "text": f"{TRANSCRIBE_PROMPT}\n\nThe examiner's question was: {question}"},
                {"type": "input_audio", "input_audio": {"data": b64, "format": audio_format}},
            ],
        }
    ]
    data = await complete_json(messages, feature="transcribe", user_id=user_id, model=s.openrouter_audio_model, temperature=0.0, max_tokens=2000)
    return {
        "transcript": str(data.get("transcript") or "").strip(),
        "audio_notes": str(data.get("audio_notes") or "").strip(),
    }
