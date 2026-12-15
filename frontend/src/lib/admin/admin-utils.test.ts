import { describe, expect, it } from "vitest";

import type { AIUsage } from "@/lib/types";
import { SKILL_LABELS } from "@/lib/utils";

import { attemptsByKindRows, featureLabel, formatLatency, summarizeUsage, validateAudioFile } from "./admin-utils";

const row = (status: "ok" | "error", latency_ms: number, tokens: [number | null, number | null] = [10, 5]): AIUsage => ({
  id: Math.random().toString(36),
  user_email: null,
  feature: "tutor",
  model: "m",
  status,
  prompt_tokens: tokens[0],
  completion_tokens: tokens[1],
  latency_ms,
  error: status === "error" ? "boom" : null,
  created_at: "2026-12-15T10:00:00Z",
});

describe("summarizeUsage", () => {
  it("computes counts, latency and tokens", () => {
    const s = summarizeUsage([row("ok", 100), row("ok", 300), row("error", 200, [null, null]), row("ok", 1000)]);
    expect(s).toEqual({ total: 4, errors: 1, errorRate: 25, avgLatencyMs: 400, p95LatencyMs: 1000, tokens: 45 });
  });
  it("handles an empty list", () => {
    expect(summarizeUsage([])).toEqual({ total: 0, errors: 0, errorRate: 0, avgLatencyMs: null, p95LatencyMs: null, tokens: 0 });
  });
});

describe("formatting", () => {
  it("formats latency", () => {
    expect(formatLatency(850)).toBe("850 мс");
    expect(formatLatency(2400)).toBe("2,4 с");
    expect(formatLatency(null)).toBe("—");
  });
  it("labels features with a fallback", () => {
    expect(featureLabel("tutor")).toBe("ИИ-преподаватель");
    expect(featureLabel("new_thing")).toBe("new_thing");
  });
});

describe("attemptsByKindRows", () => {
  it("fills missing kinds with zero in a stable order", () => {
    const rows = attemptsByKindRows({ attempts_by_kind: { reading: 3 } as never }, SKILL_LABELS);
    expect(rows.map((r) => r.count)).toEqual([0, 3, 0, 0, 0]);
    expect(rows[4].kind).toBe("Пробный экзамен");
  });
});

describe("validateAudioFile", () => {
  it("checks extension and size", () => {
    expect(validateAudioFile({ name: "part1.MP3", size: 1000 })).toBeNull();
    expect(validateAudioFile({ name: "part1.flac", size: 1000 })).toMatch(/MP3/);
    expect(validateAudioFile({ name: "part1.wav", size: 31 * 1024 * 1024 })).toMatch(/30 МБ/);
    expect(validateAudioFile({ name: "part1.ogg", size: 0 })).toMatch(/пустой/);
  });
});
