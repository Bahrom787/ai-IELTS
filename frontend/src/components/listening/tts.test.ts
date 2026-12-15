import { describe, expect, it } from "vitest";

import { assignVoices, chunkText, guessGender, pickVoice, rankEnglishVoices } from "./tts";

const V = (name: string, lang: string, localService = true) => ({ name, lang, localService });

describe("guessGender", () => {
  it("reads explicit words and known names", () => {
    expect(guessGender("Google UK English Female")).toBe("female");
    expect(guessGender("Google UK English Male")).toBe("male");
    expect(guessGender("Microsoft Ryan Online (Natural) - English (United Kingdom)")).toBe("male");
    expect(guessGender("Microsoft Libby Online")).toBe("female");
    expect(guessGender("Daniel")).toBe("male");
    expect(guessGender("Unknown Voice")).toBeNull();
  });
});

describe("rankEnglishVoices", () => {
  it("drops non-English and puts en-GB first", () => {
    const ranked = rankEnglishVoices([V("Anna", "de-DE"), V("Samantha", "en-US"), V("Daniel", "en-GB"), V("Karen", "en-AU")]);
    expect(ranked.map((v) => v.name)).toEqual(["Daniel", "Karen", "Samantha"]);
  });
  it("picks a gendered British voice when available", () => {
    const voices = [V("Daniel", "en-GB"), V("Serena", "en-GB"), V("Samantha", "en-US")];
    expect(pickVoice(voices, "female")?.name).toBe("Serena");
    expect(pickVoice(voices)?.name).toBe("Daniel");
    expect(pickVoice([V("Anna", "de-DE")])).toBeNull();
  });
});

describe("assignVoices", () => {
  it("matches genders and avoids reusing voices", () => {
    const voices = [V("Daniel", "en-GB"), V("Serena", "en-GB"), V("Arthur", "en-GB")];
    const res = assignVoices(["Assistant", "Tomas", "Ben"], { Assistant: "female", Tomas: "male", Ben: "male" }, voices);
    expect(res.Assistant.voice?.name).toBe("Serena");
    expect(res.Tomas.voice?.name).toBe("Daniel");
    expect(res.Ben.voice?.name).toBe("Arthur");
    expect(res.Assistant.pitch).toBeGreaterThan(res.Tomas.pitch);
  });
  it("still differentiates speakers when only one voice exists", () => {
    const res = assignVoices(["A", "B"], { A: "female", B: "male" }, [V("Some Voice", "en-GB")]);
    expect(res.A.voice?.name).toBe("Some Voice");
    expect(res.B.voice?.name).toBe("Some Voice");
    expect(res.A.pitch).not.toBe(res.B.pitch);
  });
  it("works without any voices", () => {
    const res = assignVoices(["A"], { A: "male" }, []);
    expect(res.A.voice).toBeNull();
  });
});

describe("chunkText", () => {
  it("keeps short text whole", () => {
    expect(chunkText("Hello there.")).toEqual(["Hello there."]);
    expect(chunkText("   ")).toEqual([]);
  });
  it("splits long text at sentence boundaries under the limit", () => {
    const text = "First sentence is here. Second one follows it closely. Third sentence ends the paragraph.";
    const chunks = chunkText(text, 40);
    expect(chunks.length).toBeGreaterThan(1);
    for (const c of chunks) expect(c.length).toBeLessThanOrEqual(40);
    expect(chunks.join(" ")).toBe(text);
  });
  it("splits a single long sentence", () => {
    const text = "word ".repeat(100).trim();
    const chunks = chunkText(text, 50);
    for (const c of chunks) expect(c.length).toBeLessThanOrEqual(50);
    expect(chunks.join(" ").split(" ").length).toBe(100);
  });
});
