"""Pydantic schemas for learning content documents (the `data` field of content items).

Run as a script to validate content files:
    python -m app.content_schema app/content/**/*.json
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path
from typing import Annotated, Literal, Union

from pydantic import BaseModel, ConfigDict, Field, ValidationError, model_validator

ContentKind = Literal["listening", "reading", "writing", "speaking", "mock"]
ContentModule = Literal["academic", "general", "both"]
Difficulty = Literal["easy", "medium", "hard"]
QuestionType = Literal[
    "multiple_choice",
    "true_false_not_given",
    "yes_no_not_given",
    "matching",
    "gap_fill",
    "short_answer",
]

GAP = "____"
TFNG = {"TRUE", "FALSE", "NOT GIVEN"}
YNNG = {"YES", "NO", "NOT GIVEN"}
SLUG_RE = r"^[a-z0-9]+(?:-[a-z0-9]+)*$"


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Option(Strict):
    key: str = Field(min_length=1, max_length=8)
    text: str = Field(min_length=1)


class Question(Strict):
    number: int = Field(ge=1, le=200)
    text: str = Field(min_length=1)
    options: list[Option] | None = None
    answer: list[str] = Field(min_length=1)
    explanation: str | None = None


class QuestionGroup(Strict):
    type: QuestionType
    instructions: str = Field(min_length=1)
    title: str | None = None
    options: list[Option] | None = None
    word_limit: int | None = Field(default=None, ge=1, le=5)
    questions: list[Question] = Field(min_length=1)

    @model_validator(mode="after")
    def _check(self) -> "QuestionGroup":
        for q in self.questions:
            answers = [a.strip() for a in q.answer]
            if not all(answers):
                raise ValueError(f"Q{q.number}: empty answer")
            if self.type == "multiple_choice":
                if not q.options or len(q.options) < 2:
                    raise ValueError(f"Q{q.number}: multiple_choice needs at least 2 options")
                keys = {o.key for o in q.options}
                if len(answers) != 1 or answers[0] not in keys:
                    raise ValueError(f"Q{q.number}: answer must be exactly one option key {sorted(keys)}")
            elif self.type == "matching":
                if not self.options or len(self.options) < 2:
                    raise ValueError(f"Q{q.number}: matching group needs shared options")
                keys = {o.key for o in self.options}
                if len(answers) != 1 or answers[0] not in keys:
                    raise ValueError(f"Q{q.number}: answer must be exactly one option key {sorted(keys)}")
            elif self.type in ("true_false_not_given", "yes_no_not_given"):
                allowed = TFNG if self.type == "true_false_not_given" else YNNG
                if len(answers) != 1 or answers[0] not in allowed:
                    raise ValueError(f"Q{q.number}: answer must be one of {sorted(allowed)}")
            else:  # gap_fill / short_answer
                if self.type == "gap_fill" and GAP not in q.text:
                    raise ValueError(f"Q{q.number}: gap_fill text must contain '{GAP}'")
                if self.word_limit:
                    for a in answers:
                        words = len(re.findall(r"[^\s]+", a))
                        if words > self.word_limit:
                            raise ValueError(f"Q{q.number}: answer '{a}' exceeds word_limit {self.word_limit}")
        return self


def _check_numbering(groups: list[QuestionGroup], start: int) -> int:
    expected = start
    for g in groups:
        for q in g.questions:
            if q.number != expected:
                raise ValueError(f"question numbers must be consecutive: expected {expected}, got {q.number}")
            expected += 1
    return expected


class TranscriptLine(Strict):
    speaker: str = Field(min_length=1)
    text: str = Field(min_length=1)


class ListeningSection(Strict):
    number: int = Field(ge=1, le=4)
    title: str
    context: str
    audio_url: str | None = None
    voices: dict[str, Literal["male", "female"]] = {}
    transcript: list[TranscriptLine] = Field(min_length=1)
    question_groups: list[QuestionGroup] = Field(min_length=1)


class BaseData(Strict):
    description: str = ""
    difficulty: Difficulty = "medium"
    attribution: str | None = None


class ListeningData(BaseData):
    duration_minutes: int = 30
    sections: list[ListeningSection] = Field(min_length=1, max_length=4)

    @model_validator(mode="after")
    def _numbering(self) -> "ListeningData":
        n = 1
        for s in self.sections:
            n = _check_numbering(s.question_groups, n)
        return self


class Paragraph(Strict):
    label: str | None = None
    text: str = Field(min_length=1)


class ReadingPassage(Strict):
    number: int = Field(ge=1, le=5)
    title: str
    subtitle: str | None = None
    paragraphs: list[Paragraph] = Field(min_length=1)
    question_groups: list[QuestionGroup] = Field(min_length=1)


class ReadingData(BaseData):
    duration_minutes: int = 60
    passages: list[ReadingPassage] = Field(min_length=1, max_length=5)

    @model_validator(mode="after")
    def _numbering(self) -> "ReadingData":
        n = 1
        for p in self.passages:
            n = _check_numbering(p.question_groups, n)
        return self


class Series(Strict):
    name: str
    values: list[float]


class ChartVisual(Strict):
    kind: Literal["bar", "line", "pie", "table"]
    title: str
    x_label: str | None = None
    y_label: str | None = None
    unit: str | None = None
    categories: list[str] = Field(min_length=1)
    series: list[Series] = Field(min_length=1)

    @model_validator(mode="after")
    def _aligned(self) -> "ChartVisual":
        for s in self.series:
            if len(s.values) != len(self.categories):
                raise ValueError(f"series '{s.name}' has {len(s.values)} values for {len(self.categories)} categories")
        return self


class WritingData(BaseData):
    task_type: Literal[1, 2]
    prompt: str = Field(min_length=20)
    instructions: str
    min_words: int = Field(ge=50, le=400)
    time_minutes: int = Field(ge=5, le=60)
    visual: ChartVisual | None = None
    bullets: list[str] = []


class SpeakingPart1(Strict):
    topic: str
    questions: list[str] = Field(min_length=2)


class SpeakingPart2(Strict):
    topic: str
    cue_card: str
    bullets: list[str] = Field(min_length=2)
    preparation_seconds: int = 60
    speaking_seconds: int = 120


class SpeakingData(BaseData):
    part1: SpeakingPart1
    part2: SpeakingPart2
    part3: SpeakingPart1


class MockData(BaseData):
    listening: str = Field(pattern=SLUG_RE)
    reading: str = Field(pattern=SLUG_RE)
    writing_task1: str = Field(pattern=SLUG_RE)
    writing_task2: str = Field(pattern=SLUG_RE)
    speaking: str = Field(pattern=SLUG_RE)


DATA_MODELS: dict[str, type[BaseData]] = {
    "listening": ListeningData,
    "reading": ReadingData,
    "writing": WritingData,
    "speaking": SpeakingData,
    "mock": MockData,
}


class ContentDocument(Strict):
    """One content file / one admin create-or-update body."""

    kind: ContentKind
    slug: str = Field(pattern=SLUG_RE, max_length=120)
    title: str = Field(min_length=1, max_length=200)
    module: ContentModule = "both"
    published: bool = True
    data: dict

    @model_validator(mode="after")
    def _validate_data(self) -> "ContentDocument":
        model = DATA_MODELS[self.kind]
        self.data = model.model_validate(self.data).model_dump(mode="json")
        if self.kind == "mock" and self.module == "both":
            raise ValueError("mock exam module must be 'academic' or 'general'")
        return self


def validate_data(kind: str, data: dict) -> dict:
    return DATA_MODELS[kind].model_validate(data).model_dump(mode="json")


def question_groups(kind: str, data: dict) -> list[dict]:
    """All question groups of a listening/reading document, in order."""
    blocks = data.get("sections" if kind == "listening" else "passages", [])
    return [g for b in blocks for g in b.get("question_groups", [])]


def question_count(kind: str, data: dict) -> int:
    if kind not in ("listening", "reading"):
        return 0
    return sum(len(g["questions"]) for g in question_groups(kind, data))


def _main(paths: list[str]) -> int:
    failed = 0
    seen: dict[str, str] = {}
    for p in paths:
        try:
            doc = ContentDocument.model_validate(json.loads(Path(p).read_text(encoding="utf-8")))
            if doc.slug in seen:
                raise ValueError(f"duplicate slug, also in {seen[doc.slug]}")
            seen[doc.slug] = p
            n = question_count(doc.kind, doc.data)
            print(f"OK   {p}  [{doc.kind}] {doc.slug}" + (f"  {n} questions" if n else ""))
        except (ValidationError, ValueError, json.JSONDecodeError) as exc:
            failed += 1
            print(f"FAIL {p}\n{exc}\n")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(_main(sys.argv[1:]))
