"use client";

import { AudioLines, Headphones, Lock, Pause, Play, RotateCcw, Volume2, VolumeX } from "lucide-react";
import * as React from "react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import type { AttemptMode, ListeningSection } from "@/lib/types";
import { cn, formatDuration } from "@/lib/utils";

import type { TranscriptSpeech } from "./use-speech";

export const SPEEDS = [0.75, 1, 1.25] as const;

export type AudioProgress = { started: boolean; finished: boolean };

function SpeedPicker({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <div className="inline-flex rounded-lg bg-muted p-0.5" role="radiogroup" aria-label="Скорость воспроизведения">
      {SPEEDS.map((s) => (
        <button
          key={s}
          type="button"
          role="radio"
          aria-checked={value === s}
          onClick={() => onChange(s)}
          className={cn(
            "rounded-md px-2 py-1 text-xs font-semibold tabular-nums text-muted-foreground transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
            value === s && "bg-card text-foreground shadow-xs",
          )}
        >
          {s}×
        </button>
      ))}
    </div>
  );
}

function PlayerShell({ children, label, status }: { children: React.ReactNode; label: string; status?: React.ReactNode }) {
  return (
    <div className="relative overflow-hidden rounded-2xl border bg-gradient-to-br from-primary/8 via-card to-chart-2/8 p-4 shadow-xs sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2 text-sm font-semibold">
          <Headphones className="size-4 text-primary" /> {label}
        </span>
        {status}
      </div>
      {children}
    </div>
  );
}

function ExamLockNote({ children }: { children: React.ReactNode }) {
  return (
    <p className="mt-3 flex items-center gap-1.5 text-xs text-muted-foreground">
      <Lock className="size-3.5" /> {children}
    </p>
  );
}

/** Player for an uploaded recording (section.audio_url). Exam mode: one play-through, no seeking, no speed. */
export function FileAudioPlayer({
  src,
  mode,
  progress,
  onStart,
  onFinish,
  speed,
  onSpeedChange,
}: {
  src: string;
  mode: AttemptMode;
  progress: AudioProgress;
  onStart: () => void;
  onFinish: () => void;
  speed: number;
  onSpeedChange: (s: number) => void;
}) {
  const ref = React.useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = React.useState(false);
  const [time, setTime] = React.useState(0);
  const [duration, setDuration] = React.useState(0);
  const [muted, setMuted] = React.useState(false);
  const [error, setError] = React.useState(false);
  const exam = mode === "exam";
  const locked = exam && progress.finished;

  React.useEffect(() => {
    if (ref.current) ref.current.playbackRate = exam ? 1 : speed;
  }, [speed, exam]);

  const toggle = async () => {
    const el = ref.current;
    if (!el || locked) return;
    if (el.paused) {
      // Only one recording at a time.
      document.querySelectorAll("audio").forEach((a) => a !== el && a.pause());
      try {
        await el.play();
        if (!progress.started) onStart();
      } catch {
        setError(true);
      }
    } else if (!exam) {
      el.pause();
    }
  };

  return (
    <PlayerShell
      label="Аудиозапись"
      status={progress.finished ? <span className="text-xs font-medium text-success">Прослушано</span> : playing ? <span className="text-xs font-medium text-primary">Звучит…</span> : null}
    >
      <audio
        ref={ref}
        src={src}
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
        onEnded={() => {
          setPlaying(false);
          onFinish();
        }}
        onError={() => setError(true)}
      />
      {error ? (
        <Alert variant="destructive">
          <AlertTitle>Не удалось воспроизвести запись</AlertTitle>
          <AlertDescription>Проверьте соединение и обновите страницу.</AlertDescription>
        </Alert>
      ) : (
        <>
          <div className="flex items-center gap-3">
            <Button
              size="icon"
              className="size-12 shrink-0 rounded-full"
              onClick={() => void toggle()}
              disabled={locked || (exam && playing)}
              aria-label={playing ? "Пауза" : "Воспроизвести"}
            >
              {playing ? <Pause className="size-5" /> : <Play className="size-5 translate-x-px" />}
            </Button>
            <div className="min-w-0 flex-1">
              <input
                type="range"
                min={0}
                max={duration || 0}
                step={0.1}
                value={time}
                disabled={exam || !duration}
                onChange={(e) => {
                  if (ref.current) ref.current.currentTime = Number(e.target.value);
                }}
                aria-label="Позиция воспроизведения"
                className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-muted accent-primary disabled:cursor-default"
              />
              <div className="mt-1 flex justify-between text-xs tabular-nums text-muted-foreground">
                <span>{formatDuration(time)}</span>
                <span>{duration ? formatDuration(duration) : "--:--"}</span>
              </div>
            </div>
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => {
                if (ref.current) ref.current.muted = !muted;
                setMuted(!muted);
              }}
              aria-label={muted ? "Включить звук" : "Выключить звук"}
            >
              {muted ? <VolumeX /> : <Volume2 />}
            </Button>
          </div>
          {!exam && (
            <div className="mt-3 flex items-center justify-between gap-2">
              <SpeedPicker value={speed} onChange={onSpeedChange} />
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  if (ref.current) ref.current.currentTime = 0;
                }}
              >
                <RotateCcw /> С начала
              </Button>
            </div>
          )}
          {exam && <ExamLockNote>{locked ? "Запись прослушана. В режиме экзамена её можно включить только один раз." : "Режим экзамена: запись звучит один раз, перемотка недоступна."}</ExamLockNote>}
        </>
      )}
    </PlayerShell>
  );
}

