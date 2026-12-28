// API contract between the Next.js frontend and the FastAPI backend.
// All endpoints live under /api (same origin; Next proxies /api/* to the backend).
// Auth: httpOnly cookie `ielts_session` set by /api/auth/login and /api/auth/register.
// Errors: non-2xx JSON `{ "detail": string }` (422 validation errors: `{ detail: [{msg, loc}] }`).

export type Module = "academic" | "general";
export type ContentModule = Module | "both";
export type Skill = "listening" | "reading" | "writing" | "speaking";
export type AttemptKind = Skill | "mock";
export type AttemptMode = "practice" | "exam";
export type AttemptStatus = "in_progress" | "evaluating" | "completed" | "failed";

// ---------------------------------------------------------------- auth
export interface User {
  id: string;
  email: string;
  name: string;
  role: "user" | "admin";
  target_band: number | null;
  exam_type: Module;
  exam_date: string | null; // YYYY-MM-DD
  native_language: string | null;
  created_at: string;
}
// POST /api/auth/register {email, password (min 8), name} -> 201 User
// POST /api/auth/login {email, password} -> User
// POST /api/auth/logout -> {ok: true}
// GET  /api/auth/me -> User (401 if not logged in)
// PATCH /api/auth/me Partial<{name, target_band, exam_type, exam_date, native_language}> -> User
// POST /api/auth/change-password {current_password, new_password} -> {ok: true}

// ---------------------------------------------------------------- AI status
// GET /api/ai/status -> AIStatus
export interface AIStatus {
  configured: boolean;
  /** Name of the service or program that answers. */
  provider?: string;
  /** The model runs on a computer of the site's owner, not on the internet. */
  local?: boolean;
  text_model: string;
  /** Empty when recordings are not recognised; `audio_error` says why. */
  audio_model: string;
  audio_error?: string | null;
  error: string | null;
}

// ---------------------------------------------------------------- content
export interface ContentSummary {
  id: string;
  kind: "listening" | "reading" | "writing" | "speaking" | "mock";
  slug: string;
  title: string;
  module: ContentModule;
  description: string;
  difficulty: "easy" | "medium" | "hard";
  question_count: number; // 0 for writing/speaking
  duration_minutes: number;
  task_type: 1 | 2 | null; // writing only
}
// GET /api/content/{kind}?module=academic|general  (kind: listening|reading|writing|speaking|mock)
//   -> ContentSummary[]  (module filter keeps "both" items too; writing also accepts ?task_type=1|2)
// GET /api/content/{kind}/{id} -> ListeningTest | ReadingTest | WritingTask | SpeakingTopic | MockExam
//   Answers and explanations are NEVER included here.

export interface Option {
  key: string; // "A", "B", "i", "ii" ...
  text: string;
}

export type QuestionType =
  | "multiple_choice"
  | "true_false_not_given"
  | "yes_no_not_given"
  | "matching"
  | "gap_fill"
  | "short_answer";

export interface Question {
  number: number; // global question number within the test, 1..N
  text: string; // gap_fill: contains "____" where the answer goes
  options?: Option[]; // multiple_choice only
}

export interface QuestionGroup {
  type: QuestionType;
  instructions: string; // e.g. "Write NO MORE THAN TWO WORDS AND/OR A NUMBER for each answer."
  title?: string | null; // e.g. "Notes on the community garden" (form/note completion heading)
  options?: Option[]; // shared option list for "matching"
  word_limit?: number | null; // gap_fill / short_answer
  questions: Question[];
}
// Answer input per type:
//   multiple_choice / matching: option key ("B")
//   true_false_not_given: "TRUE" | "FALSE" | "NOT GIVEN"
//   yes_no_not_given: "YES" | "NO" | "NOT GIVEN"
//   gap_fill / short_answer: free text

export interface TranscriptLine {
  speaker: string;
  text: string;
}

export interface ListeningSection {
  number: number; // 1..4
  title: string;
  context: string; // what the student hears about (shown before audio)
  audio_url: string | null; // uploaded recording (admin), else play transcript with browser TTS
  voices: Record<string, "male" | "female">; // speaker -> voice gender hint for TTS
  transcript: TranscriptLine[]; // UI must hide it until the attempt is submitted (practice mode may reveal)
  question_groups: QuestionGroup[];
}

export interface ListeningTest {
  id: string;
  kind: "listening";
  slug: string;
  title: string;
  module: ContentModule;
  description: string;
  difficulty: "easy" | "medium" | "hard";
  duration_minutes: number;
  question_count: number;
  sections: ListeningSection[];
}

