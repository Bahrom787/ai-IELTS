"""A stand-in for the OpenRouter chat-completions API, used by the tests (no network)."""

import json

import httpx

WRITING = {
    "criteria": {
        "task_achievement": {"band": 6.5, "comment": "Позиция ясна, но примеры общие."},
        "coherence_cohesion": {"band": 7, "comment": "Логичные абзацы."},
        "lexical_resource": {"band": 6, "comment": "Есть повторы."},
        "grammatical_range_accuracy": {"band": 6, "comment": "Ошибки в артиклях."},
    },
    "summary": "Хорошая база.",
    "errors": [
        {"original": "peoples", "correction": "people", "explanation": "people уже множественное число", "category": "grammar"},
        {"original": "this phrase is not in the essay", "correction": "x", "explanation": "phantom", "category": "grammar"},
    ],
    "structure": {"introduction": "ok", "body": "ok", "conclusion": "short", "paragraph_feedback": [{"paragraph": 1, "comment": "ok"}]},
    "strengths": ["Ясная позиция"],
    "recommendations": ["Добавьте примеры"],
    "improved_paragraph": "Remote work offers flexibility.",
}
SPEAKING = {
    "criteria": {
        "fluency_coherence": {"band": 6, "comment": "Паузы."},
        "lexical_resource": {"band": 6.5, "comment": "Неплохо."},
        "grammatical_range_accuracy": {"band": 6, "comment": "Простые структуры."},
        "pronunciation": {"band": 6, "comment": "Понятно."},
    },
    "summary": "Уверенный уровень 6.",
    "feedback": [{"part": 1, "question_index": 0, "comment": "Развёрнутый ответ."}],
    "errors": [{"original": "I uses", "correction": "I use", "explanation": "согласование", "category": "grammar"}],
    "vocabulary_suggestions": [{"instead_of": "good", "try": "beneficial"}],
    "pronunciation_notes": ["Чёткие гласные"],
    "recommendations": ["Говорите дольше"],
}
TRANSCRIPT = {"transcript": "Well I uses my phone every day mostly for work and for keeping in touch with friends and family", "audio_notes": "Clear speech."}
EXPLAIN = {"word": "mitigate", "definition": "to make less severe", "part_of_speech": "verb", "example": "Trees mitigate noise.",
           "synonyms": ["reduce"], "collocations": ["mitigate the effects"], "translation": "смягчать", "ielts_tip": "Хорошо для Task 2."}
PLAN = {"summary": "План ИИ.", "weeks": [{"week": 1, "focus": "Writing", "goals": ["Эссе"],
        "tasks": [{"day": 1, "skill": "writing", "title": "Эссе Task 2", "description": "Напишите эссе.", "minutes": 40},
                  {"day": 2, "skill": "astrology", "title": "Неизвестный навык", "description": "", "minutes": 20}]}],
        "tips": ["Регулярность"]}


class FakeOpenRouter:
    def __init__(self) -> None:
        self.requests: list[dict] = []
        self.fail_status: int | None = None
        self.tutor_text = ["Present ", "Perfect ", "**связывает** прошлое с настоящим."]
        self.overrides: dict[str, object] = {}

    def _kind(self, body: dict) -> str:
        text = json.dumps(body["messages"], ensure_ascii=False)
        if body.get("stream"):
            return "tutor"
        if "input_audio" in text:
            return "transcribe"
        if "IELTS Writing examiner" in text:
            return "writing"
        if "IELTS Speaking examiner" in text:
            return "speaking"
        if "vocabulary coach" in text:
            return "explain"
        if "study plan" in text:
            return "plan"
        raise AssertionError("unexpected prompt")

    def handler(self, request: httpx.Request) -> httpx.Response:
        assert request.headers["authorization"] == "Bearer sk-test"
        body = json.loads(request.content)
        kind = self._kind(body)
        self.requests.append({"kind": kind, "body": body})
        if self.fail_status:
            return httpx.Response(self.fail_status, json={"error": {"message": "fail"}})
        usage = {"prompt_tokens": 100, "completion_tokens": 50}
        if kind == "tutor":
            chunks = [f"data: {json.dumps({'choices': [{'delta': {'content': t}}]})}\n\n" for t in self.tutor_text]
            chunks.append(f"data: {json.dumps({'choices': [], 'usage': usage})}\n\ndata: [DONE]\n\n")
            return httpx.Response(200, text="".join(chunks), headers={"content-type": "text/event-stream"})
        payload = self.overrides.get(kind) or {"writing": WRITING, "speaking": SPEAKING, "transcribe": TRANSCRIPT, "explain": EXPLAIN, "plan": PLAN}[kind]
        content = payload if isinstance(payload, str) else json.dumps(payload, ensure_ascii=False)
        return httpx.Response(200, json={"choices": [{"message": {"content": content}}], "usage": usage})

    def transport(self) -> httpx.MockTransport:
        return httpx.MockTransport(self.handler)

    def count(self, kind: str) -> int:
        return sum(1 for r in self.requests if r["kind"] == kind)
