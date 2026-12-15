"use client";

import { Search, ShieldCheck, Users, X } from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { BandPill } from "@/components/blocks/band-pill";
import { ConfirmDialog } from "@/components/blocks/confirm-dialog";
import { EmptyState } from "@/components/blocks/empty-state";
import { ErrorAlert } from "@/components/blocks/error-alert";
import { useAuth } from "@/components/providers";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { patch } from "@/lib/api";
import { formatNumber } from "@/lib/admin/admin-utils";
import { formatRelative } from "@/lib/study/dates";
import { useApiData } from "@/lib/study/use-api-data";
import type { AdminUser } from "@/lib/types";
import { cn, formatDate } from "@/lib/utils";

import { useDebounced } from "./use-debounced";

type Change = { user: AdminUser; body: { role?: AdminUser["role"]; is_active?: boolean }; text: string; label: string };

export function AdminUsers() {
  const { user: me } = useAuth();
  const [query, setQuery] = React.useState("");
  const q = useDebounced(query.trim());
  const users = useApiData<AdminUser[]>(`/admin/users${q ? `?q=${encodeURIComponent(q)}` : ""}`);
  const [pending, setPending] = React.useState<Set<string>>(new Set());
  const [confirm, setConfirm] = React.useState<Change | null>(null);

  async function apply(u: AdminUser, body: Change["body"]) {
    setPending((s) => new Set(s).add(u.id));
    users.mutate((list) => (list ?? []).map((x) => (x.id === u.id ? { ...x, ...body } : x)));
    try {
      const saved = await patch<AdminUser>(`/admin/users/${u.id}`, body);
      users.mutate((list) => (list ?? []).map((x) => (x.id === u.id ? saved : x)));
      toast.success(`Пользователь ${saved.email} обновлён`);
    } catch (err) {
      users.mutate((list) => (list ?? []).map((x) => (x.id === u.id ? u : x)));
      toast.error(err instanceof Error ? err.message : "Не удалось обновить пользователя");
    } finally {
      setPending((s) => {
        const n = new Set(s);
        n.delete(u.id);
        return n;
      });
    }
  }

  function changeRole(u: AdminUser, role: AdminUser["role"]) {
    if (role === u.role) return;
    setConfirm({
      user: u,
      body: { role },
      label: role === "admin" ? "Сделать администратором" : "Снять права",
      text:
        role === "admin"
          ? `${u.email} получит доступ к админ-панели: пользователям, материалам и журналу ИИ-запросов.`
          : `${u.email} потеряет доступ к админ-панели.`,
    });
  }

  function changeActive(u: AdminUser, active: boolean) {
    if (active) {
      void apply(u, { is_active: true });
      return;
    }
    setConfirm({
      user: u,
      body: { is_active: false },
      label: "Заблокировать",
      text: `${u.email} не сможет войти в аккаунт, пока вы снова его не активируете. Данные сохранятся.`,
    });
  }

  const list = users.data ?? [];

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Поиск по имени или email" className="h-10 pl-9" aria-label="Поиск пользователей" />
          {query && (
            <button onClick={() => setQuery("")} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground" aria-label="Очистить поиск">
              <X className="size-4" />
            </button>
          )}
        </div>
        {users.data && <span className="text-sm text-muted-foreground">Найдено: {formatNumber(list.length)}</span>}
      </div>

      {users.initialLoading ? (
        <Card className="gap-0 p-4">
          {[0, 1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="my-1.5 h-12" />
          ))}
        </Card>
      ) : users.error && !users.data ? (
        <ErrorAlert message={users.error} onRetry={users.reload} />
      ) : !list.length ? (
        <EmptyState icon={Users} title={q ? "Никого не нашли" : "Пользователей пока нет"} description={q ? "Попробуйте другой запрос." : undefined} />
      ) : (
        <Card className={cn("gap-0 overflow-hidden py-0 transition-opacity", users.loading && "opacity-60")}>
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="pl-5">Пользователь</TableHead>
                <TableHead>Роль</TableHead>
                <TableHead>Активен</TableHead>
                <TableHead>Цель</TableHead>
                <TableHead className="text-right">Попыток</TableHead>
                <TableHead>Активность</TableHead>
                <TableHead className="pr-5">Регистрация</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {list.map((u) => {
                const self = u.id === me?.id;
                const busy = pending.has(u.id);
                return (
                  <TableRow key={u.id} className={cn(!u.is_active && "bg-muted/40 text-muted-foreground")}>
                    <TableCell className="pl-5">
                      <div className="flex items-center gap-3">
                        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary/12 text-xs font-semibold text-primary">
                          {(u.name || u.email).slice(0, 2).toUpperCase()}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 font-medium">
                            <span className="max-w-48 truncate">{u.name || "—"}</span>
                            {self && <Badge variant="outline">вы</Badge>}
                          </div>
                          <div className="max-w-56 truncate text-xs text-muted-foreground">{u.email}</div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Select value={u.role} onValueChange={(v) => changeRole(u, v as AdminUser["role"])} disabled={self || busy}>
                        <SelectTrigger className="h-8 w-40" aria-label={`Роль ${u.email}`} title={self ? "Нельзя изменить собственную роль" : undefined}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="user">Пользователь</SelectItem>
                          <SelectItem value="admin">
                            <span className="inline-flex items-center gap-1.5">
                              <ShieldCheck className="size-3.5 text-primary" />
                              Администратор
                            </span>
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    </TableCell>
                    <TableCell>
                      <Switch
                        checked={u.is_active}
                        disabled={self || busy}
                        onCheckedChange={(c) => changeActive(u, c)}
                        aria-label={u.is_active ? `Заблокировать ${u.email}` : `Активировать ${u.email}`}
                      />
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <BandPill band={u.target_band} size="sm" />
                        <span className="text-xs text-muted-foreground">{u.exam_type === "academic" ? "Academic" : "General"}</span>
                      </div>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{formatNumber(u.attempts_count)}</TableCell>
                    <TableCell className="text-muted-foreground">{u.last_activity ? formatRelative(u.last_activity) : "—"}</TableCell>
                    <TableCell className="pr-5 text-muted-foreground">{formatDate(u.created_at)}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </Card>
      )}

      <ConfirmDialog
        open={!!confirm}
        onOpenChange={(o) => !o && setConfirm(null)}
        title={confirm?.label ? `${confirm.label}?` : ""}
        description={confirm?.text}
        confirmLabel={confirm?.label}
        onConfirm={() => {
          if (confirm) void apply(confirm.user, confirm.body);
        }}
      />
    </div>
  );
}
