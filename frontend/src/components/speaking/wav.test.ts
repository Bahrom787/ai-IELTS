import { describe, expect, it } from "vitest";

import { downmix, encodeWav, floatTo16, readWavHeader, resampleLinear } from "./wav";

describe("wav encoding", () => {
  it("writes a 16 kHz mono 16-bit PCM header", () => {
    const buf = encodeWav(new Float32Array(1600), 16000);
    expect(buf.byteLength).toBe(44 + 3200);
    expect(readWavHeader(buf)).toEqual({ riff: "RIFF", wave: "WAVE", format: 1, channels: 1, sampleRate: 16000, bitsPerSample: 16, dataSize: 3200 });
    const v = new DataView(buf);
    expect(v.getUint32(4, true)).toBe(36 + 3200);
    expect(v.getUint32(28, true)).toBe(32000); // byte rate
    expect(v.getUint16(32, true)).toBe(2); // block align
  });

  it("converts and clips samples to int16", () => {
    expect(floatTo16(0)).toBe(0);
    expect(floatTo16(1)).toBe(32767);
    expect(floatTo16(-1)).toBe(-32768);
    expect(floatTo16(2)).toBe(32767);
    expect(floatTo16(-3)).toBe(-32768);
    expect(floatTo16(Number.NaN)).toBe(0);
    const buf = encodeWav(Float32Array.from([0.5, -0.5]), 16000);
    const v = new DataView(buf);
    expect(v.getInt16(44, true)).toBe(16384);
    expect(v.getInt16(46, true)).toBe(-16384);
  });

  it("downmixes channels by averaging", () => {
    const l = Float32Array.from([1, 0, -1]);
    const r = Float32Array.from([0, 0, 1]);
    expect(Array.from(downmix([l, r]))).toEqual([0.5, 0, 0]);
    expect(downmix([l])).toBe(l);
    expect(downmix([]).length).toBe(0);
  });

  it("resamples 48 kHz to 16 kHz with the right length", () => {
    const input = new Float32Array(48000).fill(0.25);
    const out = resampleLinear(input, 48000, 16000);
    expect(out.length).toBe(16000);
    expect(out[100]).toBeCloseTo(0.25);
  });

  it("upsamples by interpolation and keeps identical rates untouched", () => {
    const out = resampleLinear(Float32Array.from([0, 1]), 8000, 16000);
    expect(out.length).toBe(4);
    expect(out[1]).toBeCloseTo(0.5);
    const same = Float32Array.from([1, 2]);
    expect(resampleLinear(same, 16000, 16000)).toBe(same);
  });
});
