import type { Metadata } from "next";
import { Suspense } from "react";

import { DashboardView } from "@/components/dashboard/dashboard-view";
import { Page } from "@/components/layout/app-shell";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Обзор" };

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <Page className="space-y-6">
          <Skeleton className="h-56 rounded-3xl" />
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-40 rounded-2xl" />
            ))}
          </div>
        </Page>
      }
    >
      <DashboardView />
    </Suspense>
  );
}
