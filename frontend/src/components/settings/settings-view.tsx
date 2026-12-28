"use client";

import { Bot, CheckCircle2, Eye, EyeOff, KeyRound, Loader2, LogOut, Monitor, Moon, RotateCw, ShieldCheck, Sun, UserRound, XCircle } from "lucide-react";
import { useTheme } from "next-themes";
import * as React from "react";
import { toast } from "sonner";

import { ErrorAlert } from "@/components/blocks/error-alert";
import { Page, PageHeader } from "@/components/layout/app-shell";
import { ProfileForm } from "@/components/profile/profile-form";
import { useAuth } from "@/components/providers";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError, post } from "@/lib/api";
import { useApiData } from "@/lib/study/use-api-data";
import type { AIStatus, User } from "@/lib/types";
import { cn, formatDate } from "@/lib/utils";

import { MIN_PASSWORD_LENGTH, type PasswordErrors, passwordStrength, type PasswordValues, STRENGTH_LABELS, validatePasswordChange } from "./password-utils";

function SectionIcon({ icon: Icon, className }: { icon: React.ElementType; className?: string }) {
  return (
    <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary", className)}>
      <Icon className="size-4" />
    </span>
  );
}

/* ---------------------------------------------------------------- password */

function PasswordField({
  id,
  label,
  value,
  onChange,
  error,
  autoComplete,
}: {
  id: keyof PasswordValues;
  label: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
  autoComplete: string;
}) {
  const [show, setShow] = React.useState(false);
  const inputId = `pw-${id}`;
  return (
    <div className="space-y-1.5">
      <Label htmlFor={inputId}>{label}</Label>
      <div className="relative">
        <Input
          id={inputId}
          type={show ? "text" : "password"}
          autoComplete={autoComplete}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={!!error}
          aria-describedby={error ? `${inputId}-error` : undefined}
          className="h-10 pr-10"
        />
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          className="absolute inset-y-0 right-0 grid w-10 place-items-center text-muted-foreground hover:text-foreground"
          aria-label={show ? "Скрыть пароль" : "Показать пароль"}
        >
          {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
        </button>
      </div>
      {error && (
        <p id={`${inputId}-error`} className="text-xs font-medium text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

const STRENGTH_TONES = ["bg-secondary", "bg-destructive", "bg-warning", "bg-chart-2", "bg-success"];

function PasswordCard() {
  const [values, setValues] = React.useState<PasswordValues>({ current: "", next: "", confirm: "" });
  const [errors, setErrors] = React.useState<PasswordErrors>({});
  const [busy, setBusy] = React.useState(false);
  const strength = passwordStrength(values.next);

  const set = (key: keyof PasswordValues) => (v: string) => {
    setValues((s) => ({ ...s, [key]: v }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const found = validatePasswordChange(values);
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      await post<{ ok: true }>("/auth/change-password", { current_password: values.current, new_password: values.next });
      setValues({ current: "", next: "", confirm: "" });
      toast.success("Пароль изменён");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Не удалось изменить пароль";
      if (err instanceof ApiError && (err.status === 400 || err.status === 401 || err.status === 403)) setErrors({ current: message });
      else if (err instanceof ApiError && err.status === 422) setErrors({ next: message });
      else toast.error(message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader className="flex-row items-center gap-3">
        <SectionIcon icon={KeyRound} className="bg-highlight/20 text-highlight-foreground dark:text-highlight" />
        <div>
          <CardTitle>Пароль</CardTitle>
          <CardDescription className="mt-1">Не короче {MIN_PASSWORD_LENGTH} символов. После смены вы останетесь в системе.</CardDescription>
        </div>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} noValidate className="grid gap-4">
          <PasswordField id="current" label="Текущий пароль" value={values.current} onChange={set("current")} error={errors.current} autoComplete="current-password" />
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <PasswordField id="next" label="Новый пароль" value={values.next} onChange={set("next")} error={errors.next} autoComplete="new-password" />
              {values.next && (
                <div className="flex items-center gap-2" aria-live="polite">
                  <div className="flex flex-1 gap-1" aria-hidden>
                    {[1, 2, 3, 4].map((i) => (
                      <span key={i} className={cn("h-1 flex-1 rounded-full transition-colors", i <= strength ? STRENGTH_TONES[strength] : "bg-secondary")} />
                    ))}
                  </div>
                  <span className="w-16 text-right text-xs text-muted-foreground">{STRENGTH_LABELS[strength] || "Слабый"}</span>
                </div>
              )}
            </div>
            <PasswordField id="confirm" label="Повторите новый пароль" value={values.confirm} onChange={set("confirm")} error={errors.confirm} autoComplete="new-password" />
          </div>
          <div>
            <Button type="submit" disabled={busy}>
              {busy && <Loader2 className="animate-spin" />}
              Изменить пароль
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

/* ---------------------------------------------------------------- theme */

const THEMES = [
  { value: "light", label: "Светлая", icon: Sun },
  { value: "dark", label: "Тёмная", icon: Moon },
  { value: "system", label: "Как в системе", icon: Monitor },
] as const;

function ThemeCard() {
  const { theme, setTheme } = useTheme();
  const current = theme ?? "system";
  return (
    <Card>
      <CardHeader>
        <CardTitle>Оформление</CardTitle>
        <CardDescription>Тема интерфейса сохраняется в этом браузере.</CardDescription>
      </CardHeader>
      <CardContent>
        <div role="radiogroup" aria-label="Тема" className="grid grid-cols-3 gap-2">
          {THEMES.map((t) => {
            const active = current === t.value;
            return (
              <button
                key={t.value}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setTheme(t.value)}
                className={cn(
                  "flex flex-col items-center gap-2 rounded-xl border p-3 text-xs font-medium transition-all outline-none focus-visible:ring-[3px] focus-visible:ring-ring/30",
                  active ? "border-primary bg-primary/5 text-primary ring-1 ring-primary" : "text-muted-foreground hover:border-primary/40 hover:text-foreground",
                )}
              >
                <span
                  className={cn(
                    "grid h-10 w-full place-items-center rounded-lg border",
                    t.value === "light" && "bg-[oklch(0.985_0.004_270)] text-[oklch(0.47_0.2_275)]",
                    t.value === "dark" && "bg-[oklch(0.16_0.02_275)] text-[oklch(0.68_0.17_275)]",
                    t.value === "system" && "bg-gradient-to-r from-[oklch(0.985_0.004_270)] from-50% to-[oklch(0.16_0.02_275)] to-50% text-[oklch(0.55_0.2_275)]",
                  )}
                >
                  <t.icon className="size-4" />
                </span>
                {t.label}
              </button>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}

/* ---------------------------------------------------------------- AI status */

function AIStatusCard() {
  const { data, error, initialLoading, loading, reload } = useApiData<AIStatus>("/ai/status");
  return (
    <Card>
      <CardHeader className="flex-row items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <SectionIcon icon={Bot} />
          <div>
            <CardTitle>ИИ-функции</CardTitle>
            <CardDescription className="mt-1">Состояние подключения к модели</CardDescription>
          </div>
        </div>
        <Button variant="ghost" size="icon-sm" onClick={reload} disabled={loading} aria-label="Обновить статус">
          <RotateCw className={cn(loading && "animate-spin")} />
        </Button>
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        {initialLoading ? (
          <div className="space-y-2">
            <Skeleton className="h-6 w-32" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-2/3" />
          </div>
        ) : error && !data ? (
          <ErrorAlert message={error} onRetry={reload} title="Статус недоступен" />
        ) : data ? (
          <>
            {data.configured ? (
              <Badge variant="success" className="px-3 py-1 text-sm">
                <CheckCircle2 />
                Подключено
              </Badge>
            ) : (
              <Badge variant="destructive" className="px-3 py-1 text-sm">
                <XCircle />
                Не настроено
              </Badge>
            )}
            <dl className="grid gap-2">
              {data.provider && (
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">Где работает</dt>
                  <dd className="truncate text-xs">
                    {data.provider}, {data.local ? "без интернета" : "в интернете"}
                  </dd>
                </div>
              )}
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Текстовая модель</dt>
                <dd className="truncate font-mono text-xs">{data.text_model || "—"}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Аудио-модель</dt>
                <dd className="truncate font-mono text-xs">{data.audio_model || "—"}</dd>
              </div>
            </dl>
            {data.error && <p className="rounded-lg bg-destructive/5 p-2.5 text-xs text-destructive">{data.error}</p>}
            {!data.error && data.audio_error && <p className="rounded-lg bg-muted p-2.5 text-xs text-muted-foreground">{data.audio_error}</p>}
            <p className="text-xs leading-relaxed text-muted-foreground">
              {data.configured
                ? "Проверка Writing и Speaking, чат с преподавателем, объяснение слов и ИИ-план работают. Оценки ИИ приблизительные."
                : "Без ИИ работают Listening, Reading, словарь, карточки и базовый план. Проверка Writing, Speaking и чат станут доступны после настройки ключа администратором."}
            </p>
          </>
        ) : null}
      </CardContent>
    </Card>
  );
}

/* ---------------------------------------------------------------- account */

function AccountCard({ user }: { user: User }) {
  const { logout } = useAuth();
  const initials = (user.name || user.email).slice(0, 2).toUpperCase();
  return (
    <Card className="overflow-hidden pt-0">
      <div className="relative h-20 bg-gradient-to-br from-primary via-[oklch(0.45_0.2_288)] to-[oklch(0.4_0.17_315)]">
        <div className="bg-grid absolute inset-0 opacity-20" aria-hidden />
      </div>
      <CardContent className="-mt-10 space-y-4">
        <span className="relative grid size-16 place-items-center rounded-2xl border-4 border-card bg-primary/15 text-lg font-semibold text-primary backdrop-blur">{initials}</span>
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-serif text-xl font-semibold">{user.name}</span>
            {user.role === "admin" && (
              <Badge variant="secondary">
                <ShieldCheck />
                Администратор
              </Badge>
            )}
          </div>
          <div className="text-sm text-muted-foreground">{user.email}</div>
        </div>
        <Separator />
        <dl className="grid gap-2 text-sm">
          <div className="flex justify-between gap-3">
            <dt className="text-muted-foreground">Модуль</dt>
            <dd>{user.exam_type === "academic" ? "Academic" : "General Training"}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-muted-foreground">В AI IELTS с</dt>
            <dd>{formatDate(user.created_at, { day: "numeric", month: "long", year: "numeric" })}</dd>
          </div>
        </dl>
        <Button variant="outline" className="w-full" onClick={() => void logout()}>
          <LogOut />
          Выйти из аккаунта
        </Button>
      </CardContent>
    </Card>
  );
}

export function SettingsView() {
  const { user } = useAuth();
  if (!user) return null;
  return (
    <Page>
      <PageHeader title="Настройки" description="Профиль, цель подготовки, безопасность и оформление." />
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="min-w-0 space-y-6">
          <Card>
            <CardHeader className="flex-row items-center gap-3">
              <SectionIcon icon={UserRound} />
              <div>
                <CardTitle>Профиль и цель</CardTitle>
                <CardDescription className="mt-1">Эти данные используются для плана подготовки, графиков и перевода слов в словаре.</CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              <div className="mb-5 space-y-1.5">
                <Label htmlFor="pf-email">Email</Label>
                <Input id="pf-email" value={user.email} readOnly disabled className="h-10" />
              </div>
              <ProfileForm key={user.id} user={user} />
            </CardContent>
          </Card>
          <PasswordCard />
        </div>
        <div className="space-y-6">
          <AccountCard user={user} />
          <ThemeCard />
          <AIStatusCard />
        </div>
      </div>
    </Page>
  );
}
