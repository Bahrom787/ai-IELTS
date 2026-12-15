"use client";

import { Bot, FileStack, LayoutDashboard, ShieldCheck, Users } from "lucide-react";
import { useSearchParams } from "next/navigation";
import * as React from "react";

import { Page, PageHeader } from "@/components/layout/app-shell";
import { useRequireUser } from "@/components/providers";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

import { AdminAIUsage } from "./admin-ai-usage";
import { AdminContentTab } from "./admin-content";
import { AdminOverview } from "./admin-overview";
import { AdminUsers } from "./admin-users";

const TABS = [
  { value: "overview", label: "Обзор", icon: LayoutDashboard },
  { value: "users", label: "Пользователи", icon: Users },
  { value: "content", label: "Материалы", icon: FileStack },
  { value: "ai", label: "ИИ-запросы", icon: Bot },
] as const;

type TabValue = (typeof TABS)[number]["value"];

function isTab(v: string | null): v is TabValue {
  return TABS.some((t) => t.value === v);
}

export function AdminView() {
  const { user } = useRequireUser({ admin: true });
  const params = useSearchParams();
  const initial = params.get("tab");
  const [tab, setTab] = React.useState<TabValue>(isTab(initial) ? initial : "overview");

  function changeTab(v: string) {
    if (!isTab(v)) return;
    setTab(v);
    const url = new URL(window.location.href);
    if (v === "overview") url.searchParams.delete("tab");
    else url.searchParams.set("tab", v);
    window.history.replaceState(null, "", url.pathname + url.search);
  }

  // Non-admins are redirected by useRequireUser; render nothing sensitive meanwhile.
  if (!user || user.role !== "admin")
    return (
      <Page className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-40" />
      </Page>
    );

  return (
    <Page className="max-w-7xl">
      <PageHeader
        title="Админ-панель"
        description="Пользователи, учебные материалы и журнал обращений к ИИ."
        actions={
          <Badge variant="secondary" className="px-3 py-1">
            <ShieldCheck />
            Администратор
          </Badge>
        }
      />
      <Tabs value={tab} onValueChange={changeTab} className="gap-6">
        <div className="-mx-1 overflow-x-auto px-1">
          <TabsList className="h-11">
            {TABS.map((t) => (
              <TabsTrigger key={t.value} value={t.value} className="px-4">
                <t.icon />
                {t.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
        <TabsContent value="overview">
          <AdminOverview />
        </TabsContent>
        <TabsContent value="users">
          <AdminUsers />
        </TabsContent>
        <TabsContent value="content">
          <AdminContentTab />
        </TabsContent>
        <TabsContent value="ai">
          <AdminAIUsage />
        </TabsContent>
      </Tabs>
    </Page>
  );
}
