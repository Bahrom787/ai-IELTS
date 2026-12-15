import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { TooltipProvider } from "@/components/ui/tooltip";

import { TutorView } from "./tutor-view";

vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(window.location.search) }));
vi.mock("@/components/providers", () => ({
  useAuth: () => ({ user: { id: "u1", name: "Анна Иванова", email: "a@example.com", role: "user" }, setUser: vi.fn() }),
}));
const toastError = vi.fn();
vi.mock("sonner", () => ({ toast: { error: (...a: unknown[]) => toastError(...a), success: vi.fn() } }));

type Chunk = { event: string; data: unknown };

/** An SSE response that emits the given chunks; with `hang`, stays open until aborted. */
function sse(chunks: Chunk[], signal?: AbortSignal | null, hang = false) {
  const enc = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const c of chunks) controller.enqueue(enc.encode(`event: ${c.event}\ndata: ${JSON.stringify(c.data)}\n\n`));
      if (!hang) controller.close();
      signal?.addEventListener("abort", () => controller.error(new DOMException("aborted", "AbortError")));
    },
  });
  return new Response(body, { status: 200, headers: { "content-type": "text/event-stream" } });
}

const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json" } });

let streamChunks: Chunk[] = [];
let hang = false;
let streamStatus = 200;

beforeEach(() => {
  window.history.replaceState(null, "", "/tutor");
  streamChunks = [];
  hang = false;
  streamStatus = 200;
  toastError.mockReset();
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      if (url === "/api/ai/status") return json({ configured: true, text_model: "m", audio_model: "a", error: null });
      if (url === "/api/tutor/conversations" && method === "GET") return json([]);
      if (url === "/api/tutor/conversations" && method === "POST") return json({ id: "c1", title: "Draft", updated_at: new Date().toISOString() }, 201);
      if (url === "/api/tutor/conversations/c1/messages") {
        if (streamStatus !== 200) return json({ detail: "ИИ не настроен" }, streamStatus);
        return sse(streamChunks, init?.signal, hang);
      }
      return json({ detail: "not found" }, 404);
    }),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function setup() {
  render(
    <TooltipProvider>
      <TutorView />
    </TooltipProvider>,
  );
  return screen.getByLabelText("Сообщение преподавателю") as HTMLTextAreaElement;
}

describe("TutorView", () => {
  it("creates a conversation and streams the answer", async () => {
    streamChunks = [
      { event: "delta", data: { text: "Present Perfect " } },
      { event: "delta", data: { text: "links past and present." } },
      { event: "done", data: { message_id: "m2", title: "Present Perfect vs Past Simple" } },
    ];
    const input = setup();
    expect(await screen.findByText("Чем помочь, Анна?")).toBeTruthy();

    fireEvent.change(input, { target: { value: "When do I use the present perfect?" } });
    fireEvent.keyDown(input, { key: "Enter" });

    expect(await screen.findByText("Present Perfect links past and present.")).toBeTruthy();
    expect(screen.getByText("When do I use the present perfect?")).toBeTruthy();
    await waitFor(() => expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Present Perfect vs Past Simple"));
    expect(window.location.search).toBe("?c=c1");
    expect(input.value).toBe("");
    expect(toastError).not.toHaveBeenCalled();
  });

  it("keeps Shift+Enter as a newline", () => {
    const input = setup();
    fireEvent.change(input, { target: { value: "line 1" } });
    fireEvent.keyDown(input, { key: "Enter", shiftKey: true });
    expect(input.value).toBe("line 1");
  });

  it("shows server stream errors", async () => {
    streamChunks = [{ event: "error", data: { detail: "Модель перегружена" } }];
    const input = setup();
    fireEvent.change(input, { target: { value: "Hi" } });
    fireEvent.keyDown(input, { key: "Enter" });
    await waitFor(() => expect(toastError).toHaveBeenCalledWith("Модель перегружена"));
  });

  it("restores the question when the request is refused", async () => {
    streamStatus = 503;
    const input = setup();
    fireEvent.change(input, { target: { value: "Explain articles" } });
    fireEvent.keyDown(input, { key: "Enter" });
    await waitFor(() => expect(toastError).toHaveBeenCalledWith("ИИ не настроен"));
    expect(input.value).toBe("Explain articles");
  });

  it("stops a running answer and keeps the partial text", async () => {
    streamChunks = [{ event: "delta", data: { text: "Partial answer" } }];
    hang = true;
    const input = setup();
    fireEvent.change(input, { target: { value: "Long question" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(await screen.findByText("Partial answer")).toBeTruthy();
    await act(async () => {
      fireEvent.click(screen.getByLabelText("Остановить ответ"));
    });
    expect(await screen.findByText("Ответ остановлен")).toBeTruthy();
    expect(screen.getByLabelText("Отправить")).toBeTruthy();
  });
});
