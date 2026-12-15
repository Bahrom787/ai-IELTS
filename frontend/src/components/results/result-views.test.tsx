import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import type { ListeningTest, MockResult, ObjectiveResult, SpeakingResult, WritingResult, WritingTask } from "@/lib/types";

import { PromptCard } from "../writing/prompt-card";
import { MockResultView } from "./mock-result";
import { ObjectiveResultView } from "./objective-result";
import { SpeakingResultView } from "./speaking-result";
import { WritingResultView } from "./writing-result";

afterEach(cleanup);

const crit = (band: number) => ({ band, comment: `comment ${band}` });
const stats = { word_count: 120, sentence_count: 8, paragraph_count: 3, avg_sentence_length: 15, unique_word_ratio: 0.6, linking_words: ["however", "moreover"], long_words_ratio: 0.2 };

const writing: WritingResult = {
  type: "writing",
  overall_band: 6.5,
  criteria: { task_achievement: crit(6), coherence_cohesion: crit(7), lexical_resource: crit(6.5), grammatical_range_accuracy: crit(6) },
  summary: "Solid essay.",
  errors: [
    { original: "people is", correction: "people are", explanation: "Plural subject.", category: "grammar" },
    { original: "recieve", correction: "receive", explanation: "Spelling.", category: "spelling" },
    { original: "not in text", correction: "x", explanation: "y", category: "style" },
  ],
  structure: { introduction: "Clear.", body: "Developed.", conclusion: "Brief.", paragraph_feedback: [{ paragraph: 1, comment: "Good opening." }] },
  strengths: ["Clear position"],
  recommendations: ["Vary sentence structure"],
  improved_paragraph: "An improved paragraph.",
  stats,
  under_length: true,
  model: "test-model",
  disclaimer: "Model disclaimer text.",
};

describe("WritingResultView", () => {
  it("renders criteria, highlighted errors and the disclaimer", () => {
    render(<WritingResultView result={writing} essay={"Many people is happy to recieve help."} taskType={2} />);
    expect(screen.getByText("Task Response")).toBeTruthy();
    expect(screen.getByText("Это приблизительная оценка ИИ, а не официальный балл IELTS")).toBeTruthy();
    expect(screen.getByText("Model disclaimer text.")).toBeTruthy();
    expect(screen.getByText("Текст короче требуемого объёма")).toBeTruthy();
    // Located errors become buttons; the missing one is skipped.
    expect(screen.getByRole("button", { name: /Ошибка \(Грамматика\): people is/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Ошибка \(Орфография\): recieve/ })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /not in text/ })).toBeNull();
    expect(screen.getByText("however")).toBeTruthy();
  });

  it("labels the first criterion Task Achievement for Task 1", () => {
    render(<WritingResultView result={{ ...writing, under_length: false }} essay="text" taskType={1} />);
    expect(screen.getByText("Task Achievement")).toBeTruthy();
    expect(screen.queryByText("Текст короче требуемого объёма")).toBeNull();
  });
});

describe("SpeakingResultView", () => {
  it("renders parts, fillers and limitations", () => {
    const r: SpeakingResult = {
      type: "speaking",
      overall_band: 6,
      criteria: { fluency_coherence: crit(6), lexical_resource: crit(6), grammatical_range_accuracy: crit(5.5), pronunciation: crit(6) },
      summary: "Fluent overall.",
      responses: [
        { part: 2, question_index: 0, question: "Describe a meal.", transcript: "I had a meal.", duration_seconds: 95, words_per_minute: 120, audio_notes: "Clear vowels." },
        { part: 1, question_index: 0, question: "Do you cook?", transcript: "Yes, I do.", duration_seconds: 20, words_per_minute: 110, audio_notes: "" },
      ],
      errors: [],
      vocabulary_suggestions: [{ instead_of: "good", try: "delightful" }],
      pronunciation_notes: ["Work on th sounds"],
      recommendations: ["Extend answers"],
      stats: { total_words: 300, words_per_minute: 115, filler_words: { um: 4, like: 2 }, speaking_seconds: 180 },
      limitations: "Pronunciation is judged from limited audio cues.",
      model: "m",
      disclaimer: "AI estimate.",
    };
    render(<SpeakingResultView result={r} />);
    expect(screen.getByText("Pronunciation")).toBeTruthy();
    expect(screen.getByText("Pronunciation is judged from limited audio cues.")).toBeTruthy();
    expect(screen.getByText("Part 1 — Introduction & interview")).toBeTruthy();
    expect(screen.getByText("delightful")).toBeTruthy();
    expect(screen.getByText("Это приблизительная оценка ИИ, а не официальный балл IELTS")).toBeTruthy();
  });
});