export interface ReadingParagraph {
  label: string | null; // "A", "B"... when questions refer to paragraphs
  text: string;
}

export interface ReadingPassage {
  number: number;
  title: string;
  subtitle: string | null;
  paragraphs: ReadingParagraph[];
  question_groups: QuestionGroup[];
}

export interface ReadingTest {
  id: string;
  kind: "reading";
  slug: string;
  title: string;
  module: ContentModule;
  description: string;
  difficulty: "easy" | "medium" | "hard";
  duration_minutes: number;
  question_count: number;
  passages: ReadingPassage[];
}

export interface ChartVisual {
  kind: "bar" | "line" | "pie" | "table";
  title: string;
  x_label: string | null;
  y_label: string | null;
  unit: string | null; // "%", "million tonnes" ...
  categories: string[]; // x-axis labels / table rows / pie slices
  series: { name: string; values: number[] }[]; // values align with categories
}

export interface WritingTask {
  id: string;
  kind: "writing";
  slug: string;
  title: string;
  module: ContentModule;
  description: string;
  difficulty: "easy" | "medium" | "hard";
  task_type: 1 | 2;
  prompt: string; // the task text shown to the candidate
  instructions: string; // "Write at least 150 words."
  min_words: number; // 150 or 250
  time_minutes: number; // 20 or 40
  visual: ChartVisual | null; // Academic Task 1
  bullets: string[]; // GT Task 1 letter bullet points (may be empty)
}

export interface SpeakingTopic {
  id: string;
  kind: "speaking";
  slug: string;
  title: string;
  module: ContentModule;
  description: string;
  difficulty: "easy" | "medium" | "hard";
  part1: { topic: string; questions: string[] };
  part2: { topic: string; cue_card: string; bullets: string[]; preparation_seconds: number; speaking_seconds: number };
  part3: { topic: string; questions: string[] };
}

export interface MockExam {
  id: string;
  kind: "mock";
  slug: string;
  title: string;
  module: Module;
  description: string;
  parts: {
    listening: { id: string; title: string };
    reading: { id: string; title: string };
    writing_task1: { id: string; title: string };
    writing_task2: { id: string; title: string };
    speaking: { id: string; title: string };
  };
}

// ---------------------------------------------------------------- attempts
// POST /api/attempts {kind: Skill, content_id, mode: AttemptMode, parent_id?: string} -> Attempt (201)
//   kind "mock": {kind: "mock", content_id: <MockExam id>, mode: "exam"} -> Attempt (parent)
//   child of a mock: pass parent_id = mock attempt id (mode is forced to "exam").
// GET  /api/attempts?kind=&status=&limit=50 -> AttemptSummary[] (newest first, top-level and child)
// GET  /api/attempts/{id} -> Attempt (mock attempts include `children`)
// PUT  /api/attempts/{id}/answers {answers} -> Attempt   (autosave; only while in_progress)
// POST /api/attempts/{id}/submit {answers?, time_spent_seconds} -> Attempt
//   listening/reading: status "completed" + ObjectiveResult immediately
//   writing/speaking: status "evaluating" (AI runs in background); poll GET until completed/failed
//   mock: finalizes the mock (children not submitted are ignored); result = MockResult
// POST /api/attempts/{id}/retry -> Attempt (re-run a failed AI evaluation)
// POST /api/attempts/{id}/speaking-audio  multipart: file (audio/wav, <= 15 MB), part (1|2|3),
//   question_index (int), duration_seconds (float)  -> SpeakingAnswer   (AI transcription)
//
// answers shapes:
//   listening/reading: Record<string, string>  e.g. {"1": "B", "2": "library card"}
//   writing: { text: string }
//   speaking: { responses: SpeakingAnswer[] }  (managed by the server via speaking-audio uploads)

export interface SpeakingAnswer {
  part: 1 | 2 | 3;
  question_index: number;
  question: string;
  transcript: string;
  duration_seconds: number;
  words_per_minute: number;
  audio_notes: string; // model's notes on pronunciation/delivery heard in the audio
}

export interface AttemptSummary {
  id: string;
  kind: AttemptKind;
  content_id: string;
  content_title: string;
  module: ContentModule;
  mode: AttemptMode;
  status: AttemptStatus;
  score: number | null; // correct answers (L/R)
  max_score: number | null;
  band: number | null;
  parent_id: string | null;
  started_at: string;
  submitted_at: string | null;
  time_spent_seconds: number;
}

