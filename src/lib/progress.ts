import type { ExamResult } from "@/lib/exam-types";
import type { CategoryId, Grade } from "@/lib/lessons-data";

export const PROGRESS_STORAGE_KEY = "jishu-hozen-progress";              // 既存キーを維持
export const PROGRESS_V1_BACKUP_KEY = "jishu-hozen-progress.backup-v1";
export const PROGRESS_PRE_IMPORT_BACKUP_KEY = "jishu-hozen-progress.backup-pre-import";
export const PROGRESS_SCHEMA_VERSION = 2;
export const PROGRESS_EXPORT_FORMAT = "jishu-hozen-progress-export";
export const PROGRESS_IMPORT_MAX_CHARS = 2_000_000;
export const MAX_EXAM_RESULTS = 50;
export const MAX_STUDY_DAYS = 400;

export interface LessonProgress {
  completedAt: string;
  quizScore?: number;
}

export interface CategoryProgress {
  lessons: Record<string, LessonProgress>;
}

/** Per-question performance counter, keyed by BankQuestion id. */
export interface AnswerStat {
  correct: number;
  wrong: number;
  lastSeen: string;
}

export interface LastLessonRecord {
  grade: Grade;
  category: CategoryId;
  lessonId: string;
  title: string;
  visitedAt: string;
}

export interface UserProgress {
  schemaVersion: 2;
  categories: Record<string, CategoryProgress>;
  pastExamScores?: Record<string, { score: number; total: number; date: string }>;
  flashcardStats?: Record<string, { knew: number; didnt: number; date: string }>;
  userName?: string;
  /** Full history of timed mock-exam attempts (newest last). */
  examResults?: ExamResult[];
  /** Per-question right/wrong counters for the spaced-review feature. */
  answerLog?: Record<string, AnswerStat>;
  /** Target exam date as YYYY-MM-DD. */
  examDate?: string;
  /** Days the user did any study activity, as YYYY-MM-DD strings. */
  studyDays?: string[];
  /** Bookmarked lesson ids (付箋). */
  bookmarks?: string[];
  /** Personal study notes per lesson id. */
  lessonNotes?: Record<string, string>;
  /** Last visited lesson for "Continue reading". */
  lastLesson?: LastLessonRecord;
}

export type ProgressStatus =
  | "unavailable" | "empty" | "ok" | "needs-migration" | "corrupt" | "unsupported-version";

export type SaveFailureReason =
  | "unavailable" | "corrupt" | "unsupported-version" | "quota" | "write-failed" | "invalid-argument";
export type SaveResult = { ok: true } | { ok: false; reason: SaveFailureReason };

export interface ProgressExportFile {
  format: "jishu-hozen-progress-export";
  exportedAt: string;         // UTC ISO 瞬間
  progress: UserProgress;
}
export type ExportResult =
  | { ok: true; json: string; filename: string }
  | { ok: false; reason: "unavailable" | "corrupt" | "unsupported-version" };

export type ImportFailureReason =
  | "unavailable" | "too-large" | "invalid-json" | "invalid-shape"
  | "unsupported-version" | "quota" | "write-failed";
export type ImportResult =
  | { ok: true; migratedFromV1: boolean }
  | { ok: false; reason: ImportFailureReason };

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 86_400_000;

export function jstDateKey(date = new Date()): string {
  return new Date(date.getTime() + 9 * 3_600_000).toISOString().slice(0, 10);
}

