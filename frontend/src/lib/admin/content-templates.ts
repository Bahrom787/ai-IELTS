// Minimal valid `data` documents per content kind (see docs/CONTENT.md), used by the admin
// editor's "Шаблон" button. Every template passes the backend schema (app/content_schema.py).
import type { AdminContent, ContentModule } from "@/lib/types";

export type ContentKind = AdminContent["kind"];

export const CONTENT_KINDS: ContentKind[] = ["listening", "reading", "writing", "speaking", "mock"];

export const CONTENT_KIND_LABELS: Record<ContentKind, string> = {
  listening: "Listening",
  reading: "Reading",
  writing: "Writing",
  speaking: "Speaking",
  mock: "Пробный экзамен",
};

export const MODULE_LABELS: Record<ContentModule, string> = {
  academic: "Academic",
  general: "General Training",
  both: "Оба модуля",
};

const listening = {
  description: "Short practice test: a phone call about a library card.",
  difficulty: "easy",
  duration_minutes: 10,
  sections: [
    {
      number: 1,
      title: "Part 1",
      context: "A student phones the city library to ask about a library card.",
      audio_url: null,
      voices: { Librarian: "female", Tom: "male" },
      transcript: [
        { speaker: "Librarian", text: "Good morning, Riverside Library. How can I help?" },
        { speaker: "Tom", text: "Hi, I'd like to get a library card. I moved here last week." },
        { speaker: "Librarian", text: "Of course. You'll need proof of address, like a utility bill. The card is free for students." },
      ],
      question_groups: [
        {
          type: "gap_fill",
          instructions: "Write ONE WORD ONLY for each answer.",
          title: "Library card",
          word_limit: 1,
          questions: [
            {
              number: 1,
              text: "Proof of address: a utility ____",
              answer: ["bill"],
              explanation: "The librarian asks for 'proof of address, like a utility bill'.",
            },
          ],
        },
        {
          type: "multiple_choice",
          instructions: "Choose the correct letter, A, B or C.",
          questions: [
            {
              number: 2,
              text: "How much does the card cost for students?",
              options: [
                { key: "A", text: "Nothing" },
                { key: "B", text: "Five pounds" },
                { key: "C", text: "Ten pounds" },
              ],
              answer: ["A"],
              explanation: "'The card is free for students.'",
            },
          ],
        },
      ],
    },
  ],
};

const reading = {
  description: "Short practice passage about urban beekeeping.",
  difficulty: "medium",
  duration_minutes: 20,
  passages: [
    {
      number: 1,
      title: "Bees on the Rooftops",
      subtitle: "Why cities are becoming home to honeybees",
      paragraphs: [
        { label: "A", text: "Over the past decade, beekeeping has moved from the countryside to city rooftops. Many hotels and offices now keep hives." },
        { label: "B", text: "Supporters argue that parks and gardens offer bees a wider variety of flowers than farmland planted with a single crop." },
      ],
      question_groups: [
        {
          type: "true_false_not_given",
          instructions: "Do the following statements agree with the information given in the passage? Write TRUE, FALSE or NOT GIVEN.",
          questions: [
            { number: 1, text: "Some hotels keep beehives on their roofs.", answer: ["TRUE"], explanation: "Paragraph A: 'Many hotels and offices now keep hives.'" },
            { number: 2, text: "City honey is more expensive than country honey.", answer: ["NOT GIVEN"], explanation: "Prices are not mentioned." },
          ],
        },
        {
          type: "matching",
          instructions: "Which paragraph contains the following information? Write the correct letter, A or B.",
          options: [
            { key: "A", text: "Paragraph A" },
            { key: "B", text: "Paragraph B" },
          ],
          questions: [{ number: 3, text: "a reason why cities may suit bees", answer: ["B"], explanation: "Paragraph B mentions a wider variety of flowers." }],
        },
      ],
    },
  ],
};

const writingTask1 = {
  description: "Academic Task 1: bar chart (fictional data).",
  difficulty: "medium",
  task_type: 1,
  prompt:
    "The chart below shows the percentage of students in three fictional towns who cycled to school in 2005 and 2025. Summarise the information by selecting and reporting the main features, and make comparisons where relevant.",
  instructions: "Write at least 150 words.",
  min_words: 150,
  time_minutes: 20,
  visual: {
    kind: "bar",
    title: "Students cycling to school (%)",
    x_label: "Town",
    y_label: "Percentage",
    unit: "%",
    categories: ["Northbrook", "Eastvale", "Westmere"],
    series: [
      { name: "2005", values: [12, 25, 8] },
      { name: "2025", values: [30, 22, 19] },
    ],
  },
  bullets: [],
};

const speaking = {
  description: "Speaking practice: hobbies and free time.",
  difficulty: "easy",
  part1: { topic: "Free time", questions: ["What do you like to do in your free time?", "Do you prefer spending free time alone or with others?"] },
  part2: {
    topic: "A hobby",
    cue_card: "Describe a hobby you started recently.",
    bullets: ["what the hobby is", "when and why you started it", "how often you do it", "and explain how it makes you feel"],
    preparation_seconds: 60,
    speaking_seconds: 120,
  },
  part3: {
    topic: "Leisure in modern life",
    questions: ["Why do some people find it hard to make time for hobbies?", "How have popular hobbies changed in your country?"],
  },
};

const mock = {
  description: "Полный пробный экзамен: укажите slug материалов каждого раздела.",
  difficulty: "medium",
  listening: "listening-test-1",
  reading: "academic-reading-test-1",
  writing_task1: "academic-task1-line-electricity",
  writing_task2: "task2-opinion-remote-work",
  speaking: "speaking-technology",
};

const TEMPLATES: Record<ContentKind, Record<string, unknown>> = {
  listening,
  reading,
  writing: writingTask1,
  speaking,
  mock,
};

/** A fresh deep copy of the template for a kind. */
export function contentTemplate(kind: ContentKind): Record<string, unknown> {
  return JSON.parse(JSON.stringify(TEMPLATES[kind])) as Record<string, unknown>;
}

/** Suggested module for a new item of this kind (mock must be academic|general). */
export function defaultModule(kind: ContentKind): ContentModule {
  return kind === "mock" ? "academic" : kind === "writing" ? "academic" : "both";
}

export type JsonCheck = { ok: true; value: Record<string, unknown> } | { ok: false; error: string };

/** Client-side check that the editor text is a JSON object (the server validates the schema). */
export function parseDataJson(text: string): JsonCheck {
  if (!text.trim()) return { ok: false, error: "Поле data пустое" };
  try {
    const value: unknown = JSON.parse(text);
    if (!value || typeof value !== "object" || Array.isArray(value)) return { ok: false, error: "data должен быть JSON-объектом { ... }" };
    return { ok: true, value: value as Record<string, unknown> };
  } catch (e) {
    return { ok: false, error: `Некорректный JSON: ${e instanceof Error ? e.message : String(e)}` };
  }
}

export const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** "My New Test!" -> "my-new-test" */
export function slugify(title: string): string {
  return title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120);
}

/** Number of listening sections in a data document (for audio upload buttons). */
export function listeningSections(data: Record<string, unknown>): { number: number; title: string; audio_url: string | null }[] {
  const sections = Array.isArray(data.sections) ? data.sections : [];
  return sections.map((s, i) => {
    const o = (s ?? {}) as Record<string, unknown>;
    return {
      number: typeof o.number === "number" ? o.number : i + 1,
      title: typeof o.title === "string" ? o.title : `Part ${i + 1}`,
      audio_url: typeof o.audio_url === "string" ? o.audio_url : null,
    };
  });
}
