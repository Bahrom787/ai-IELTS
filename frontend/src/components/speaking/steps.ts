import type { SpeakingAnswer, SpeakingTopic } from "@/lib/types";

export type SpeakingStep = {
  part: 1 | 2 | 3;
  index: number; // question_index within the part
  question: string;
  /** What the examiner says aloud (may include a lead-in before the question). */
  spoken: string;
  maxSeconds: number;
  prepSeconds: number; // Part 2 only, else 0
  firstOfPart: boolean;
};

export const PART1_MAX = 45;
export const PART3_MAX = 60;

export const PART_INFO: Record<1 | 2 | 3, { title: string; subtitle: string; description: string }> = {
  1: { title: "Part 1", subtitle: "Introduction & interview", description: "Короткие вопросы о вас и знакомых темах. До 45 секунд на ответ." },
  2: { title: "Part 2", subtitle: "Long turn", description: "Карточка с темой: минута на подготовку с заметками, затем до 2 минут монолога." },
  3: { title: "Part 3", subtitle: "Discussion", description: "Более общие и абстрактные вопросы по теме Part 2. До 60 секунд на ответ." },
};

export const stepKey = (part: number, index: number) => `${part}-${index}`;

/** Flattens a topic into the ordered list of examiner questions. */
export function buildSteps(topic: SpeakingTopic): SpeakingStep[] {
  const steps: SpeakingStep[] = [];
  topic.part1.questions.forEach((q, i) => {
    steps.push({
      part: 1,
      index: i,
      question: q,
      spoken: i === 0 ? `Let's talk about ${topic.part1.topic.toLowerCase()}. ${q}` : q,
      maxSeconds: PART1_MAX,
      prepSeconds: 0,
      firstOfPart: i === 0,
    });
  });
  const p2 = topic.part2;
  steps.push({
    part: 2,
    index: 0,
    question: p2.cue_card,
    spoken: `Now I'm going to give you a topic, and I'd like you to talk about it for one to two minutes. You have one minute to think about what you're going to say. You can make some notes if you wish. Here is your topic. ${p2.cue_card}`,
    maxSeconds: p2.speaking_seconds || 120,
    prepSeconds: p2.preparation_seconds || 60,
    firstOfPart: true,
  });
  topic.part3.questions.forEach((q, i) => {
    steps.push({
      part: 3,
      index: i,
      question: q,
      spoken: i === 0 ? `We've been talking about ${p2.topic.toLowerCase()}. Now I'd like to ask you some more general questions related to this. ${q}` : q,
      maxSeconds: PART3_MAX,
      prepSeconds: 0,
      firstOfPart: i === 0,
    });
  });
  return steps;
}

/** Answers already stored on the server (attempt.answers.responses), keyed by step. */
export function responsesByKey(raw: unknown): Record<string, SpeakingAnswer> {
  const list = (raw as { responses?: unknown } | null)?.responses;
  const out: Record<string, SpeakingAnswer> = {};
  if (!Array.isArray(list)) return out;
  for (const r of list as SpeakingAnswer[]) {
    if (r && typeof r.part === "number" && typeof r.question_index === "number") out[stepKey(r.part, r.question_index)] = r;
  }
  return out;
}

/** Index of the first step without an answer (steps.length when all are answered). */
export function firstPending(steps: SpeakingStep[], done: Record<string, unknown>): number {
  const i = steps.findIndex((s) => !done[stepKey(s.part, s.index)]);
  return i < 0 ? steps.length : i;
}
