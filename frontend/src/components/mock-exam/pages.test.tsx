import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import MockAttemptPage from "@/app/(app)/mock-exams/attempt/[attemptId]/page";
import ResultsHistoryPage from "@/app/(app)/results/page";
import type { Attempt, AttemptSummary, MockExam } from "@/lib/types";

vi.mock("next/navigation", () => ({ useParams: () => ({ attemptId: "PA", id: "PA" }), useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

const json = (data: unknown) => new Response(JSON.stringify(data), { status: 200, headers: { "content-type": "application/json" } });

const summary = (p: Partial<AttemptSummary>): AttemptSummary => ({
  id: "x",
  kind: "listening",
  content_id: "L",
  content_title: "Listening test",
  module: "academic",
  mode: "exam",
  status: "completed",
  score: 30,
  max_score: 40,
  band: 7,
  parent_id: "PA",
  started_at: "2026-01-01T10:00:00Z",
  submitted_at: "2026-01-01T10:40:00Z",
  time_spent_seconds: 1800,
  ...p,
});

const mock: MockExam = {
  id: "M",
  kind: "mock",
  slug: "m",
  title: "Academic Mock 1",
  module: "academic",
  description: "",
  parts: {
    listening: { id: "L", title: "Listening test" },
    reading: { id: "R", title: "Reading test" },
    writing_task1: { id: "W1", title: "Chart" },
    writing_task2: { id: "W2", title: "Essay" },
    speaking: { id: "S", title: "Topic" },
  },
};

let mockAttempt: Attempt;
const posted: string[] = [];

beforeEach(() => {
  posted.length = 0;
  mockAttempt = {
    ...summary({ id: "PA", kind: "mock", content_id: "M", content_title: "Academic Mock 1", status: "in_progress", parent_id: null, score: null, max_score: null, band: null }),
    answers: {},
    result: null,
    error: null,
    children: [summary({ id: "c1" })],
  };
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (init?.method === "POST") {
        posted.push(url);
        return json({ ...mockAttempt, status: "completed", result: { type: "mock", bands: { listening: 7, reading: null, writing: null, speaking: null }, overall: 7, complete: false, disclaimer: "d" } });
      }
      if (url.includes("/content/mock/M")) return json(mock);
      if (url.includes("/attempts/PA")) return json(mockAttempt);
      if (url.includes("/attempts?")) return json([summary({ id: "c1" }), summary({ id: "w", kind: "writing", status: "evaluating", band: null, score: null, max_score: null, parent_id: null })]);
      return json(null);
    }),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("mock exam hub", () => {
  it("lists five parts with start/result links and finishes the exam", async () => {
    render(<MockAttemptPage />);
    await waitFor(() => expect(screen.getByText("Academic Mock 1")).toBeTruthy());
    expect(screen.getByText("Writing Task 1")).toBeTruthy();
    expect(screen.getByText("Writing Task 2")).toBeTruthy();
    expect(screen.getByRole("link", { name: /Разбор/ }).getAttribute("href")).toBe("/results/c1");
    const starts = screen.getAllByRole("link", { name: /Начать/ }).map((l) => l.getAttribute("href"));
    expect(starts).toContain("/reading/R?mock=PA&mode=exam");
    expect(starts).toContain("/writing/W2?mock=PA&mode=exam");
    fireEvent.click(screen.getByRole("button", { name: /Завершить экзамен/ }));
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Отправить" }));
    });
    await waitFor(() => expect(screen.getByText("Overall Band")).toBeTruthy());
    expect(posted[0]).toContain("/attempts/PA/submit");
  });
});

describe("results history", () => {
  it("renders attempts with links", async () => {
    render(<ResultsHistoryPage />);
    await waitFor(() => expect(screen.getAllByText("Listening test").length).toBeGreaterThan(0));
    expect(screen.getAllByText("часть пробного экзамена").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Проверяется").length).toBeGreaterThan(0);
  });
});
