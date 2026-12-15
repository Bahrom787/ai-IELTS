"use client";

import { CheckCircle2, Loader2, Mic, MicOff } from "lucide-react";
import * as React from "react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { type Microphone, useRecordingSupported } from "./media";

/** Live input level bars drawn straight into the DOM (no React re-render per frame). */
export function LevelMeter({ stream, bars = 28, className }: { stream: MediaStream | null; bars?: number; className?: string }) {
  const ref = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    if (!stream || !ref.current) return;
    const w = window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
    const Ctor = w.AudioContext ?? w.webkitAudioContext;
    if (!Ctor) return;
    const ctx = new Ctor();
    void ctx.resume().catch(() => undefined);
    const src = ctx.createMediaStreamSource(stream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    src.connect(analyser);
    const data = new Uint8Array(analyser.fftSize);
    const els = Array.from(ref.current.children) as HTMLElement[];
    const history: number[] = new Array(els.length).fill(0);
    let raf = 0;
    let frame = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      if (frame++ % 3) return;
      analyser.getByteTimeDomainData(data);
      let sum = 0;
      for (let i = 0; i < data.length; i++) {
        const v = (data[i] - 128) / 128;
        sum += v * v;
      }
      const rms = Math.sqrt(sum / data.length);
      const level = Math.min(1, rms * 4.5);
      history.shift();
      history.push(level);
      els.forEach((el, i) => {
        const h = history[i];
        el.style.transform = `scaleY(${Math.max(0.08, h)})`;
        el.style.opacity = String(0.35 + h * 0.65);
      });
    };
    loop();
    return () => {
      cancelAnimationFrame(raf);
      src.disconnect();
      void ctx.close().catch(() => undefined);
    };
  }, [stream]);

  return (
    <div ref={ref} className={cn("flex h-12 items-center gap-1", className)} aria-hidden>
      {Array.from({ length: bars }, (_, i) => (
        <span key={i} className="h-full w-1.5 origin-center rounded-full bg-primary transition-transform duration-75" style={{ transform: "scaleY(0.08)", opacity: 0.35 }} />
      ))}
    </div>
  );
}

/** Mic check card for the speaking intro: request access, show a live level meter. */
export function MicCheck({ mic }: { mic: Microphone }) {
  const supported = useRecordingSupported();

  if (!supported || mic.status === "unsupported") {
    return (
      <Alert variant="destructive">
        <MicOff />
        <AlertTitle>Запись звука не поддерживается</AlertTitle>
        <AlertDescription>Этот браузер не умеет записывать звук (MediaRecorder). Откройте страницу в актуальном Chrome, Edge, Firefox или Safari по HTTPS.</AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="rounded-2xl border bg-card p-5 shadow-xs">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <span
          className={cn(
            "grid size-12 shrink-0 place-items-center rounded-2xl",
            mic.status === "ready" ? "bg-success/15 text-success" : mic.status === "denied" || mic.status === "error" ? "bg-destructive/10 text-destructive" : "bg-primary/10 text-primary",
          )}
        >
          {mic.status === "ready" ? <CheckCircle2 className="size-6" /> : mic.status === "denied" || mic.status === "error" ? <MicOff className="size-6" /> : <Mic className="size-6" />}
        </span>
        <div className="min-w-0 flex-1">
          <div className="font-semibold">Проверка микрофона</div>
          <p className="text-sm text-muted-foreground">
            {mic.status === "ready"
              ? "Скажите что-нибудь — полоски должны двигаться. Если нет, выберите другой микрофон в настройках системы."
              : "Ответы записываются и отправляются на распознавание. Разрешите доступ к микрофону."}
          </p>
        </div>
        {mic.status !== "ready" && (
          <Button onClick={() => void mic.request()} disabled={mic.status === "requesting"} variant={mic.status === "idle" ? "default" : "outline"}>
            {mic.status === "requesting" ? <Loader2 className="animate-spin" /> : <Mic />}
            {mic.status === "idle" || mic.status === "requesting" ? "Проверить микрофон" : "Попробовать снова"}
          </Button>
        )}
      </div>
      {mic.status === "ready" && <LevelMeter stream={mic.stream} className="mt-4 justify-center rounded-xl bg-muted/50 px-4" />}
      {mic.error && mic.status !== "ready" && <p className="mt-3 text-sm text-destructive">{mic.error}</p>}
    </div>
  );
}
