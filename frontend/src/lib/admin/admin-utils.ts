// Pure helpers for the admin panel (labels, usage summaries, upload checks).
import type { AdminStats, AIUsage, AttemptKind } from "@/lib/types";

export const AI_FEATURE_LABELS: Record<string, string> = {
  writing_eval: "Проверка Writing",
  speaking_eval: "Проверка Speaking",
  transcribe: "Распознавание речи",
  tutor: "ИИ-преподаватель",
  explain: "Объяснение слова",
  plan: "План подготовки",
};

export function featureLabel(feature: string): string {
  return AI_FEATURE_LABELS[feature] ?? feature;
}

export interface UsageSummary {
  total: number;
  errors: number;
  errorRate: number; // 0..100, integer
  avgLatencyMs: number | null;
  p95LatencyMs: number | null;
  tokens: number;
}

export function summarizeUsage(rows: AIUsage[]): UsageSummary {
  const total = rows.length;
  const errors = rows.filter((r) => r.status === "error").length;
  const latencies = rows.map((r) => r.latency_ms).filter((n) => Number.isFinite(n)).sort((a, b) => a - b);
  const tokens = rows.reduce((s, r) => s + (r.prompt_tokens ?? 0) + (r.completion_tokens ?? 0), 0);
  const avg = latencies.length ? Math.round(latencies.reduce((s, n) => s + n, 0) / latencies.length) : null;
  const p95 = latencies.length ? latencies[Math.min(latencies.length - 1, Math.ceil(latencies.length * 0.95) - 1)] : null;
  return { total, errors, errorRate: total ? Math.round((errors / total) * 100) : 0, avgLatencyMs: avg, p95LatencyMs: p95, tokens };
}

/** "850 мс", "2,4 с". */
export function formatLatency(ms: number | null | undefined): string {
  if (ms == null || !Number.isFinite(ms)) return "—";
  if (ms < 1000) return `${Math.round(ms)} мс`;
  return `${(ms / 1000).toLocaleString("ru-RU", { maximumFractionDigits: 1 })} с`;
}

/** "12 345" with a thin grouping, "—" for null. */
export function formatNumber(n: number | null | undefined): string {
  return n == null ? "—" : n.toLocaleString("ru-RU");
}

const KIND_ORDER: AttemptKind[] = ["listening", "reading", "writing", "speaking", "mock"];

/** Attempts by kind as chart rows in a stable order (missing kinds = 0). */
export function attemptsByKindRows(stats: Pick<AdminStats, "attempts_by_kind">, labels: Record<AttemptKind, string>): { kind: string; count: number }[] {
  return KIND_ORDER.map((k) => ({ kind: labels[k], count: stats.attempts_by_kind?.[k] ?? 0 }));
}

export const AUDIO_MAX_BYTES = 30 * 1024 * 1024;
export const AUDIO_EXTENSIONS = ["mp3", "wav", "ogg", "m4a"];
export const AUDIO_ACCEPT = ".mp3,.wav,.ogg,.m4a,audio/mpeg,audio/wav,audio/x-wav,audio/ogg,audio/mp4,audio/x-m4a";

/** Client-side check before uploading a listening recording. Returns an error message or null. */
export function validateAudioFile(file: { name: string; size: number }): string | null {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (!AUDIO_EXTENSIONS.includes(ext)) return "Поддерживаются файлы MP3, WAV, OGG и M4A";
  if (file.size <= 0) return "Файл пустой";
  if (file.size > AUDIO_MAX_BYTES) return "Файл больше 30 МБ";
  return null;
}

/** "4,2 МБ" */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} Б`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toLocaleString("ru-RU", { maximumFractionDigits: 0 })} КБ`;
  return `${(bytes / 1024 / 1024).toLocaleString("ru-RU", { maximumFractionDigits: 1 })} МБ`;
}
