// Pure helpers for the AI tutor chat (message list updates, grouping, keyboard handling).
import type { ConversationSummary, TutorMessage } from "@/lib/types";

import { calendarDaysBetween } from "@/lib/study/dates";

/** A message as shown in the UI: server messages plus local streaming state. */
export interface ChatMessage extends TutorMessage {
  /** true while the assistant reply is still streaming in */
  pending?: boolean;
  /** set when the stream failed or was stopped */
  state?: "error" | "stopped";
}

let localSeq = 0;
/** Temporary id for optimistic messages until the server returns a real one. */
export function localId(prefix: "user" | "assistant"): string {
  localSeq += 1;
  return `local-${prefix}-${Date.now().toString(36)}-${localSeq}`;
}

export function isLocalId(id: string): boolean {
  return id.startsWith("local-");
}

/** Appends streamed text to one message. */
export function appendDelta(messages: ChatMessage[], id: string, text: string): ChatMessage[] {
  if (!text) return messages;
  return messages.map((m) => (m.id === id ? { ...m, content: m.content + text } : m));
}

/** Patches one message by id. */
export function patchMessage(messages: ChatMessage[], id: string, patch: Partial<ChatMessage>): ChatMessage[] {
  return messages.map((m) => (m.id === id ? { ...m, ...patch } : m));
}

/**
 * Finishes the streaming assistant message: drops the pending flag, takes the server id,
 * and removes the bubble entirely when nothing arrived and it failed.
 */
export function finishMessage(messages: ChatMessage[], id: string, outcome: { serverId?: string; state?: "error" | "stopped" }): ChatMessage[] {
  const out: ChatMessage[] = [];
  for (const m of messages) {
    if (m.id !== id) {
      out.push(m);
      continue;
    }
    if (!m.content.trim() && outcome.state) continue; // empty failed/stopped reply: drop it
    out.push({ ...m, id: outcome.serverId ?? m.id, pending: false, state: outcome.state });
  }
  return out;
}

/** Moves a conversation to the top with fresh title/time (inserting it when missing). */
export function upsertConversation(list: ConversationSummary[], conv: ConversationSummary): ConversationSummary[] {
  return [conv, ...list.filter((c) => c.id !== conv.id)];
}

/** Newest first. */
export function sortConversations(list: ConversationSummary[]): ConversationSummary[] {
  return [...list].sort((a, b) => (a.updated_at < b.updated_at ? 1 : a.updated_at > b.updated_at ? -1 : 0));
}

export type ConversationGroup = { label: string; items: ConversationSummary[] };

/** Groups conversations (already sorted newest first) into "Сегодня", "Вчера", "На этой неделе", "Ранее". */
export function groupConversations(list: ConversationSummary[], now: Date = new Date()): ConversationGroup[] {
  const order = ["Сегодня", "Вчера", "На этой неделе", "Ранее"];
  const map = new Map<string, ConversationSummary[]>();
  for (const c of list) {
    const d = new Date(c.updated_at);
    const days = Number.isNaN(d.getTime()) ? 999 : calendarDaysBetween(d, now);
    const label = days <= 0 ? order[0] : days === 1 ? order[1] : days < 7 ? order[2] : order[3];
    const items = map.get(label) ?? [];
    items.push(c);
    map.set(label, items);
  }
  return order.filter((l) => map.has(l)).map((label) => ({ label, items: map.get(label)! }));
}

/** Enter sends, Shift+Enter (or IME composition) inserts a newline. */
export function isSendKey(e: { key: string; shiftKey: boolean; isComposing?: boolean; nativeEvent?: { isComposing?: boolean } }): boolean {
  if (e.key !== "Enter" || e.shiftKey) return false;
  return !(e.isComposing || e.nativeEvent?.isComposing);
}

/** Title shown before the server names the conversation. */
export function draftTitle(content: string, max = 48): string {
  const clean = content.replace(/\s+/g, " ").trim();
  if (!clean) return "Новый диалог";
  return clean.length > max ? `${clean.slice(0, max - 1).trimEnd()}…` : clean;
}

/** Maximum message length accepted by the composer. */
export const MAX_MESSAGE_LENGTH = 8000;
