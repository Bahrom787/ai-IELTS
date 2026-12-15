// Converts browser recordings (webm/ogg/mp4 from MediaRecorder) to 16 kHz mono 16-bit PCM WAV,
// the format the backend expects for transcription. Pure helpers are exported for unit tests.

export const TARGET_SAMPLE_RATE = 16_000;

/** Averages channels into one (all channels must have the same length). */
export function downmix(channels: Float32Array[]): Float32Array {
  if (channels.length === 0) return new Float32Array(0);
  if (channels.length === 1) return channels[0];
  const len = Math.min(...channels.map((c) => c.length));
  const out = new Float32Array(len);
  for (const ch of channels) for (let i = 0; i < len; i++) out[i] += ch[i];
  for (let i = 0; i < len; i++) out[i] /= channels.length;
  return out;
}

/**
 * Linear-interpolation resampler. Used when OfflineAudioContext is unavailable; when downsampling
 * it averages the source samples that fall into each output sample (a crude low-pass filter).
 */
export function resampleLinear(input: Float32Array, fromRate: number, toRate: number): Float32Array {
  if (fromRate === toRate || input.length === 0) return input;
  const ratio = fromRate / toRate;
  const outLen = Math.max(1, Math.round(input.length / ratio));
  const out = new Float32Array(outLen);
  if (ratio > 1) {
    for (let i = 0; i < outLen; i++) {
      const start = Math.floor(i * ratio);
      const end = Math.min(input.length, Math.max(start + 1, Math.floor((i + 1) * ratio)));
      let sum = 0;
      for (let j = start; j < end; j++) sum += input[j];
      out[i] = sum / (end - start);
    }
  } else {
    for (let i = 0; i < outLen; i++) {
      const pos = i * ratio;
      const i0 = Math.floor(pos);
      const i1 = Math.min(input.length - 1, i0 + 1);
      const t = pos - i0;
      out[i] = input[i0] * (1 - t) + input[i1] * t;
    }
  }
  return out;
}

/** Float [-1, 1] -> signed 16-bit, clipped. */
export function floatTo16(v: number): number {
  const s = Math.max(-1, Math.min(1, Number.isFinite(v) ? v : 0));
  return s < 0 ? Math.round(s * 0x8000) : Math.round(s * 0x7fff);
}

/** Encodes mono samples as a 16-bit PCM RIFF/WAVE file (44-byte header). */
export function encodeWav(samples: Float32Array, sampleRate = TARGET_SAMPLE_RATE): ArrayBuffer {
  const bytesPerSample = 2;
  const dataSize = samples.length * bytesPerSample;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);
  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };
  writeStr(0, "RIFF");
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true); // fmt chunk size
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * bytesPerSample, true); // byte rate
  view.setUint16(32, bytesPerSample, true); // block align
  view.setUint16(34, 16, true); // bits per sample
  writeStr(36, "data");
  view.setUint32(40, dataSize, true);
  let off = 44;
  for (let i = 0; i < samples.length; i++, off += 2) view.setInt16(off, floatTo16(samples[i]), true);
  return buffer;
}

/** Parses the fields of a WAV header written by encodeWav (used by tests and sanity checks). */
export function readWavHeader(buf: ArrayBuffer) {
  const v = new DataView(buf);
  const str = (o: number, n: number) => String.fromCharCode(...new Uint8Array(buf, o, n));
  return {
    riff: str(0, 4),
    wave: str(8, 4),
    format: v.getUint16(20, true),
    channels: v.getUint16(22, true),
    sampleRate: v.getUint32(24, true),
    bitsPerSample: v.getUint16(34, true),
    dataSize: v.getUint32(40, true),
  };
}

type AudioCtor = typeof AudioContext;

function audioContextCtor(): AudioCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { AudioContext?: AudioCtor; webkitAudioContext?: AudioCtor };
  return w.AudioContext ?? w.webkitAudioContext ?? null;
}

/**
 * Decodes a MediaRecorder blob and returns a 16 kHz mono 16-bit WAV blob with its duration.
 * Uses OfflineAudioContext for resampling/downmixing (good quality), falling back to the JS resampler.
 */
export async function blobToWav(blob: Blob, targetRate = TARGET_SAMPLE_RATE): Promise<{ wav: Blob; duration: number }> {
  const Ctor = audioContextCtor();
  if (!Ctor) throw new Error("Браузер не поддерживает Web Audio API");
  const ctx = new Ctor();
  let decoded: AudioBuffer;
  try {
    const data = await blob.arrayBuffer();
    decoded = await new Promise<AudioBuffer>((resolve, reject) => {
      // Promise and callback forms: older Safari supports only callbacks.
      const p = ctx.decodeAudioData(data, resolve, reject) as Promise<AudioBuffer> | undefined;
      p?.then(resolve, reject);
    });
  } finally {
    void ctx.close().catch(() => undefined);
  }

  let mono: Float32Array;
  const ow = (typeof window !== "undefined" ? window : {}) as { OfflineAudioContext?: typeof OfflineAudioContext; webkitOfflineAudioContext?: typeof OfflineAudioContext };
  const OfflineCtor = ow.OfflineAudioContext ?? ow.webkitOfflineAudioContext;
  try {
    if (!OfflineCtor) throw new Error("no OfflineAudioContext");
    const length = Math.max(1, Math.ceil(decoded.duration * targetRate));
    const offline = new OfflineCtor(1, length, targetRate);
    const src = offline.createBufferSource();
    src.buffer = decoded;
    src.connect(offline.destination); // 1-channel destination downmixes ("speakers" interpretation)
    src.start(0);
    const rendered = await offline.startRendering();
    mono = rendered.getChannelData(0).slice();
  } catch {
    const channels = Array.from({ length: decoded.numberOfChannels }, (_, i) => decoded.getChannelData(i));
    mono = resampleLinear(downmix(channels), decoded.sampleRate, targetRate);
  }
  return { wav: new Blob([encodeWav(mono, targetRate)], { type: "audio/wav" }), duration: mono.length / targetRate };
}
