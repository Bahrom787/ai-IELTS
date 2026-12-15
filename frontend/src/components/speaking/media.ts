"use client";

import * as React from "react";

import { chunkText, pickVoice } from "@/components/listening/tts";
import { useVoices } from "@/components/listening/use-speech";

const noopSubscribe = () => () => undefined;

// ------------------------------------------------------------------ microphone

export type MicStatus = "idle" | "requesting" | "ready" | "denied" | "unsupported" | "error";

function recordingSupported() {
  return typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia && typeof window !== "undefined" && typeof window.MediaRecorder !== "undefined";
}

/** True when getUserMedia and MediaRecorder exist (true during SSR to avoid a warning flash). */
export function useRecordingSupported() {
  return React.useSyncExternalStore(noopSubscribe, recordingSupported, () => true);
}

/** Microphone access shared by the mic check and the runner. Tracks are stopped on unmount. */
export function useMicrophone() {
  const [status, setStatus] = React.useState<MicStatus>("idle");
  const [stream, setStream] = React.useState<MediaStream | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const streamRef = React.useRef<MediaStream | null>(null);

  const request = React.useCallback(async () => {
    if (!recordingSupported()) {
      setStatus("unsupported");
      return null;
    }
    if (streamRef.current?.active) {
      setStatus("ready");
      return streamRef.current;
    }
    setStatus("requesting");
    setError(null);
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
      streamRef.current = s;
      setStream(s);
      setStatus("ready");
      s.getAudioTracks()[0]?.addEventListener("ended", () => {
        setStatus("error");
        setError("Микрофон отключён. Подключите его и нажмите «Проверить микрофон» ещё раз.");
      });
      return s;
    } catch (e) {
      const name = e instanceof DOMException ? e.name : "";
      if (name === "NotAllowedError" || name === "SecurityError") {
        setStatus("denied");
        setError("Доступ к микрофону запрещён. Разрешите его в настройках сайта (значок замка в адресной строке) и попробуйте снова.");
      } else if (name === "NotFoundError" || name === "OverconstrainedError") {
        setStatus("error");
        setError("Микрофон не найден. Подключите микрофон или гарнитуру.");
      } else {
        setStatus("error");
        setError("Не удалось включить микрофон. Возможно, он занят другим приложением.");
      }
      return null;
    }
  }, []);

  React.useEffect(
    () => () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    },
    [],
  );

  return { status, stream, error, request };
}

export type Microphone = ReturnType<typeof useMicrophone>;

// ------------------------------------------------------------------ recorder

const MIME_CANDIDATES = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus", "audio/ogg"];

function pickMime(): string | undefined {
  if (typeof MediaRecorder === "undefined" || typeof MediaRecorder.isTypeSupported !== "function") return undefined;
  return MIME_CANDIDATES.find((m) => MediaRecorder.isTypeSupported(m));
}

export type Recording = { blob: Blob; seconds: number };

/**
 * MediaRecorder wrapper. start() begins a take that ends with stop(), cancel() or the time limit;
 * onDone receives the recorded blob (not called after cancel()).
 */
export function useRecorder(stream: MediaStream | null) {
  const [startedAt, setStartedAt] = React.useState<number | null>(null);
  const recRef = React.useRef<MediaRecorder | null>(null);
  const timerRef = React.useRef<number | undefined>(undefined);
  const cancelledRef = React.useRef(false);

  const stop = React.useCallback(() => {
    window.clearTimeout(timerRef.current);
    const r = recRef.current;
    if (r && r.state !== "inactive") r.stop();
  }, []);

  const cancel = React.useCallback(() => {
    cancelledRef.current = true;
    stop();
  }, [stop]);

  const start = React.useCallback(
    (maxSeconds: number, onDone: (r: Recording) => void): boolean => {
      if (!stream || recRef.current) return false;
      let rec: MediaRecorder;
      try {
        const mimeType = pickMime();
        rec = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      } catch {
        return false;
      }
      const chunks: Blob[] = [];
      const t0 = performance.now();
      cancelledRef.current = false;
      rec.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunks.push(e.data);
      };
      rec.onstop = () => {
        window.clearTimeout(timerRef.current);
        recRef.current = null;
        setStartedAt(null);
        if (cancelledRef.current) return;
        const seconds = (performance.now() - t0) / 1000;
        onDone({ blob: new Blob(chunks, { type: rec.mimeType || chunks[0]?.type || "audio/webm" }), seconds });
      };
      recRef.current = rec;
      rec.start(1000);
      setStartedAt(Date.now());
      timerRef.current = window.setTimeout(stop, maxSeconds * 1000);
      return true;
    },
    [stream, stop],
  );

  React.useEffect(
    () => () => {
      cancelledRef.current = true;
      window.clearTimeout(timerRef.current);
      const r = recRef.current;
      if (r && r.state !== "inactive") r.stop();
    },
    [],
  );

  return { recording: startedAt != null, startedAt, start, stop, cancel };
}

