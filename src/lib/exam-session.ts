import type { QuizPracticeSettings } from "@/lib/quiz-practice-settings";
import type { Grade, CategoryId } from "@/lib/lessons-data";
import type { SaveResult } from "@/lib/progress";

export const EXAM_SESSION_STORAGE_KEY = "jishu-hozen-exam-session";

export interface ExamSession {
  version: 1;
  attemptId: string;
  mode: "exam" | "past-exam" | "quiz" | "review";
  title: string;
  grade: Grade;
  examId?: string;
  practiceSettings?: QuizPracticeSettings;
  instantFeedback: boolean;
  questionIds: string[];
  optionOrders: number[][];
  answers: (number | null)[];
  flags: boolean[];
  currentIndex: number;
  /** 即時解説モードで、復習スケジュールへの記録が成功した設問 index */
  recordedIndices?: number[];
  timeLimitSec: number | null;
  elapsedSec: number;
  interruptedCount: number;
  interruptedSec: number;
  startedAt: string;
  updatedAt: string;
}

// 旧セッションと同様、ストレージ層だけで検証できるよう実行時依存を持たない。
const categoryIds = {
  "seisan-kihon": true, "loss-efficiency": true, "jishu-hozen": true,
  "kaizen-kaiseki": true, "setsubi-hozen": true,
} satisfies Record<CategoryId, true>;

export function parsePracticeSettings(value: unknown): QuizPracticeSettings | undefined {
  if (!value || typeof value !== "object") return;
  const { grade, categories, difficulty, priority, count, instantFeedback } = value as Partial<QuizPracticeSettings>;
  if ((grade !== "1" && grade !== "2") || !Array.isArray(categories)
    || (difficulty !== "all" && difficulty !== "basic" && difficulty !== "standard" && difficulty !== "hard")
    || (priority !== "balanced" && priority !== "unseen" && priority !== "weak")
    || (count !== 5 && count !== 10 && count !== 20 && count !== 30)
    || typeof instantFeedback !== "boolean") return;
  const ids = categories.filter(id => typeof id === "string" && Object.hasOwn(categoryIds, id));
  return { grade, categories: [...new Set(ids)], difficulty, priority, count, instantFeedback };
}

function sanitizeSession(session: ExamSession): ExamSession {
  if (session.practiceSettings === undefined) return session;
  const settings = parsePracticeSettings(session.practiceSettings);
  if (session.mode === "quiz" && settings?.categories.length && settings.grade === session.grade
    && settings.instantFeedback === session.instantFeedback) {
    return { ...session, practiceSettings: settings };
  }
  const copy = { ...session };
  delete copy.practiceSettings;
  return copy;
}

function nonnegative(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

function validSession(value: unknown): value is ExamSession {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const s = value as Partial<ExamSession>;
  const { questionIds, optionOrders, answers, flags } = s;
  if (!Array.isArray(questionIds) || !questionIds.length
    || !Array.isArray(optionOrders) || optionOrders.length !== questionIds.length
    || !Array.isArray(answers) || answers.length !== questionIds.length
    || !Array.isArray(flags) || flags.length !== questionIds.length) return false;

  for (let i = 0; i < questionIds.length; i++) {
    const order = optionOrders[i];
    const answer = answers[i];
    if (typeof questionIds[i] !== "string" || !questionIds[i].trim() || typeof flags[i] !== "boolean"
      || !Array.isArray(order) || !order.length || new Set(order).size !== order.length
      || !order.every((n) => nonnegative(n) && n < order.length)
      || (answer !== null && (!nonnegative(answer) || answer >= order.length))) return false;
  }
  return s.version === 1 && typeof s.attemptId === "string" && !!s.attemptId.trim()
    && (s.mode === "exam" || s.mode === "past-exam" || s.mode === "quiz" || s.mode === "review")
    && typeof s.title === "string" && (s.grade === "1" || s.grade === "2")
    && (s.examId === undefined || typeof s.examId === "string")
    && typeof s.instantFeedback === "boolean"
    && nonnegative(s.currentIndex) && s.currentIndex < questionIds.length
    && (s.recordedIndices === undefined || (Array.isArray(s.recordedIndices)
      && s.recordedIndices.every((n) => nonnegative(n) && n < questionIds.length)))
    && (s.timeLimitSec === null || nonnegative(s.timeLimitSec))
    && nonnegative(s.elapsedSec) && nonnegative(s.interruptedCount) && nonnegative(s.interruptedSec)
    && typeof s.startedAt === "string" && Number.isFinite(Date.parse(s.startedAt))
    && typeof s.updatedAt === "string" && Number.isFinite(Date.parse(s.updatedAt));
}

function readSessionStorage() {
  try {
    if (typeof window === "undefined") return null;
    const storage = globalThis.localStorage;
    return { storage, raw: storage.getItem(EXAM_SESSION_STORAGE_KEY) };
  } catch {
    return null;
  }
}

export function loadExamSession(): ExamSession | null {
  const raw = readSessionStorage()?.raw;
  if (!raw) return null;
  try {
    const session: unknown = JSON.parse(raw);
    return validSession(session) ? sanitizeSession(session) : null;
  } catch {
    return null;
  }
}

export function saveExamSession(session: ExamSession): SaveResult {
  const source = readSessionStorage();
  if (!source) return { ok: false, reason: "unavailable" };
  let raw: string;
  try {
    raw = JSON.stringify(sanitizeSession(session));
    if (!validSession(JSON.parse(raw))) return { ok: false, reason: "invalid-argument" };
  } catch {
    return { ok: false, reason: "invalid-argument" };
  }
  try {
    source.storage.setItem(EXAM_SESSION_STORAGE_KEY, raw);
    return { ok: true };
  } catch (error) {
    const e = error as { name?: string; code?: number } | null;
    const quota = e?.name === "QuotaExceededError" || e?.name === "NS_ERROR_DOM_QUOTA_REACHED"
      || e?.code === 22 || e?.code === 1014;
    return { ok: false, reason: quota ? "quota" : "write-failed" };
  }
}

export function clearExamSession(): SaveResult {
  const source = readSessionStorage();
  if (!source) return { ok: false, reason: "unavailable" };
  try {
    source.storage.removeItem(EXAM_SESSION_STORAGE_KEY);
    return { ok: true };
  } catch {
    return { ok: false, reason: "write-failed" };
  }
}

/**
 * 保存中の中断データが attemptId の演習である時だけ消す。
 * 別の演習（別タブで保存されたもの）に置き換わっていたら、残して false を返す。
 */
export function clearExamSessionIfAttempt(attemptId: string): boolean {
  const current = loadExamSession();
  if (!current) return true;
  if (current.attemptId !== attemptId) return false;
  clearExamSession();
  return true;
}

export function createAttemptId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}
