import { Check, CloudOff, Loader2 } from "lucide-react";

import { cn } from "@/lib/utils";

import type { SaveStatus } from "./use-autosave";

export function SaveIndicator({ status, className }: { status: SaveStatus; className?: string }) {
  if (status === "idle") return null;
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-xs text-muted-foreground", status === "error" && "text-destructive", className)} aria-live="polite">
      {status === "saving" && <Loader2 className="size-3.5 animate-spin" />}
      {status === "saved" && <Check className="size-3.5 text-success" />}
      {status === "error" && <CloudOff className="size-3.5" />}
      <span className="hidden sm:inline">{status === "saving" ? "Сохранение…" : status === "saved" ? "Сохранено" : "Не сохранено"}</span>
    </span>
  );
}
