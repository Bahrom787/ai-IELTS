import Link from "next/link";

import { cn } from "@/lib/utils";

export function Logo({ className, href = "/" }: { className?: string; href?: string }) {
  return (
    <Link href={href} className={cn("flex items-center gap-2.5 font-semibold tracking-tight", className)}>
      <span className="grid size-8 place-items-center rounded-xl bg-gradient-to-br from-primary to-[oklch(0.55_0.2_300)] text-[13px] font-bold text-primary-foreground shadow-md shadow-primary/30">
        AI
      </span>
      <span className="text-[17px]">
        IELTS<span className="text-primary">.</span>
      </span>
    </Link>
  );
}