function validDate(key: string): boolean {
  if (typeof key !== "string" || !DATE_KEY.test(key)) return false;
  const date = new Date(key);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === key;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// Both storage and imports contain freshly parsed JSON. Keep all extension fields.
function validShape(p: Record<string, unknown>): boolean {
  if (!isObject(p.categories) || !Object.values(p.categories).every(
    (cat) => isObject(cat) && isObject(cat.lessons)
  )) return false;

  for (const key of ["pastExamScores", "flashcardStats", "lastLesson"]) {
    if (p[key] !== undefined && !isObject(p[key])) return false;
  }
  const { userName, examDate, studyDays, bookmarks, examResults, answerLog, lessonNotes } = p;
  return (userName === undefined || typeof userName === "string")
    && (examDate === undefined || typeof examDate === "string")
    && (studyDays === undefined || (Array.isArray(studyDays)
      && studyDays.every((day) => typeof day === "string" && DATE_KEY.test(day))))
    && (bookmarks === undefined || (Array.isArray(bookmarks)
      && bookmarks.every((id) => typeof id === "string")))
    && (examResults === undefined || (Array.isArray(examResults) && examResults.every(isObject)))
    && (answerLog === undefined || (isObject(answerLog) && Object.values(answerLog).every(
      (stat) => isObject(stat) && typeof stat.correct === "number"
        && typeof stat.wrong === "number" && typeof stat.lastSeen === "string"
    )))
    && (lessonNotes === undefined || (isObject(lessonNotes)
      && Object.values(lessonNotes).every((note) => typeof note === "string")));
}

function decode(raw: string, importing = false) {
  let value: unknown;
  try {
    value = JSON.parse(importing ? raw.replace(/^\uFEFF/, "") : raw);
  } catch {
    return { ok: false, reason: "invalid-json" } as const;
  }
  if (importing && isObject(value) && Object.hasOwn(value, "format")
    && value.format === PROGRESS_EXPORT_FORMAT) value = value.progress;
  if (!isObject(value)) return { ok: false, reason: "invalid-shape" } as const;
  const migratedFromV1 = !Object.hasOwn(value, "schemaVersion");
  if (!migratedFromV1 && value.schemaVersion !== PROGRESS_SCHEMA_VERSION) {
    return { ok: false, reason: "unsupported-version" } as const;
  }
  if (!validShape(value)) return { ok: false, reason: "invalid-shape" } as const;
  value.schemaVersion = PROGRESS_SCHEMA_VERSION;
  return { ok: true, progress: value as unknown as UserProgress, migratedFromV1 } as const;
}

function readStorage() {
  try {
    if (typeof window === "undefined") return null;
    const storage = globalThis.localStorage;
    return { storage, raw: storage.getItem(PROGRESS_STORAGE_KEY) };
  } catch {
    return null;
  }
}

function readProgress() {
  const source = readStorage();
  if (!source) return { status: "unavailable" } as const;
  if (source.raw === null) {
    const progress: UserProgress = { schemaVersion: PROGRESS_SCHEMA_VERSION, categories: {} };
    return { status: "empty", progress, ...source } as const;
  }
  const result = decode(source.raw);
  if (!result.ok) {
    return { status: result.reason === "unsupported-version" ? result.reason : "corrupt" } as const;
  }
  return {
    status: result.migratedFromV1 ? "needs-migration" : "ok",
    progress: result.progress,
    ...source,
  } as const;
}

export function getProgressStatus(): ProgressStatus {
  return readProgress().status;
}

export function getRawProgress(): string | null {
  return readStorage()?.raw ?? null;
}

function getProgress(): UserProgress {
  const state = readProgress();
  return "progress" in state ? state.progress : { schemaVersion: PROGRESS_SCHEMA_VERSION, categories: {} };
}

function persist(storage: Storage, progress: UserProgress, backupKey: string, raw: string | null) {
  try {
    if (raw !== null) storage.setItem(backupKey, raw);
    storage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(progress));
    return { ok: true } as const;
  } catch (error) {
    const quota = isObject(error) && (error.name === "QuotaExceededError"
      || error.name === "NS_ERROR_DOM_QUOTA_REACHED" || error.code === 22 || error.code === 1014);
    return { ok: false, reason: quota ? "quota" : "write-failed" } as const;
  }
}

function updateProgress(change: (progress: UserProgress) => void | "skip" | "invalid-argument"): SaveResult {
  const state = readProgress();
  if (!("progress" in state)) return { ok: false, reason: state.status };
  const outcome = change(state.progress);
  if (outcome === "skip") return { ok: true };
  if (outcome === "invalid-argument") return { ok: false, reason: outcome };

  let backup = null;
  if (state.status === "needs-migration") {
    try {
      if (state.storage.getItem(PROGRESS_V1_BACKUP_KEY) === null) backup = state.raw;
    } catch {
      return { ok: false, reason: "unavailable" };
    }
  }
  return persist(state.storage, state.progress, PROGRESS_V1_BACKUP_KEY, backup);
}