const listening: ListeningTest = {
  id: "L",
  kind: "listening",
  slug: "l",
  title: "Test",
  module: "both",
  description: "",
  difficulty: "easy",
  duration_minutes: 30,
  question_count: 2,
  sections: [
    {
      number: 1,
      title: "Booking",
      context: "A call.",
      audio_url: null,
      voices: { A: "female" },
      transcript: [{ speaker: "A", text: "Hello there." }],
      question_groups: [
        { type: "gap_fill", instructions: "Write ONE WORD.", word_limit: 1, questions: [{ number: 1, text: "Name: ____" }] },
        { type: "multiple_choice", instructions: "Choose.", questions: [{ number: 2, text: "Pick", options: [{ key: "A", text: "apple" }, { key: "B", text: "pear" }] }] },
      ],
    },
  ],
};

describe("ObjectiveResultView", () => {
  const result: ObjectiveResult = {
    type: "objective",
    correct: 1,
    total: 2,
    band: 5,
    items: [
      { number: 1, your_answer: "Smith", correct_answers: ["Smith"], is_correct: true, explanation: null },
      { number: 2, your_answer: "A", correct_answers: ["B"], is_correct: false, explanation: "She says pear." },
    ],
    disclaimer: "Approximate band.",
  };

  it("shows answers with option texts, filters mistakes and lists transcripts", () => {
    render(<ObjectiveResultView attempt={{ kind: "listening", mode: "practice", time_spent_seconds: 600, content_title: "Test" }} result={result} test={listening} />);
    const table = screen.getAllByRole("table")[0];
    expect(within(table).getByText("A — apple")).toBeTruthy();
    expect(within(table).getByText("B — pear")).toBeTruthy();
    expect(within(table).getByText("Name: _____")).toBeTruthy();
    expect(screen.getByText("Аудиоскрипты")).toBeTruthy();
    fireEvent.click(screen.getByRole("switch"));
    expect(within(screen.getAllByRole("table")[0]).queryByText("Smith")).toBeNull();
    expect(screen.getByText("Approximate band.")).toBeTruthy();
  });
});

describe("MockResultView", () => {
  it("shows four bands, overall and an incomplete notice", () => {
    const r: MockResult = { type: "mock", bands: { listening: 7, reading: 6.5, writing: null, speaking: 6 }, overall: 6.5, complete: false, disclaimer: "Mock disclaimer." };
    render(<MockResultView result={r} links={{ listening: "/results/x" }} />);
    expect(screen.getByText("Overall Band")).toBeTruthy();
    expect(screen.getByText("Не сдано")).toBeTruthy();
    expect(screen.getByText("Экзамен пройден не полностью")).toBeTruthy();
    expect(screen.getByRole("link", { name: /Listening/ }).getAttribute("href")).toBe("/results/x");
  });
});

describe("PromptCard", () => {
  it("shows GT letter bullets once, before the letter opening", () => {
    const task: WritingTask = {
      id: "w",
      kind: "writing",
      slug: "w",
      title: "Letter",
      module: "general",
      description: "",
      difficulty: "easy",
      task_type: 1,
      prompt: "A friend lent you a camera.\n\nWrite a letter. In your letter\n\n- explain what happened\n- apologise\n\nBegin your letter as follows:\n\nDear Sam,",
      instructions: "Write at least 150 words.",
      min_words: 150,
      time_minutes: 20,
      visual: null,
      bullets: ["explain what happened", "apologise"],
    };
    const { container } = render(<PromptCard task={task} />);
    expect(screen.getAllByText("explain what happened")).toHaveLength(1);
    const text = container.textContent ?? "";
    expect(text.indexOf("apologise")).toBeLessThan(text.indexOf("Begin your letter"));
    expect(text).toContain("Dear Sam,");
  });
});
