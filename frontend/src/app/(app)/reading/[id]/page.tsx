"use client";

import { Suspense } from "react";

import { RunnerSkeleton } from "@/components/exam/states";
import { ReadingScreen } from "@/components/reading/reading-screen";

export default function ReadingTestPage() {
  return (
    <Suspense fallback={<RunnerSkeleton />}>
      <ReadingScreen />
    </Suspense>
  );
}