export function exportProgressJson(): ExportResult {
  const state = readProgress();
  if (!("progress" in state)) return { ok: false, reason: state.status };
  const now = new Date();
  const file: ProgressExportFile = {
    format: PROGRESS_EXPORT_FORMAT,
    exportedAt: now.toISOString(),
    progress: state.progress,
  };
  try {
    return { ok: true, json: JSON.stringify(file), filename: `jishu-hozen-progress-${jstDateKey(now)}.json` };
  } catch {
    return { ok: false, reason: "corrupt" };
  }
}

export function importProgressJson(json: string): ImportResult {
  const source = readStorage();
  if (!source) return { ok: false, reason: "unavailable" };
  if (typeof json !== "string") return { ok: false, reason: "invalid-json" };
  if (json.length > PROGRESS_IMPORT_MAX_CHARS) return { ok: false, reason: "too-large" };
  const result = decode(json, true);
  if (!result.ok) return result;
  const saved = persist(source.storage, result.progress, PROGRESS_PRE_IMPORT_BACKUP_KEY, source.raw);
  return saved.ok ? { ok: true, migratedFromV1: result.migratedFromV1 } : saved;
}

export function markLessonComplete(categoryId: string, lessonId: string, quizScore?: number): SaveResult {
  return updateProgress((progress) => {
    if (!Object.hasOwn(progress.categories, categoryId)) {
      progress.categories = { ...progress.categories, [categoryId]: { lessons: {} } };
    }
    progress.categories[categoryId].lessons[lessonId] = {
      completedAt: new Date().toISOString(),
      quizScore,
    };
    touchStudyDay(progress);
  });
}

export function unmarkLessonComplete(categoryId: string, lessonId: string): SaveResult {
  return updateProgress((progress) => {
    const lessons = progress.categories[categoryId]?.lessons;
    if (!lessons || !Object.hasOwn(lessons, lessonId)) return "skip";
    delete lessons[lessonId];
  });
}

export function isLessonComplete(categoryId: string, lessonId: string): boolean {
  const progress = getProgress();
  return !!progress.categories[categoryId]?.lessons?.[lessonId];
}

export function getLessonProgress(categoryId: string, lessonId: string): LessonProgress | null {
  const progress = getProgress();
  return progress.categories[categoryId]?.lessons?.[lessonId] || null;
}

export function getCategoryCompletionCount(
  categoryId: string,
  totalLessons: number
): { completed: number; total: number; percent: number } {
  const progress = getProgress();
  const completed = Object.keys(progress.categories[categoryId]?.lessons || {}).length;
  return {
    completed,
    total: totalLessons,
    percent: totalLessons > 0 ? Math.round((completed / totalLessons) * 100) : 0,
  };
}

export function isCategoryComplete(categoryId: string, totalLessons: number): boolean {
  const { completed, total } = getCategoryCompletionCount(categoryId, totalLessons);
  return completed >= total && total > 0;
}

export function getOverallProgress(
  categoriesWithCounts: Array<{ id: string; lessonCount: number }>
): {
  completedLessons: number;
  totalLessons: number;
  completedCategories: number;
  totalCategories: number;
  percent: number;
} {
  let completedLessons = 0;
  let totalLessons = 0;
  let completedCategories = 0;

  for (const cat of categoriesWithCounts) {
    const { completed, total } = getCategoryCompletionCount(cat.id, cat.lessonCount);
    completedLessons += completed;
    totalLessons += total;
    if (completed >= total && total > 0) completedCategories++;
  }

  return {
    completedLessons,
    totalLessons,
    completedCategories,
    totalCategories: categoriesWithCounts.length,
    percent: totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0,
  };
}

export function savePastExamScore(examId: string, score: number, total: number): SaveResult {
  return updateProgress((progress) => {
    if (!progress.pastExamScores) progress.pastExamScores = {};
    progress.pastExamScores[examId] = {
      score,
      total,
      date: new Date().toISOString(),
    };
    touchStudyDay(progress);
  });
}

export function getPastExamScore(examId: string) {
  return getProgress().pastExamScores?.[examId] ?? null;
}

