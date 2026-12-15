"use client";

import { ArrowRight, Menu } from "lucide-react";
import Link from "next/link";
import * as React from "react";

import { Logo } from "@/components/layout/logo";
import { useAuth } from "@/components/providers";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

const LINKS = [
  { href: "#skills", label: "Навыки" },
  { href: "#ai-feedback", label: "ИИ-проверка" },
  { href: "#features", label: "Возможности" },
  { href: "#how", label: "Как это работает" },
  { href: "#faq", label: "Вопросы" },
];

function AuthButtons({ stacked = false }: { stacked?: boolean }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="h-9 w-40" aria-hidden />;
  if (user)
    return (
      <Button asChild className={stacked ? "w-full" : undefined}>
        <Link href="/dashboard">
          Перейти в кабинет
          <ArrowRight />
        </Link>
      </Button>
    );
  return (
    <div className={stacked ? "flex flex-col gap-2" : "flex items-center gap-2"}>
      <Button asChild variant="ghost" className={stacked ? "w-full" : undefined}>
        <Link href="/login">Войти</Link>
      </Button>
      <Button asChild className={stacked ? "w-full" : undefined}>
        <Link href="/register">Начать бесплатно</Link>
      </Button>
    </div>
  );
}

export function LandingHeader() {
  const [open, setOpen] = React.useState(false);
  return (
    <header className="sticky top-0 z-40 border-b border-transparent bg-background/70 backdrop-blur-xl supports-[backdrop-filter]:bg-background/60">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-4 sm:px-6">
        <Logo />
        <nav className="hidden items-center gap-1 md:flex" aria-label="Разделы страницы">
          {LINKS.map((l) => (
            <a key={l.href} href={l.href} className="rounded-lg px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground">
              {l.label}
            </a>
          ))}
        </nav>
        <div className="ml-auto hidden md:block">
          <AuthButtons />
        </div>
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" className="ml-auto md:hidden" aria-label="Меню">
              <Menu />
            </Button>
          </SheetTrigger>
          <SheetContent side="right" className="p-6">
            <SheetTitle className="sr-only">Меню</SheetTitle>
            <Logo />
            <nav className="mt-8 flex flex-col gap-1">
              {LINKS.map((l) => (
                <a key={l.href} href={l.href} onClick={() => setOpen(false)} className="rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-accent">
                  {l.label}
                </a>
              ))}
            </nav>
            <div className="mt-8">
              <AuthButtons stacked />
            </div>
          </SheetContent>
        </Sheet>
      </div>
    </header>
  );
}