export interface Attempt extends AttemptSummary {
  answers: Record<string, unknown>;
  result: ObjectiveResult | WritingResult | SpeakingResult | MockResult | null;
  error: string | null; // set when status === "failed"
  children: AttemptSummary[]; // mock only, else []
}

export interface ObjectiveItem {
  number: number;
  your_answer: string;
  correct_answers: string[];
  is_correct: boolean;
  explanation: string | null;
}
export interface ObjectiveResult {
  type: "objective";
  correct: number;
  total: number;
  band: number; // approximate, scaled to the 40-question scale
  items: ObjectiveItem[];
  disclaimer: string;
}

export interface CriterionScore {
  band: number;
  comment: string;
}
export interface LanguageError {
  original: string;
  correction: string;
  explanation: string;
  category: "grammar" | "vocabulary" | "spelling" | "punctuation" | "style" | "coherence";
}
export interface TextStats {
  word_count: number;
  sentence_count: number;
  paragraph_count: number;
  avg_sentence_length: number;
  unique_word_ratio: number; // 0..1
  linking_words: string[];
  long_words_ratio: number; // share of words with 7+ letters
}
export interface WritingResult {
  type: "writing";
  overall_band: number;
  criteria: {
    task_achievement: CriterionScore; // "Task Achievement" (Task 1) / "Task Response" (Task 2)
    coherence_cohesion: CriterionScore;
    lexical_resource: CriterionScore;
    grammatical_range_accuracy: CriterionScore;
  };
  summary: string;
  errors: LanguageError[];
  structure: {
    introduction: string;
    body: string;
    conclusion: string;
    paragraph_feedback: { paragraph: number; comment: string }[];
  };
  strengths: string[];
  recommendations: string[];
  improved_paragraph: string | null;
  stats: TextStats;
  under_length: boolean;
  model: string;
  disclaimer: string;
}

export interface SpeakingResult {
  type: "speaking";
  overall_band: number;
  criteria: {
    fluency_coherence: CriterionScore;
    lexical_resource: CriterionScore;
    grammatical_range_accuracy: CriterionScore;
    pronunciation: CriterionScore;
  };
  summary: string;
  responses: SpeakingAnswer[];
  errors: LanguageError[];
  vocabulary_suggestions: { instead_of: string; try: string }[];
  pronunciation_notes: string[];
  recommendations: string[];
  stats: { total_words: number; words_per_minute: number; filler_words: Record<string, number>; speaking_seconds: number };
  limitations: string; // what the model cannot judge reliably (e.g. pronunciation from a transcript)
  model: string;
  disclaimer: string;
}

export interface MockResult {
  type: "mock";
  bands: { listening: number | null; reading: number | null; writing: number | null; speaking: number | null };
  overall: number | null; // average of available four bands rounded to the nearest 0.5 (IELTS rule)
  complete: boolean; // all four skills scored
  disclaimer: string;
}

// ---------------------------------------------------------------- progress
// GET /api/progress/summary -> ProgressSummary
export interface SkillProgress {
  latest_band: number | null;
  best_band: number | null;
  average_band: number | null;
  attempts: number;
}
export interface ProgressSummary {
  skills: Record<Skill, SkillProgress>;
  overall_estimate: number | null;
  target_band: number | null;
  total_attempts: number;
  study_minutes: number;
  study_days: number; // all days with practice, not days in a row
  timeline: { date: string; kind: Skill; band: number; attempt_id: string }[]; // oldest first
  activity: { date: string; minutes: number; attempts: number }[]; // last 30 days, oldest first
  weak_areas: { skill: Skill; note: string }[];
  vocabulary: { total: number; due: number; mastered: number };
}

// ---------------------------------------------------------------- vocabulary & flashcards
export interface VocabItem {
  id: string;
  word: string;
  definition: string;
  example: string;
  translation: string;
  part_of_speech: string;
  notes: string;
  tags: string[];
  source: string; // e.g. "reading: <test title>", "tutor", "manual"
  ease: number; // SM-2 ease factor
  interval_days: number;
  repetitions: number;
  due_at: string;
  mastered: boolean; // interval_days >= 21
  created_at: string;
}
// GET    /api/vocabulary?q=&tag= -> VocabItem[]
// POST   /api/vocabulary {word, definition?, example?, translation?, part_of_speech?, notes?, tags?, source?} -> VocabItem (201)
// PATCH  /api/vocabulary/{id} (same fields, partial) -> VocabItem
// DELETE /api/vocabulary/{id} -> 204
// POST   /api/vocabulary/explain {word, context?} -> WordExplanation   (AI)
// GET    /api/flashcards/due?limit=20 -> VocabItem[]
// POST   /api/flashcards/{id}/review {grade: "again" | "hard" | "good" | "easy"} -> VocabItem
export interface WordExplanation {
  word: string;
  definition: string;
  part_of_speech: string;
  example: string;
  synonyms: string[];
  collocations: string[];
  translation: string; // into the user's native_language when set, else ""
  ielts_tip: string;
}

