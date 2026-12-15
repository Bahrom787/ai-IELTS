import { ChevronRight } from "lucide-react";
import Link from "next/link";

import { BandPill } from "@/components/blocks/band-pill";
import { SKILL_META, STATUS_LABELS } from "@/components/blocks/skill-meta";
import { Badge } from "@/components/ui/badge";
import type { AttemptSummary } from "@/lib/types";
import { formatRelative } from "@/lib/study/dates";
import { cn, SKILL_LABELS } from "@/lib/utils";

/** Compact list of attempts linking to their result pages. */
export function AttemptList({ attempts }: { attempts: AttemptSummary[] }) {
  return (
    <ul className="divide-y">
      {attempts.map((a) => {
        const meta = SKILL_META[a.kind];
        const status = STATUS_LABELS[a.status];
        return (
          <li key={a.id}>
            <Link href={`/results/${a.id}`} className="group flex items-center gap-3 px-6 py-3 transition-colors hover:bg-muted/50">
              <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl", meta.soft)}>
                <meta.icon className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium">{a.content_title}</div>
                <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                  <span>{SKILL_LABELS[a.kind]}</span>
                  <span aria-hidden>·</span>
                  <span>{formatRelative(a.submitted_at ?? a.started_at)}</span>
                  {a.score != null && a.max_score != null && (
                    <>
                      <span aria-hidden>·</span>
                      <span>
                        {a.score}/{a.max_score}
                      </span>
                    </>
                  )}
                </div>
              </div>
              {a.status === "completed" ? <BandPill band={a.band} size="sm" /> : <Badge variant={status.variant}>{status.label}</Badge>}
              <ChevronRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
