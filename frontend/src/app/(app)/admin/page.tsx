import type { Metadata } from "next";
import { Suspense } from "react";

import { AdminView } from "@/components/admin/admin-view";
import { Page } from "@/components/layout/app-shell";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Админ-панель", robots: { index: false } };

export default function AdminPage() {
  return (
    <Suspense
      fallback={
        <Page className="max-w-7xl space-y-6">
          <Skeleton className="h-10 w-64" />
          <Skeleton className="h-11 w-[28rem] max-w-full rounded-xl" />
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-24 rounded-2xl" />
            ))}
          </div>
        </Page>
      }
    >
      <AdminView />
    </Suspense>
  );
}
