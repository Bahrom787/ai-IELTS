import { describe, expect, it } from "vitest";

import type { ConversationSummary } from "@/lib/types";

import {
  appendDelta,
  type ChatMessage,
  draftTitle,
  finishMessage,
  groupConversations,
  isLocalId,
  isSendKey,
  localId,
  sortConversations,
  upsertConversation,
} from "./chat";

const msg = (id: string, content: string, extra: Partial<ChatMessage> = {}): ChatMessage => ({
  id,
  role: "assistant",
  content,
  created_at: "2026-12-15T10:00:00Z",
  ...extra,
});

describe("message updates", () => {
  it("appends deltas to the right message only", () => {
    const list = [msg("a", "Hi"), msg("b", "Hel")];
    const out = appendDelta(list, "b", "lo");
    expect(out.map((m) => m.content)).toEqual(["Hi", "Hello"]);
    expect(out[0]).toBe(list[0]);
    expect(appendDelta(list, "b", "")).toBe(list);
  });

  it("finishes a streamed message with the server id", () => {
    const out = finishMessage([msg("tmp", "Answer", { pending: true })], "tmp", { serverId: "srv" });
    expect(out).toEqual([msg("srv", "Answer", { pending: false, state: undefined })]);
  });

  it("drops an empty failed reply but keeps partial text", () => {
    expect(finishMessage([msg("tmp", "  ", { pending: true })], "tmp", { state: "error" })).toEqual([]);
    const kept = finishMessage([msg("tmp", "Part", { pending: true })], "tmp", { state: "stopped" });
    expect(kept[0]).toMatchObject({ id: "tmp", content: "Part", pending: false, state: "stopped" });
  });

  it("creates distinct local ids", () => {
    const a = localId("user");
    const b = localId("user");
    expect(a).not.toBe(b);
    expect(isLocalId(a)).toBe(true);
    expect(isLocalId("6f1c")).toBe(false);
  });
});

describe("conversations", () => {
  const c = (id: string, updated_at: string): ConversationSummary => ({ id, title: id, updated_at });

  it("upserts to the top without duplicates", () => {
    const out = upsertConversation([c("a", "1"), c("b", "2")], { id: "b", title: "B!", updated_at: "3" });
    expect(out.map((x) => x.id)).toEqual(["b", "a"]);
    expect(out[0].title).toBe("B!");
  });

  it("sorts newest first", () => {
    expect(sortConversations([c("old", "2026-01-01T00:00:00Z"), c("new", "2026-02-01T00:00:00Z")]).map((x) => x.id)).toEqual(["new", "old"]);
  });

  it("groups by calendar day", () => {
    const now = new Date(2026, 11, 15, 12, 0);
    const groups = groupConversations(
      [
        c("today", new Date(2026, 11, 15, 9).toISOString()),
        c("yesterday", new Date(2026, 11, 14, 23).toISOString()),
        c("week", new Date(2026, 11, 11).toISOString()),
        c("old", new Date(2026, 10, 1).toISOString()),
      ],
      now,
    );
    expect(groups.map((g) => [g.label, g.items.map((i) => i.id)])).toEqual([
      ["Сегодня", ["today"]],
      ["Вчера", ["yesterday"]],
      ["На этой неделе", ["week"]],
      ["Ранее", ["old"]],
    ]);
  });
});

describe("composer helpers", () => {
  it("sends on Enter only", () => {
    expect(isSendKey({ key: "Enter", shiftKey: false })).toBe(true);
    expect(isSendKey({ key: "Enter", shiftKey: true })).toBe(false);
    expect(isSendKey({ key: "Enter", shiftKey: false, nativeEvent: { isComposing: true } })).toBe(false);
    expect(isSendKey({ key: "a", shiftKey: false })).toBe(false);
  });

  it("builds a short draft title", () => {
    expect(draftTitle("  How   do I use\nthe present perfect?  ")).toBe("How do I use the present perfect?");
    expect(draftTitle("")).toBe("Новый диалог");
    expect(draftTitle("a".repeat(60), 10)).toBe("aaaaaaaaa…");
  });
});
