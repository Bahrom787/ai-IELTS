import { cn, formatBand } from "@/lib/utils";

export type BandTone = "success" | "primary" | "warning" | "destructive" | "muted";

export function bandTone(band: number | null | undefined): BandTone {
  if (band == null) return "muted";
  if (band >= 7) return "success";
  if (band >= 5.5) return "primary";
  if (band >= 4) return "warning";
  return "destructive";
}

const TONE_CLASSES: Record<BandTone, string> = {
  success: "bg-success/15 text-success ring-success/25",
  primary: "bg-primary/10 text-primary ring-primary/20",
  warning: "bg-warning/20 text-highlight-foreground ring-warning/30 dark:text-warning",
  destructive: "bg-destructive/12 text-destructive ring-destructive/20",
  muted: "bg-muted text-muted-foreground ring-border",
};

export const BAND_TEXT_CLASSES: Record<BandTone, string> = {
  success: "text-success",
  primary: "text-primary",
  warning: "text-highlight-foreground dark:text-warning",
  destructive: "text-destructive",
  muted: "text-muted-foreground",
};

/** Small pill with a band score coloured by level. */
export function BandBadge({ band, size = "md", className, label }: { band: number | null | undefined; size?: "sm" | "md" | "lg"; className?: string; label?: string }) {
  const tone = bandTone(band);
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full font-semibold tabular-nums ring-1 ring-inset",
        size === "sm" && "px-2 py-0.5 text-xs",
        size === "md" && "px-2.5 py-0.5 text-sm",
        size === "lg" && "px-4 py-1.5 text-lg",
        TONE_CLASSES[tone],
        className,
      )}
      aria-label={`Band ${formatBand(band)}`}
    >
      {label && <span className="font-medium opacity-75">{label}</span>}
      {formatBand(band)}
    </span>
  );
}

/** Large circular band score used on result pages. */
export function BandRing({ band, size = 132, caption = "Band" }: { band: number | null | undefined; size?: number; caption?: string }) {
  const tone = bandTone(band);
  const pct = band == null ? 0 : Math.min(1, band / 9);
  const stroke = 10;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const color =
    tone === "success" ? "var(--success)" : tone === "primary" ? "var(--primary)" : tone === "warning" ? "var(--warning)" : tone === "destructive" ? "var(--destructive)" : "var(--muted-foreground)";
  return (
    <div className="relative inline-grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--muted)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct)}
          className="transition-[stroke-dashoffset] duration-1000 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className={cn("font-serif text-4xl font-semibold tabular-nums leading-none", BAND_TEXT_CLASSES[tone])} style={{ fontSize: size * 0.3 }}>
          {formatBand(band)}
        </span>
        <span className="mt-1 text-xs font-medium uppercase tracking-wider text-muted-foreground">{caption}</span>
      </div>
    </div>
  );
}
