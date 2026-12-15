"use client";

import { AlertCircle, ArrowLeft, RefreshCw } from "lucide-react";
import Link from "next/link";

import { Page } from "@/components/layout/app-shell";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export function RunnerSkeleton() {
  return (
    <Page>
      <div className="space-y-4" aria-busy="true" aria-label="Загрузка">
        <Skeleton className="h-6 w-32" />
        <Skeleton className="h-56 w-full rounded-3xl" />
        <div className="grid gap-3 sm:grid-cols-2">
          <Skeleton className="h-32 rounded-2xl" />
          <Skeleton className="h-32 rounded-2xl" />
        </div>
      </div>
    </Page>
  );
}

export function ErrorState({ message, backHref, onRetry, title = "Не удалось загрузить" }: { message: string; backHref?: string; onRetry?: () => void; title?: string }) {
  return (
    <Page className="max-w-2xl">
      <Alert variant="destructive">
        <AlertCircle />
        <AlertTitle>{title}</AlertTitle>
        <AlertDescription>{message}</AlertDescription>
      </Alert>
      <div className="mt-4 flex gap-2">
        {backHref && (
          <Button variant="outline" asChild>
            <Link href={backHref}>
              <ArrowLeft /> Назад
            </Link>
          </Button>
        )}
        {onRetry && (
          <Button onClick={onRetry}>
            <RefreshCw /> Повторить
          </Button>
        )}
      </div>
    </Page>
  );
}

export function InlineError({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <Alert variant="destructive">
      <AlertCircle />
      <AlertTitle>Ошибка загрузки</AlertTitle>
      <AlertDescription>
        <span>{message}</span>
        {onRetry && (
          <Button size="sm" variant="outline" className="mt-2 w-fit" onClick={onRetry}>
            <RefreshCw /> Повторить
          </Button>
        )}
      </AlertDescription>
    </Alert>
  );
}

export function EmptyState({ icon: Icon, title, description, action }: { icon: React.ComponentType<{ className?: string }>; title: string; description?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed bg-card/50 px-6 py-12 text-center">
      <span className="grid size-12 place-items-center rounded-2xl bg-muted text-muted-foreground">
        <Icon className="size-6" />
      </span>
      <h3 className="mt-4 font-semibold">{title}</h3>
      {description && <p className="mt-1 max-w-sm text-sm text-muted-foreground">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
