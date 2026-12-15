"use client";

import { Suspense } from "react";

import { RunnerSkeleton } from "@/components/exam/states";
import { SpeakingScreen } from "@/components/speaking/speaking-screen";

export default function SpeakingTopicPage() {
  return (
    <Suspense fallback={<RunnerSkeleton />}>
      <SpeakingScreen />
    </Suspense>
  );
}
