"use client";

import * as React from "react";

import type { TranscriptLine } from "@/lib/types";

import { assignVoices, chunkText, type Gender, type SpeakerVoice } from "./tts";

const noopSubscribe = () => () => undefined;
const EMPTY: SpeechSynthesisVoice[] = [];
let voiceCache: SpeechSynthesisVoice[] = EMPTY;

function hasSpeech() {
  return typeof window !== "undefined" && "speechSynthesis" in window && typeof window.SpeechSynthesisUtterance !== "undefined";
}

function readVoices() {
  if (!hasSpeech()) return EMPTY;
  const v = window.speechSynthesis.getVoices();
  if (v.length !== voiceCache.length) voiceCache = v;
  return voiceCache;
}

function subscribeVoices(cb: () => void) {
  if (!hasSpeech()) return () => undefined;
  const s = window.speechSynthesis;
  const h = () => {
    readVoices();
    cb();
  };
  s.addEventListener("voiceschanged", h);
  return () => s.removeEventListener("voiceschanged", h);
}

/** True when the browser supports speechSynthesis (true during SSR to avoid a warning flash). */
export function useSpeechSupported() {
  return React.useSyncExternalStore(noopSubscribe, hasSpeech, () => true);
}

/** The browser's speech voices; updates when they finish loading. */
export function useVoices(): SpeechSynthesisVoice[] {
  return React.useSyncExternalStore(subscribeVoices, readVoices, () => EMPTY);
}

export type SpeechStatus = "idle" | "playing" | "paused" | "ended";
export type SpeechState = { section: number | null; line: number; total: number; status: SpeechStatus; speaker: string | null };

type Ctx = { section: number; lines: TranscriptLine[]; assign: Record<string, SpeakerVoice<SpeechSynthesisVoice>> };

/**
 * Plays transcripts line by line with speechSynthesis. One instance per runner, so audio keeps
 * playing while the candidate looks at another part. Pause is implemented as cancel + resume
 * from the current line (speechSynthesis.pause is unreliable in Chrome).
 */
export function useTranscriptSpeech({ rate = 1, onEnded }: { rate?: number; onEnded?: (section: number) => void } = {}) {
  const voices = useVoices();
  const [state, setState] = React.useState<SpeechState>({ section: null, line: 0, total: 0, status: "idle", speaker: null });
  const runRef = React.useRef(0);
  const ctxRef = React.useRef<Ctx | null>(null);
  const lineRef = React.useRef(0);
  const timerRef = React.useRef<number | undefined>(undefined);
  const utterRef = React.useRef<SpeechSynthesisUtterance | null>(null);
  const rateRef = React.useRef(rate);
  const onEndedRef = React.useRef(onEnded);

  React.useEffect(() => {
    rateRef.current = rate;
    onEndedRef.current = onEnded;
  }, [rate, onEnded]);

  const halt = React.useCallback(() => {
    runRef.current += 1;
    window.clearTimeout(timerRef.current);
    if (hasSpeech()) window.speechSynthesis.cancel();
  }, []);

  const speakFrom = React.useCallback(
    (from: number) => {
      const c = ctxRef.current;
      if (!c || !hasSpeech()) return;
      halt();
      const myRun = runRef.current;
      const synth = window.speechSynthesis;

      const step = (li: number) => {
        if (runRef.current !== myRun) return;
        lineRef.current = li;
        if (li >= c.lines.length) {
          setState({ section: c.section, line: c.lines.length, total: c.lines.length, status: "ended", speaker: null });
          onEndedRef.current?.(c.section);
          return;
        }
        const line = c.lines[li];
        setState({ section: c.section, line: li, total: c.lines.length, status: "playing", speaker: line.speaker });
        const sv = c.assign[line.speaker];
        const chunks = chunkText(line.text);
        let ci = 0;
        const next = () => {
          if (runRef.current !== myRun) return;
          if (ci >= chunks.length) {
            timerRef.current = window.setTimeout(() => step(li + 1), 380);
            return;
          }
          const u = new SpeechSynthesisUtterance(chunks[ci++]);
          if (sv?.voice) u.voice = sv.voice;
          u.lang = sv?.voice?.lang ?? "en-GB";
          u.pitch = sv?.pitch ?? 1;
          u.rate = Math.min(2, Math.max(0.5, (sv?.rate ?? 1) * rateRef.current));
          u.onend = next;
          u.onerror = (e) => {
            if (e.error === "interrupted" || e.error === "canceled") return;
            next();
          };
          utterRef.current = u; // keep a reference: Chrome may otherwise drop onend
          synth.speak(u);
        };
        next();
      };
      // Chrome occasionally ignores speak() right after cancel(); start on the next tick.
      timerRef.current = window.setTimeout(() => step(from), 60);
    },
    [halt],
  );

  const play = React.useCallback(
    (section: number, lines: TranscriptLine[], genders: Record<string, Gender>, from = 0) => {
      const speakers = Array.from(new Set(lines.map((l) => l.speaker)));
      ctxRef.current = { section, lines, assign: assignVoices(speakers, genders, voices) };
      setState({ section, line: from, total: lines.length, status: "playing", speaker: lines[from]?.speaker ?? null });
      speakFrom(from);
    },
    [voices, speakFrom],
  );

  const pause = React.useCallback(() => {
    halt();
    setState((s) => (s.status === "playing" ? { ...s, status: "paused" } : s));
  }, [halt]);

  const resume = React.useCallback(() => {
    if (!ctxRef.current) return;
    setState((s) => ({ ...s, status: "playing" }));
    speakFrom(lineRef.current);
  }, [speakFrom]);

  const stop = React.useCallback(() => {
    halt();
    ctxRef.current = null;
    setState({ section: null, line: 0, total: 0, status: "idle", speaker: null });
  }, [halt]);

  React.useEffect(() => () => halt(), [halt]);

  return { state, play, pause, resume, stop, voicesLoaded: voices.length > 0 };
}

export type TranscriptSpeech = ReturnType<typeof useTranscriptSpeech>;
