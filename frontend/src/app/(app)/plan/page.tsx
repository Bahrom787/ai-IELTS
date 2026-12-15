import type { Metadata } from "next";

import { PlanView } from "@/components/plan/plan-view";

export const metadata: Metadata = { title: "План подготовки" };

export default function PlanPage() {
  return <PlanView />;
}