// ---------------------------------------------------------------- study plan
// GET   /api/study-plan -> StudyPlan | null
// POST  /api/study-plan/generate {target_band, exam_date (YYYY-MM-DD|null), exam_type, hours_per_week, focus_skills: Skill[], use_ai: boolean} -> StudyPlan
// PATCH /api/study-plan/tasks/{task_id} {done: boolean} -> StudyPlan
export interface PlanTask {
  id: string;
  day: number; // 1..7 within the week
  skill: Skill | "vocabulary" | "review";
  title: string;
  description: string;
  minutes: number;
  link: string | null; // app path, e.g. "/reading" or "/flashcards"
  done: boolean;
}
export interface StudyPlan {
  id: string;
  source: "ai" | "rule";
  created_at: string;
  target_band: number;
  exam_date: string | null;
  exam_type: Module;
  hours_per_week: number;
  summary: string;
  weeks: { week: number; focus: string; goals: string[]; tasks: PlanTask[] }[];
  tips: string[];
  model: string | null;
}

// ---------------------------------------------------------------- AI tutor
// GET    /api/tutor/conversations -> ConversationSummary[]
// POST   /api/tutor/conversations {title?} -> ConversationSummary (201)
// GET    /api/tutor/conversations/{id} -> Conversation
// DELETE /api/tutor/conversations/{id} -> 204
// POST   /api/tutor/conversations/{id}/messages {content} -> text/event-stream:
//          event: delta  data: {"text": "..."}          (repeated)
//          event: done   data: {"message_id": "...", "title": "..."}
//          event: error  data: {"detail": "..."}
export interface ConversationSummary {
  id: string;
  title: string;
  updated_at: string;
}
export interface TutorMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  created_at: string;
}
export interface Conversation extends ConversationSummary {
  messages: TutorMessage[];
}

// ---------------------------------------------------------------- admin (role "admin" only; 403 otherwise)
// GET    /api/admin/stats -> AdminStats
// GET    /api/admin/users?q= -> AdminUser[]
// PATCH  /api/admin/users/{id} {role?, is_active?} -> AdminUser
// GET    /api/admin/content?kind= -> AdminContent[]   (includes answers; full `data`)
// POST   /api/admin/content {kind, slug, title, module, published, data} -> AdminContent (201; 422 if data invalid)
// PUT    /api/admin/content/{id} (same body) -> AdminContent
// DELETE /api/admin/content/{id} -> 204
// POST   /api/admin/content/{id}/audio?section=1  multipart file (mp3/wav/ogg/m4a <= 30 MB) -> AdminContent
//          (sets sections[n-1].audio_url = "/api/media/<file>")
// GET    /api/admin/ai-usage?limit=100 -> AIUsage[]
export interface AdminStats {
  users: number;
  active_users_7d: number;
  attempts_total: number;
  attempts_by_kind: Record<AttemptKind, number>;
  ai_requests_7d: number;
  ai_errors_7d: number;
  content_counts: Record<string, number>;
  signups_by_day: { date: string; count: number }[]; // last 14 days
}
export interface AdminUser extends User {
  is_active: boolean;
  attempts_count: number;
  last_activity: string | null;
}
export interface AdminContent {
  id: string;
  kind: ContentSummary["kind"];
  slug: string;
  title: string;
  module: ContentModule;
  published: boolean;
  data: Record<string, unknown>; // full content document, see docs/CONTENT.md
  created_at: string;
  updated_at: string;
}
export interface AIUsage {
  id: string;
  user_email: string | null;
  feature: string; // writing_eval | speaking_eval | transcribe | tutor | explain | plan
  model: string;
  status: "ok" | "error";
  prompt_tokens: number | null;
  completion_tokens: number | null;
  latency_ms: number;
  error: string | null;
  created_at: string;
}