/** Current time, re-rendered every `ms` while active (for countdowns). */
export function useNow(active: boolean, ms = 250) {
  const [now, setNow] = React.useState(() => Date.now());
  React.useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => setNow(Date.now()), ms);
    return () => window.clearInterval(id);
  }, [active, ms]);
  return now;
}

// ------------------------------------------------------------------ examiner voice

function hasSpeech() {
  return typeof window !== "undefined" && "speechSynthesis" in window && typeof window.SpeechSynthesisUtterance !== "undefined";
}

/** Examiner voice (en-GB preferred). speak() resolves true when finished, false when cancelled or unsupported. */
export function useExaminer() {
  const voices = useVoices();
  const supported = React.useSyncExternalStore(noopSubscribe, hasSpeech, () => true);
  const [speaking, setSpeaking] = React.useState(false);
  const runRef = React.useRef(0);
  const voicesRef = React.useRef(voices);
  const utterRef = React.useRef<SpeechSynthesisUtterance | null>(null);

  React.useEffect(() => {
    voicesRef.current = voices;
  }, [voices]);

  const cancel = React.useCallback(() => {
    runRef.current += 1;
    if (hasSpeech()) window.speechSynthesis.cancel();
    setSpeaking(false);
  }, []);

  const speak = React.useCallback(
    (text: string): Promise<boolean> => {
      if (!hasSpeech()) return Promise.resolve(false);
      runRef.current += 1;
      const run = runRef.current;
      const synth = window.speechSynthesis;
      synth.cancel();
      const voice = pickVoice(voicesRef.current, "female");
      const chunks = chunkText(text);
      setSpeaking(true);
      return new Promise<boolean>((resolve) => {
        let i = 0;
        let guard: number | undefined;
        const finish = (ok: boolean) => {
          window.clearTimeout(guard);
          if (runRef.current === run) setSpeaking(false);
          resolve(ok);
        };
        const next = () => {
          window.clearTimeout(guard);
          if (runRef.current !== run) return finish(false);
          if (i >= chunks.length) return finish(true);
          const chunk = chunks[i++];
          const u = new SpeechSynthesisUtterance(chunk);
          if (voice) u.voice = voice as SpeechSynthesisVoice;
          u.lang = voice?.lang ?? "en-GB";
          u.rate = 0.95;
          u.onend = next;
          u.onerror = () => next();
          utterRef.current = u;
          // Some browsers never fire onend: continue after a generous estimate.
          guard = window.setTimeout(next, 4000 + chunk.length * 110);
          synth.speak(u);
        };
        window.setTimeout(next, 60);
      });
    },
    [],
  );

  React.useEffect(() => () => cancel(), [cancel]);

  return { supported, speaking, speak, cancel };
}

// ------------------------------------------------------------------ live captions (browser speech recognition)

type RecognitionResultList = ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;
interface RecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: { resultIndex: number; results: RecognitionResultList }) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type RecognitionCtor = new () => RecognitionLike;

function recognitionCtor(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function useCaptionsSupported() {
  return React.useSyncExternalStore(noopSubscribe, () => recognitionCtor() != null, () => false);
}

/** Rough live captions while `active`. Only for the candidate's feedback — never used for scoring. */
export function useLiveCaptions(active: boolean) {
  const [state, setState] = React.useState({ final: "", interim: "" });
  React.useEffect(() => {
    const Ctor = recognitionCtor();
    if (!active || !Ctor) return;
    let stopped = false;
    let finalText = "";
    const rec = new Ctor();
    rec.lang = "en-GB";
    rec.continuous = true;
    rec.interimResults = true;
    rec.onresult = (e) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) finalText += `${r[0].transcript.trim()} `;
        else interim += r[0].transcript;
      }
      setState({ final: finalText, interim });
    };
    rec.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") stopped = true;
    };
    rec.onend = () => {
      // Chrome ends recognition after silence; restart while the answer is being recorded.
      if (!stopped) {
        try {
          rec.start();
        } catch {
          /* already started */
        }
      }
    };
    try {
      rec.start();
    } catch {
      /* ignore */
    }
    return () => {
      stopped = true;
      rec.onend = null;
      try {
        rec.abort();
      } catch {
        /* ignore */
      }
      setState({ final: "", interim: "" });
    };
  }, [active]);
  return `${state.final}${state.interim}`.trim();
}