export function saveFlashcardStats(deckId: string, knew: number, didnt: number): SaveResult {
  return updateProgress((progress) => {
    if (!progress.flashcardStats) progress.flashcardStats = {};
    progress.flashcardStats[deckId] = {
      knew,
      didnt,
      date: new Date().toISOString(),
    };
    touchStudyDay(progress);
  });
}

// ---------------------------------------------------------------------------
// Timed mock exams (new exam runner)
// ---------------------------------------------------------------------------

export function saveExamResult(result: ExamResult): SaveResult {
  return updateProgress((progress) => {
    if (!progress.examResults) progress.examResults = [];
    progress.examResults.push(result);
    if (progress.examResults.length > MAX_EXAM_RESULTS) {
      progress.examResults = progress.examResults.slice(-MAX_EXAM_RESULTS);
    }
    touchStudyDay(progress);
  });
}

export function getExamResults(grade?: Grade): ExamResult[] {
  const all = getProgress().examResults ?? [];
  return grade ? all.filter((r) => r.grade === grade) : all;
}

export function getBestExamPercent(grade?: Grade): number | null {
  const results = getExamResults(grade);
  if (results.length === 0) return null;
  return Math.max(...results.map((r) => r.percent));
}

export function getLatestExamResult(grade?: Grade): ExamResult | null {
  const results = getExamResults(grade);
  return results.length ? results[results.length - 1] : null;
}

// ---------------------------------------------------------------------------
// Per-question answer log → weak-area analysis & wrong-answer review
// ---------------------------------------------------------------------------

export function logAnswer(questionId: string, isCorrect: boolean): SaveResult {
  return logAnswers([{ id: questionId, correct: isCorrect }]);
}

/** Log a batch of answers in one write (used at the end of an exam). */
export function logAnswers(entries: Array<{ id: string; correct: boolean }>): SaveResult {
  return updateProgress((progress) => {
    if (entries.length === 0) return "skip";
    if (!progress.answerLog) progress.answerLog = {};
    const now = new Date().toISOString();
    for (const e of entries) {
      const stat = Object.hasOwn(progress.answerLog, e.id)
        ? progress.answerLog[e.id]
        : { correct: 0, wrong: 0, lastSeen: "" };
      if (e.correct) stat.correct += 1;
      else stat.wrong += 1;
      stat.lastSeen = now;
      progress.answerLog[e.id] = stat;
    }
    touchStudyDay(progress);
  });
}

export function getAnswerStat(questionId: string): AnswerStat | null {
  return getProgress().answerLog?.[questionId] ?? null;
}

export function getAnswerLog(): Record<string, AnswerStat> {
  return getProgress().answerLog ?? {};
}

/**
 * Question ids the user should review: anything gotten wrong at least once and not
 * yet clearly mastered (correct attempts have not pulled ahead by 2+).
 */
export function getWrongQuestionIds(): string[] {
  const log = getAnswerLog();
  return Object.entries(log)
    .filter(([, s]) => s.wrong > 0 && s.correct < s.wrong + 2)
    .sort((a, b) => b[1].wrong - a[1].wrong)
    .map(([id]) => id);
}

/**
 * Per-category accuracy from the answer log, given a map of questionId → category.
 * Returns categories sorted weakest-first; categories with no data are omitted.
 */
export function getCategoryAccuracy(
  questionCategoryMap: Record<string, CategoryId>
): Array<{ category: CategoryId; correct: number; total: number; percent: number }> {
  const log = getAnswerLog();
  const acc: Record<string, { correct: number; total: number }> = {};
  for (const [id, stat] of Object.entries(log)) {
    if (!Object.hasOwn(questionCategoryMap, id)) continue;
    const cat = questionCategoryMap[id];
    if (!cat) continue;
    if (!acc[cat]) acc[cat] = { correct: 0, total: 0 };
    acc[cat].correct += stat.correct;
    acc[cat].total += stat.correct + stat.wrong;
  }
  return Object.entries(acc)
    .map(([category, v]) => ({
      category: category as CategoryId,
      correct: v.correct,
      total: v.total,
      percent: v.total > 0 ? Math.round((v.correct / v.total) * 100) : 0,
    }))
    .sort((a, b) => a.percent - b.percent);
}

