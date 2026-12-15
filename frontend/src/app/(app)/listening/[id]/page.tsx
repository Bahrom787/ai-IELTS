"use client";

import { Suspense } from "react";

import { RunnerSkeleton } from "@/components/exam/states";
import { ListeningScreen } from "@/components/listening/listening-screen";

export default function ListeningTestPage() {
  return (
    <Suspense fallback={<RunnerSkeleton />}>
      <ListeningScreen />
    </Suspense>
  );
}
