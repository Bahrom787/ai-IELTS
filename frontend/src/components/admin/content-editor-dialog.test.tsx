import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { AdminContent } from "@/lib/types";

import { ContentEditorDialog } from "./content-editor-dialog";

vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

// Radix (Switch) measures itself; jsdom has no ResizeObserver.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function open(onSaved = vi.fn()) {
  render(<ContentEditorDialog open onOpenChange={vi.fn()} item={null} defaultKind="reading" onSaved={onSaved} />);
  return onSaved;
}

describe("ContentEditorDialog", () => {
  it("prefills a valid template and derives the slug from the title", () => {
    open();
    const data = screen.getByLabelText("data") as HTMLTextAreaElement;
    expect(JSON.parse(data.value).passages).toHaveLength(1);
    expect(screen.getByText(/JSON корректен/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Название"), { target: { value: "Academic Reading Test 3" } });
    expect((screen.getByLabelText("Slug") as HTMLInputElement).value).toBe("academic-reading-test-3");
  });

  it("reports JSON syntax errors with a position", async () => {
    open();
    fireEvent.change(screen.getByLabelText("data"), { target: { value: '{\n  "a": 1,\n}' } });
    expect(await screen.findByText(/Строка 3, столбец 1/)).toBeTruthy();
  });

  it("posts the document and lists every 422 error", async () => {
    const fetchMock = vi.fn<(url: RequestInfo | URL, init?: RequestInit) => Promise<Response>>(async () =>
      new Response(
        JSON.stringify({
          detail: [
            { loc: ["body", "slug"], msg: "String should match pattern" },
            { loc: ["body"], msg: "Value error, Q2: answer must be one of ['FALSE', 'NOT GIVEN', 'TRUE']" },
          ],
        }),
        { status: 422, headers: { "content-type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);
    const onSaved = open();
    fireEvent.change(screen.getByLabelText("Название"), { target: { value: "Bees" } });
    fireEvent.click(screen.getByRole("button", { name: "Создать" }));

    expect(await screen.findByText("Сервер не принял материал")).toBeTruthy();
    expect(screen.getByText("slug: String should match pattern")).toBeTruthy();
    expect(screen.getByText("Q2: answer must be one of ['FALSE', 'NOT GIVEN', 'TRUE']")).toBeTruthy();
    expect(onSaved).not.toHaveBeenCalled();

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/admin/content");
    expect(init?.method).toBe("POST");
    const body = JSON.parse(String(init?.body));
    expect(body).toMatchObject({ kind: "reading", slug: "bees", title: "Bees", module: "both", published: false });
    expect(body.data.passages[0].title).toBe("Bees on the Rooftops");
  });

  it("blocks saving an invalid slug on the client", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    open();
    fireEvent.change(screen.getByLabelText("Название"), { target: { value: "Тест" } });
    fireEvent.click(screen.getByRole("button", { name: "Создать" }));
    await waitFor(() => expect(screen.getByText(/Латиница в нижнем регистре/)).toBeTruthy());
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("saves edits with PUT", async () => {
    const item: AdminContent = {
      id: "x1",
      kind: "speaking",
      slug: "speaking-food",
      title: "Food",
      module: "both",
      published: true,
      data: { description: "d", difficulty: "easy" },
      created_at: "2026-01-01T00:00:00Z",
      updated_at: "2026-01-01T00:00:00Z",
    };
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ ...item, title: "Food 2" }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const onSaved = vi.fn();
    render(<ContentEditorDialog open onOpenChange={vi.fn()} item={item} onSaved={onSaved} />);
    fireEvent.change(screen.getByLabelText("Название"), { target: { value: "Food 2" } });
    expect((screen.getByLabelText("Slug") as HTMLInputElement).value).toBe("speaking-food");
    fireEvent.click(screen.getByRole("button", { name: "Сохранить" }));
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(expect.objectContaining({ title: "Food 2" }), false));
    expect(fetchMock).toHaveBeenCalledWith("/api/admin/content/x1", expect.objectContaining({ method: "PUT" }));
  });
});
