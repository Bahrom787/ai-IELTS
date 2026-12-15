import { cn, formatBand } from "@/lib/utils";

/** Colour-coded band score chip. */
export function BandPill({ band, className, size = "md" }: { band: number | null | undefined; className?: string; size?: "sm" | "md" | "lg" }) {
  const tone =
    band == null
      ? "bg-muted text-muted-foreground"
      : band >= 7
        ? "bg-success/15 text-success"
        : band >= 5.5
          ? "bg-primary/12 text-primary"
          : "bg-warning/20 text-highlight-foreground dark:text-warning";
  return (
    <span
      className={cn(
        "inline-flex items-center justify-center rounded-lg font-semibold tabular-nums",
        size === "sm" && "h-6 min-w-9 px-1.5 text-xs",
        size === "md" && "h-7 min-w-11 px-2 text-sm",
        size === "lg" && "h-10 min-w-14 px-3 text-lg",
        tone,
        className,
      )}
    >
      {formatBand(band)}
    </span>
  );
}