// ---------------------------------------------------------------------------
// Study planner — target exam date
// ---------------------------------------------------------------------------

export function setExamDate(date: string | null): SaveResult {
  return updateProgress((progress) => {
    if (date === null || date === "") delete progress.examDate;
    else if (!validDate(date)) return "invalid-argument";
    else progress.examDate = date;
  });
}

export function getExamDate(): string | null {
  return getProgress().examDate ?? null;
}

export function getDaysUntilExam(): number | null {
  const d = getExamDate();
  if (!d || !validDate(d)) return null;
  return (Date.parse(d) - Date.parse(jstDateKey())) / DAY_MS;
}

// ---------------------------------------------------------------------------
// Study streak
// ---------------------------------------------------------------------------

function touchStudyDay(progress: UserProgress) {
  const days = new Set(progress.studyDays);
  days.add(jstDateKey());
  progress.studyDays = Array.from(days).sort().slice(-MAX_STUDY_DAYS);
}

export function recordStudyToday(): SaveResult {
  return updateProgress((progress) => {
    touchStudyDay(progress);
  });
}

export function getStudyDays(): string[] {
  return getProgress().studyDays ?? [];
}

/** Consecutive-day streak ending today (or yesterday — still "alive"). */
export function getStreak(): number {
  const days = new Set(getStudyDays());
  if (days.size === 0) return 0;
  let streak = 0;
  const today = jstDateKey();
  const cursor = new Date(today);
  if (!days.has(today)) cursor.setUTCDate(cursor.getUTCDate() - 1);
  while (days.has(cursor.toISOString().slice(0, 10))) {
    streak += 1;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }

  return streak;
}

export function getTotalStudyDays(): number {
  return getStudyDays().length;
}

// ---------------------------------------------------------------------------
// Bookmarks (付箋), Lesson Notes, Last Visited Lesson
// ---------------------------------------------------------------------------

export function getBookmarks(): string[] {
  return getProgress().bookmarks ?? [];
}

export function isBookmarked(lessonId: string): boolean {
  return getBookmarks().includes(lessonId);
}

export function toggleBookmark(lessonId: string): boolean {
  let previous = false;
  const result = updateProgress((progress) => {
    const list = new Set(progress.bookmarks);
    previous = list.has(lessonId);
    if (previous) list.delete(lessonId);
    else list.add(lessonId);
    progress.bookmarks = Array.from(list);
  });
  return result.ok ? !previous : previous;
}

export function getLessonNote(lessonId: string): string {
  return getProgress().lessonNotes?.[lessonId] ?? "";
}

export function saveLessonNote(lessonId: string, note: string): SaveResult {
  return updateProgress((progress) => {
    if (!progress.lessonNotes) progress.lessonNotes = {};
    const trimmed = note.trim();
    if (trimmed) {
      progress.lessonNotes[lessonId] = note;
    } else {
      delete progress.lessonNotes[lessonId];
    }
  });
}

export function recordLastLesson(record: Omit<LastLessonRecord, "visitedAt">): SaveResult {
  return updateProgress((progress) => {
    progress.lastLesson = {
      ...record,
      visitedAt: new Date().toISOString(),
    };
  });
}

export function getLastLesson(): LastLessonRecord | null {
  return getProgress().lastLesson ?? null;
}

// ---------------------------------------------------------------------------
// Misc
// ---------------------------------------------------------------------------

export function setUserName(name: string): SaveResult {
  return updateProgress((progress) => {
    progress.userName = name;
  });
}

export function getUserName(): string {
  return getProgress().userName || "";
}

export function resetAllProgress(): SaveResult {
  const source = readStorage();
  if (!source) return { ok: false, reason: "unavailable" };
  try {
    source.storage.removeItem(PROGRESS_V1_BACKUP_KEY);
    source.storage.removeItem(PROGRESS_PRE_IMPORT_BACKUP_KEY);
    source.storage.removeItem(PROGRESS_STORAGE_KEY);
    return { ok: true };
  } catch {
    return { ok: false, reason: "write-failed" };
  }
}
