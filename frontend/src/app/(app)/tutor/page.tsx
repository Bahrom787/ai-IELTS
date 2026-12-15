import type { Metadata } from "next";
import { Suspense } from "react";

import { TutorView } from "@/components/tutor/tutor-view";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "ИИ-преподаватель" };

function TutorFallback() {
  return (
    <div className="flex h-[calc(100dvh-4rem)]">
      <div className="hidden w-72 shrink-0 space-y-2 border-r p-3 xl:block">
        <Skeleton className="h-9 rounded-lg" />
        <Skeleton className="h-12 rounded-xl" />
        <Skeleton className="h-12 rounded-xl" />
      </div>
      <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6">
        <Skeleton className="size-14 rounded-2xl" />
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-4 w-80" />
      </div>
    </div>
  );
}

export default function TutorPage() {
  return (
    <Suspense fallback={<TutorFallback />}>
      <TutorView />
    </Suspense>
  );
}
