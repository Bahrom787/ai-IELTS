import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { TooltipProvider } from "@/components/ui/tooltip";
import type { Attempt, ReadingTest, SpeakingTopic, WritingTask } from "@/lib/types";

import { ReadingRunner } from "../reading/reading-runner";
import { SpeakingRunner } from "../speaking/speaking-runner";
import { WritingRunner } from "../writing/writing-runner";

vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn(), warning: vi.fn() } }));

const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json" } });

type Call = { url: string; method: string; body: unknown };
let calls: Call[] = [];

function attempt(p: Partial<Attempt>): Attempt {
  return {
    id: "a1",
    kind: "reading",
    content_id: "c1",
    content_title: "T",
    module: "academic",
    mode: "practice",
    status: "in_progress",
    score: null,
    max_score: null,
    band: null,
    parent_id: null,
    started_at: "2026-01-01T00:00:00Z",
    submitted_at: null,
    time_spent_seconds: 0,
    answers: {},
    result: null,
    error: null,
    children: [],
    ...p,
  };
}

beforeEach(() => {
  calls = [];
  localStorage.clear();
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      const body = typeof init?.body === "string" ? JSON.parse(init.body) : init?.body;
      calls.push({ url, method, body });
      if (url.endsWith("/ai/status")) return json({ configured: true, text_model: "m", audio_model: "a", error: null });
      if (url.endsWith("/submit")) return json(attempt({ status: "completed" }));
      return json(attempt({}));
    }),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const reading: ReadingTest = {
  id: "c1",
  kind: "reading",
  slug: "r",
  title: "Reading test",
  module: "academic",
  description: "",
  difficulty: "medium",
  duration_minutes: 60,
  question_count: 2,
  passages: [
    {
      number: 1,
      title: "Ice houses",
      subtitle: null,
      paragraphs: [{ label: "A", text: "Ice was stored in winter. It lasted for months." }],
      question_groups: [{ type: "gap_fill", instructions: "ONE WORD", word_limit: 1, questions: [{ number: 1, text: "Ice was stored in ____." }] }],
    },
    {
      number: 2,
      title: "Second",
      subtitle: null,
      paragraphs: [{ label: null, text: "Other text." }],
      question_groups: [{ type: "true_false_not_given", instructions: "TFNG", questions: [{ number: 2, text: "Ice lasted months." }] }],
    },
  ],
};

describe("ReadingRunner", () => {
  it("answers across passages and submits the answers", async () => {
    const onSubmitted = vi.fn();
    render(
      <TooltipProvider>
        <ReadingRunner test={reading} attempt={attempt({})} initialElapsed={0} exitHref="/reading" onSubmitted={onSubmitted} />
      </TooltipProvider>,
    );
    expect(screen.getByText("Ice houses")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Ответ на вопрос 1"), { target: { value: "winter" } });
    fireEvent.click(screen.getByRole("tab", { name: /Passage 2/ }));
    expect(screen.getByText("Second")).toBeTruthy();
    fireEvent.click(screen.getByRole("radio", { name: "TRUE" }));
    fireEvent.click(screen.getByRole("button", { name: /Завершить тест/ }));
    expect(screen.getByText(/Вы ответили на все 2 вопросов/)).toBeTruthy();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Отправить" }));
    });
    await waitFor(() => expect(onSubmitted).toHaveBeenCalled());
    const submit = calls.find((c) => c.url.endsWith("/attempts/a1/submit"));
    expect(submit?.method).toBe("POST");
    expect((submit?.body as { answers: unknown }).answers).toEqual({ "1": "winter", "2": "TRUE" });
  });
});

const task: WritingTask = {
  id: "w1",
  kind: "writing",
  slug: "w",
  title: "Remote work",
  module: "both",
  description: "",
  difficulty: "medium",
  task_type: 2,
  prompt: "Some people think remote work is better. Discuss.",
  instructions: "Write at least 250 words.",
  min_words: 250,
  time_minutes: 40,
  visual: null,
  bullets: [],
};

describe("WritingRunner", () => {
  it("restores a local draft, counts words and submits {text}", async () => {
    localStorage.setItem("ielts-writing-draft-a1", JSON.stringify({ text: "Local draft text here.", savedAt: 1 }));
    const onSubmitted = vi.fn();
    render(
      <TooltipProvider>
        <WritingRunner task={task} attempt={attempt({ kind: "writing", answers: { text: "Server" } })} initialElapsed={0} exitHref="/writing" onSubmitted={onSubmitted} />
      </TooltipProvider>,
    );
    const area = screen.getByLabelText("Ваш ответ") as HTMLTextAreaElement;
    expect(area.value).toBe("Local draft text here.");
    fireEvent.change(area, { target: { value: "One two three.\n\nFour five." } });
    expect(screen.getAllByText(/5 слов/).length).toBeGreaterThan(0);
    expect(screen.getByText(/2 абзаца/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Отправить на проверку/ }));
    expect(screen.getByText(/Меньше минимума/)).toBeTruthy();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Отправить" }));
    });
    await waitFor(() => expect(onSubmitted).toHaveBeenCalled());
    const submit = calls.find((c) => c.url.endsWith("/submit"));
    expect((submit?.body as { answers: unknown }).answers).toEqual({ text: "One two three.\n\nFour five." });
    expect(localStorage.getItem("ielts-writing-draft-a1")).toBeNull();
  });
});

const topic: SpeakingTopic = {
  id: "s1",
  kind: "speaking",
  slug: "s",
  title: "Food",
  module: "both",
  description: "",
  difficulty: "easy",
  part1: { topic: "Cooking", questions: ["Do you cook?"] },
  part2: { topic: "A meal", cue_card: "Describe a meal.", bullets: ["where"], preparation_seconds: 60, speaking_seconds: 120 },
  part3: { topic: "Culture", questions: ["Why share meals?"] },
};

describe("SpeakingRunner", () => {
  const answer = (part: 1 | 2 | 3) => ({ part, question_index: 0, question: "q", transcript: `answer ${part}`, duration_seconds: 30, words_per_minute: 100, audio_notes: "" });

  it("resumes at the end when every answer is stored and submits", async () => {
    const onSubmitted = vi.fn();
    const mic = { status: "idle" as const, stream: null, error: null, request: vi.fn() };
    render(
      <TooltipProvider>
        <SpeakingRunner
          topic={topic}
          attempt={attempt({ kind: "speaking", answers: { responses: [answer(1), answer(2), answer(3)] } })}
          mic={mic}
          initialElapsed={0}
          exitHref="/speaking"
          onSubmitted={onSubmitted}
        />
      </TooltipProvider>,
    );
    expect(screen.getByText("That is the end of the speaking test")).toBeTruthy();
    expect(screen.getByText("answer 2")).toBeTruthy();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /Завершить и получить оценку/ }));
    });
    await waitFor(() => expect(onSubmitted).toHaveBeenCalled());
    expect(calls.find((c) => c.url.endsWith("/submit"))?.body).toEqual({ time_spent_seconds: 0 });
  });

  it("asks for the microphone before continuing a partly answered test", () => {
    const mic = { status: "idle" as const, stream: null, error: null, request: vi.fn() };
    render(
      <TooltipProvider>
        <SpeakingRunner topic={topic} attempt={attempt({ kind: "speaking", answers: { responses: [answer(1)] } })} mic={mic} initialElapsed={0} exitHref="/speaking" onSubmitted={vi.fn()} />
      </TooltipProvider>,
    );
    expect(screen.getByText("Нужен микрофон")).toBeTruthy();
    expect(screen.getByText("Вопрос 2 из 3")).toBeTruthy();
  });
});
