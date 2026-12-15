import type { TranscriptLine } from "@/lib/types";
import { cn } from "@/lib/utils";

const SPEAKER_COLORS = ["text-primary", "text-chart-4", "text-chart-2", "text-highlight-foreground dark:text-highlight", "text-chart-5"];

/** Audio script as a chat-like list with coloured speaker names. */
export function TranscriptView({ lines, className }: { lines: TranscriptLine[]; className?: string }) {
  const speakers = Array.from(new Set(lines.map((l) => l.speaker)));
  return (
    <div className={cn("max-h-[28rem] space-y-3 overflow-y-auto rounded-2xl border bg-muted/30 p-4 text-sm leading-relaxed", className)}>
      {lines.map((l, i) => (
        <p key={i}>
          <span className={cn("mr-2 font-semibold", SPEAKER_COLORS[speakers.indexOf(l.speaker) % SPEAKER_COLORS.length])}>{l.speaker}:</span>
          {l.text}
        </p>
      ))}
    </div>
  );
}