/** Player that reads the transcript aloud with browser speech synthesis. */
export function TtsAudioPlayer({
  section,
  speech,
  supported,
  mode,
  progress,
  onStart,
  speed,
  onSpeedChange,
}: {
  section: ListeningSection;
  speech: TranscriptSpeech;
  supported: boolean;
  mode: AttemptMode;
  progress: AudioProgress;
  onStart: () => void;
  speed: number;
  onSpeedChange: (s: number) => void;
}) {
  const exam = mode === "exam";
  const st = speech.state;
  const mine = st.section === section.number;
  const otherPlaying = !mine && st.section != null && st.status === "playing";
  const playing = mine && st.status === "playing";
  const paused = mine && st.status === "paused";
  const total = section.transcript.length;
  const line = mine ? Math.min(st.line, total) : progress.finished ? total : 0;
  const pct = total ? (line / total) * 100 : 0;
  const locked = exam && progress.started && !paused && !playing;

  if (!supported) {
    return (
      <Alert variant="warning">
        <VolumeX />
        <AlertTitle>Синтез речи недоступен в этом браузере</AlertTitle>
        <AlertDescription>
          Для этой части нет аудиозаписи, а браузер не поддерживает озвучивание текста (Web Speech API). Откройте тест в актуальной версии Chrome, Edge или
          Safari.
        </AlertDescription>
      </Alert>
    );
  }

  const start = () => {
    speech.play(section.number, section.transcript, section.voices, 0);
    if (!progress.started) onStart();
  };

  let main: React.ReactNode;
  if (playing) {
    main = (
      <Button size="icon" className="size-12 shrink-0 rounded-full" onClick={speech.pause} disabled={exam} aria-label="Пауза">
        <Pause className="size-5" />
      </Button>
    );
  } else if (paused) {
    main = (
      <Button size="icon" className="size-12 shrink-0 rounded-full" onClick={speech.resume} aria-label="Продолжить">
        <Play className="size-5 translate-x-px" />
      </Button>
    );
  } else {
    main = (
      <Button
        size="icon"
        className="size-12 shrink-0 rounded-full"
        onClick={start}
        disabled={locked || (exam && otherPlaying)}
        aria-label={progress.finished ? "Прослушать ещё раз" : "Воспроизвести"}
      >
        {progress.finished && !exam ? <RotateCcw className="size-5" /> : <Play className="size-5 translate-x-px" />}
      </Button>
    );
  }

  return (
    <PlayerShell
      label="Аудио (синтез речи)"
      status={
        playing ? (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-primary">
            <AudioLines className="size-4 animate-pulse" /> Звучит
          </span>
        ) : progress.finished ? (
          <span className="text-xs font-medium text-success">Прослушано</span>
        ) : null
      }
    >
      <div className="flex items-center gap-3">
        {main}
        <div className="min-w-0 flex-1">
          <Progress value={pct} aria-label="Прогресс аудио" />
          <div className="mt-1.5 flex justify-between gap-2 text-xs text-muted-foreground">
            <span className="tabular-nums">
              Реплика {Math.min(line + (playing || paused ? 1 : 0), total)} из {total}
            </span>
            {playing && st.speaker && <span className="truncate">Говорит: {st.speaker}</span>}
          </div>
        </div>
        {!exam && (mine || progress.started) && (
          <Button variant="ghost" size="icon-sm" onClick={start} aria-label="Начать заново">
            <RotateCcw />
          </Button>
        )}
      </div>
      {!exam && (
        <div className="mt-3 flex items-center justify-between gap-2">
          <SpeedPicker value={speed} onChange={onSpeedChange} />
          {!speech.voicesLoaded && <span className="text-xs text-muted-foreground">Загрузка голосов…</span>}
        </div>
      )}
      {otherPlaying && <p className="mt-3 text-xs text-muted-foreground">Сейчас звучит Part {st.section}. {exam ? "Дождитесь окончания." : "Запуск этой части остановит её."}</p>}
      {exam && (
        <ExamLockNote>
          {locked ? "Часть прослушана. В режиме экзамена аудио звучит только один раз." : "Режим экзамена: аудио звучит один раз, без паузы и перемотки."}
        </ExamLockNote>
      )}
    </PlayerShell>
  );
}
