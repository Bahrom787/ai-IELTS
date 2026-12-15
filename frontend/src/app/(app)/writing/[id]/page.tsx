"use client";

import { Suspense } from "react";

import { RunnerSkeleton } from "@/components/exam/states";
import { WritingScreen } from "@/components/writing/writing-screen";

export default function WritingTaskPage() {
  return (
    <Suspense fallback={<RunnerSkeleton />}>
      <WritingScreen />
    </Suspense>
  );
}
