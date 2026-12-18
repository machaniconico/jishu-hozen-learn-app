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
export const MAX_PRACTICAL_ATTEMPTS = 3;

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

const REVIEW_INTERVALS = [1, 3, 7, 14, 30] as const;
const REVIEW_PRIORITY = { wrong: 0, unanswered: 1, flagged: 2 };
type DailyReviewLimit = 10 | 20 | 40;

export interface ReviewItemState {
  box: 0 | 1 | 2 | 3 | 4;
  dueDate: string;
  lastPromotedDate?: string;
  graduated?: boolean;
  reason: keyof typeof REVIEW_PRIORITY;
}

/** 実技（記述）1 回分の自己採点。 */
export interface PracticalAttempt {
  answerText: string;
  /** 自分で「書けた」と判定した採点項目の番号（0 始まり） */
  checkedIndices: number[];
  score: number;
  total: number;
  date: string;
}

export interface UserProgress {
  targetGrade?: Grade;
  dailyReviewLimit?: DailyReviewLimit;
  reviewState?: Record<string, ReviewItemState>;
  /** 暗記カード id ごとの間隔復習の状態（問題バンクの reviewState と同じ形式） */
  flashcardState?: Record<string, ReviewItemState>;
  calcStats?: Record<string, AnswerStat>;
  /** 事例 id ごとの自己採点の履歴（古い順・直近 3 件） */
  practicalAttempts?: Record<string, PracticalAttempt[]>;
  completedAttemptIds?: string[];
  /** 再開できる演習で、復習へ記録済みの設問（直近分のみ。古い順） */
  recordedOutcomes?: { attemptId: string; questionIds: string[] }[];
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
const MAX_RECORDED_ATTEMPTS = 20;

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

function validStats(stats: unknown): boolean {
  return isObject(stats) && Object.values(stats).every(
    (stat) => isObject(stat) && typeof stat.correct === "number"
      && typeof stat.wrong === "number" && typeof stat.lastSeen === "string"
  );
}

function validReviewItem(item: unknown): boolean {
  return isObject(item) && typeof item.box === "number" && Number.isInteger(item.box)
    && item.box >= 0 && item.box < REVIEW_INTERVALS.length
    && typeof item.reason === "string" && Object.hasOwn(REVIEW_PRIORITY, item.reason)
    && typeof item.dueDate === "string" && validDate(item.dueDate)
    && (item.graduated === undefined || typeof item.graduated === "boolean")
    && (item.lastPromotedDate === undefined
      || (typeof item.lastPromotedDate === "string" && validDate(item.lastPromotedDate)));
}

function validLimit(limit: unknown): limit is DailyReviewLimit {
  return limit === 10 || limit === 20 || limit === 40;
}

function isCount(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

// every() は疎配列の空きを読み飛ばすので、添字で全要素を調べる
function validCheckedIndices(value: unknown, total: number): value is number[] {
  if (!Array.isArray(value)) return false;
  const seen = new Set<number>();
  for (let i = 0; i < value.length; i++) {
    const index: unknown = value[i];
    if (!(i in value) || !isCount(index) || index >= total || seen.has(index)) return false;
    seen.add(index);
  }
  return true;
}

function validPracticalAttempt(a: unknown): boolean {
  return isObject(a) && typeof a.answerText === "string" && typeof a.date === "string"
    && isCount(a.total) && validCheckedIndices(a.checkedIndices, a.total)
    && a.score === a.checkedIndices.length;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

// ダッシュボード等が直接読む ExamResult の必須フィールドを型検証する
function validExamResult(r: unknown): boolean {
  return isObject(r) && typeof r.examId === "string"
    && (r.grade === "1" || r.grade === "2") && typeof r.date === "string"
    && isFiniteNumber(r.correct) && isFiniteNumber(r.total)
    && isFiniteNumber(r.percent) && isFiniteNumber(r.durationSec)
    && typeof r.passed === "boolean"
    && Array.isArray(r.subjects) && r.subjects.every(isObject)
    && Array.isArray(r.wrongIds) && r.wrongIds.every((id) => typeof id === "string");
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
    && (examResults === undefined || (Array.isArray(examResults) && examResults.every(validExamResult)))
    && (answerLog === undefined || validStats(answerLog))
    && (p.calcStats === undefined || validStats(p.calcStats))
    && (p.practicalAttempts === undefined || (isObject(p.practicalAttempts)
      && Object.values(p.practicalAttempts).every(
        (list) => Array.isArray(list) && list.every(validPracticalAttempt)
      )))
    && (p.targetGrade === undefined || p.targetGrade === "1" || p.targetGrade === "2")
    && (p.dailyReviewLimit === undefined || validLimit(p.dailyReviewLimit))
    && (p.completedAttemptIds === undefined || (Array.isArray(p.completedAttemptIds)
      && p.completedAttemptIds.every((id) => typeof id === "string")))
    && (p.recordedOutcomes === undefined || (Array.isArray(p.recordedOutcomes)
      && p.recordedOutcomes.every((entry) => isObject(entry) && typeof entry.attemptId === "string"
        && Array.isArray(entry.questionIds) && entry.questionIds.every((id) => typeof id === "string"))))
    && (p.reviewState === undefined || (isObject(p.reviewState)
      && Object.values(p.reviewState).every(validReviewItem)))
    && (p.flashcardState === undefined || (isObject(p.flashcardState)
      && Object.values(p.flashcardState).every(validReviewItem)))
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

/** 保存領域と生データを公開せず、検証結果と進捗を一度の読み取りで取得する。 */
export function getProgressSnapshot() {
  const state = readProgress();
  return { status: state.status, progress: "progress" in state ? state.progress : undefined };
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
    const log = progress.answerLog ??= {};
    const now = new Date();
    for (const e of entries) incrementStat(log, e.id, e.correct, now);
    touchStudyDay(progress, jstDateKey(now));
  });
}

function incrementStat(log: Record<string, AnswerStat>, id: string, correct: boolean, now: Date) {
  if (!Object.hasOwn(log, id)) {
    // Define an own data property even for ids such as "__proto__".
    Object.defineProperty(log, id, {
      value: { correct: 0, wrong: 0, lastSeen: "" }, enumerable: true, writable: true, configurable: true,
    });
  }
  const stat = log[id];
  stat[correct ? "correct" : "wrong"]++;
  stat.lastSeen = now.toISOString();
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
  return wrongQuestionIds(getAnswerLog());
}

export function validAnswerCounts({ correct, wrong }: AnswerStat): boolean {
  return isCount(correct) && isCount(wrong) && Number.isSafeInteger(correct + wrong);
}

function wrongQuestionIds(log: Record<string, AnswerStat>): string[] {
  return Object.entries(log)
    .filter(([, s]) => validAnswerCounts(s) && s.wrong > 0 && s.correct < s.wrong + 2)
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
  return daysUntilExam(getExamDate(), jstDateKey());
}

export function daysUntilExam(d: string | null, today: string): number | null {
  if (!d || !validDate(d)) return null;
  return (Date.parse(d) - Date.parse(today)) / DAY_MS;
}

export function getTargetGrade(): Grade | null {
  return getProgress().targetGrade ?? null;
}

export function setTargetGrade(grade: Grade | null): SaveResult {
  return updateProgress((p) => {
    if (grade === null) delete p.targetGrade;
    else if (grade === "1" || grade === "2") p.targetGrade = grade;
    else return "invalid-argument";
  });
}

export function getDailyReviewLimit(): DailyReviewLimit {
  return getProgress().dailyReviewLimit ?? 20;
}

export function setDailyReviewLimit(limit: DailyReviewLimit): SaveResult {
  return updateProgress((p) => {
    if (!validLimit(limit)) return "invalid-argument";
    p.dailyReviewLimit = limit;
  });
}

function validId(id: string): boolean {
  return typeof id === "string" && id.trim().length > 0;
}

function addDays(day: string, days: number): string {
  return new Date(Date.parse(day) + days * DAY_MS).toISOString().slice(0, 10);
}

function reviewIntervalCap(examDate: string | undefined, today: string): number {
  const daysLeft = daysUntilExam(examDate ?? null, today);
  return daysLeft && daysLeft > 0 ? Math.max(1, Math.floor(daysLeft / 2)) : Infinity;
}

function reviewOverdueDays({ box, dueDate, reason, lastPromotedDate }: ReviewItemState, today: string, cap: number): number {
  // A flagged retry keeps its box but has a one-day interval until promoted again.
  const retry = reason === "flagged" && (!lastPromotedDate || dueDate === addDays(lastPromotedDate, 1));
  const interval = retry ? 1 : REVIEW_INTERVALS[box];
  const advance = interval - Math.min(interval, cap);
  return (Date.parse(today) - Date.parse(dueDate)) / DAY_MS + advance;
}

/**
 * attemptId を渡すと、同じ演習の同じ設問は 1 回だけ記録する（2 回目以降は何もせず ok）。
 * 記録済みの印は成績と同じ 1 回の書き込みで保存するので、中断データの保存に失敗しても二重計上しない。
 */
export function recordReviewOutcome(
  questionId: string,
  outcome: "correct" | "wrong" | "flagged-correct" | "unanswered",
  attemptId?: string
): SaveResult {
  return updateProgress((p) => {
    if (!validId(questionId) || !["correct", "wrong", "flagged-correct", "unanswered"].includes(outcome)) {
      return "invalid-argument";
    }
    if (attemptId !== undefined) {
      if (!validId(attemptId)) return "invalid-argument";
      const entries = p.recordedOutcomes ?? [];
      const done = entries.find((entry) => entry.attemptId === attemptId)?.questionIds ?? [];
      if (done.includes(questionId)) return "skip";
      p.recordedOutcomes = [
        ...entries.filter((entry) => entry.attemptId !== attemptId),
        { attemptId, questionIds: [...done, questionId] },
      ].slice(-MAX_RECORDED_ATTEMPTS);
    }
    const now = new Date();
    const today = jstDateKey(now);
    const previous = p.reviewState && Object.hasOwn(p.reviewState, questionId)
      ? p.reviewState[questionId] : undefined;

    if (outcome !== "unanswered") {
      incrementStat(p.answerLog ??= {}, questionId, outcome !== "wrong", now);
      touchStudyDay(p, today);
    }
    if (outcome === "correct") {
      if (!previous || previous.graduated || previous.lastPromotedDate === today) return;
      if (reviewOverdueDays(previous, today, reviewIntervalCap(p.examDate, today)) < 0) return;
      previous.lastPromotedDate = today;
      if (previous.box === 4) {
        previous.graduated = true;
        return;
      }
      previous.box++;
      previous.dueDate = addDays(today, REVIEW_INTERVALS[previous.box]);
      return;
    }

    // Retain today's promotion marker across retries, including a reset to box 0.
    const item: ReviewItemState = {
      box: outcome === "flagged-correct" && previous && !previous.graduated ? previous.box : 0,
      reason: outcome === "flagged-correct" ? "flagged" : outcome,
      dueDate: outcome === "unanswered" ? today : addDays(today, 1),
    };
    if (previous?.lastPromotedDate === today) item.lastPromotedDate = today;
    p.reviewState = { ...p.reviewState, [questionId]: item };
  });
}

export interface ReviewQueueOptions {
  grade?: Grade;
  questionGradeMap?: Record<string, Grade>;
  limit?: number;
}

export interface DueReviewItem {
  id: string;
  box: number;
  dueDate: string;
  reason: ReviewItemState["reason"];
  overdueDays: number;
}

/** Keep the scheduled date visible. Only eligibility and lateness use the shorter interval. */
export function getDueReviewSummary(options?: ReviewQueueOptions) {
  return buildDueReviewSummary(getProgress(), jstDateKey(), options);
}

export function buildDueReviewSummary(
  p: UserProgress, today: string, { grade, questionGradeMap, limit }: ReviewQueueOptions = {}
) {
  const cap = reviewIntervalCap(p.examDate, today);
  const reviewState = p.reviewState ?? {};
  const items = new Map(Object.entries(reviewState));
  for (const id of wrongQuestionIds(p.answerLog ?? {})) {
    if (!Object.hasOwn(reviewState, id)) items.set(id, { box: 0, dueDate: today, reason: "wrong" });
  }

  const queue: DueReviewItem[] = [];
  for (const [id, item] of items) {
    if (item.graduated || (grade && questionGradeMap && questionGradeMap[id] !== grade)) continue;
    const { box, dueDate, reason } = item;
    const overdueDays = reviewOverdueDays(item, today, cap);
    if (overdueDays >= 0) queue.push({ id, box, dueDate, reason, overdueDays });
  }
  queue.sort((a, b) => b.overdueDays - a.overdueDays || a.box - b.box
    || REVIEW_PRIORITY[a.reason] - REVIEW_PRIORITY[b.reason]);
  return { total: queue.length, queue: limit === undefined ? queue : queue.slice(0, Math.max(0, limit)) };
}

export function getDueReviewQueue(options?: ReviewQueueOptions): DueReviewItem[] {
  return getDueReviewSummary(options).queue;
}

// ---------------------------------------------------------------------------
// 暗記カードのカード別習熟（問題バンクと同じ間隔復習ルール）
// ---------------------------------------------------------------------------

export interface FlashcardQueueOptions {
  grade?: Grade;
  /** カード id → 級。grade 指定時の絞り込みに使う（「共通」はどの級にも含める） */
  cardGradeMap?: Record<string, Grade | "共通">;
  limit?: number;
}

/**
 * knew=false → 箱 0・翌日に再点検。
 * knew=true  → 未登録なら「既知」として卒業扱いで登録（要復習には積まない）、復習中なら期限到来時だけ 1 段昇格、卒業済みは維持。
 */
export function recordFlashcardOutcome(cardId: string, knew: boolean): SaveResult {
  return updateProgress((p) => {
    if (!validId(cardId) || typeof knew !== "boolean") return "invalid-argument";
    const today = jstDateKey();
    touchStudyDay(p, today);
    const state = p.flashcardState ?? {};
    const previous = Object.hasOwn(state, cardId) ? state[cardId] : undefined;

    if (!knew) {
      const item: ReviewItemState = { box: 0, dueDate: addDays(today, 1), reason: "wrong" };
      if (previous?.lastPromotedDate === today) item.lastPromotedDate = today;
      // 計算プロパティ名なので "__proto__" のような id も自身のプロパティになる
      p.flashcardState = { ...state, [cardId]: item };
      return;
    }
    if (!previous) {
      p.flashcardState = {
        ...state,
        [cardId]: { box: 4, dueDate: today, graduated: true, reason: "wrong", lastPromotedDate: today },
      };
      return;
    }
    if (previous.graduated || previous.lastPromotedDate === today) return;
    if (reviewOverdueDays(previous, today, reviewIntervalCap(p.examDate, today)) < 0) return;
    previous.lastPromotedDate = today;
    if (previous.box === 4) {
      previous.graduated = true;
      return;
    }
    previous.box++;
    previous.dueDate = addDays(today, REVIEW_INTERVALS[previous.box]);
  });
}

export function getFlashcardState(): Record<string, ReviewItemState> {
  return getProgress().flashcardState ?? {};
}

export function getDueFlashcards(
  { grade, cardGradeMap, limit }: FlashcardQueueOptions = {}
): { total: number; queue: DueReviewItem[] } {
  const p = getProgress();
  const today = jstDateKey();
  const cap = reviewIntervalCap(p.examDate, today);
  const queue: DueReviewItem[] = [];
  for (const [id, item] of Object.entries(p.flashcardState ?? {})) {
    if (item.graduated) continue;
    // マップが渡されたら未知 ID（削除済みカード等）は級指定の有無にかかわらず除外し、/home・/review と /flashcards の件数を一致させる
    if (cardGradeMap && !Object.hasOwn(cardGradeMap, id)) continue;
    if (grade) {
      const cardGrade = cardGradeMap ? cardGradeMap[id] : undefined;
      if (cardGrade !== grade && cardGrade !== "共通") continue;
    }
    const overdueDays = reviewOverdueDays(item, today, cap);
    if (overdueDays >= 0) queue.push({ id, box: item.box, dueDate: item.dueDate, reason: item.reason, overdueDays });
  }
  queue.sort((a, b) => b.overdueDays - a.overdueDays || a.box - b.box);
  return { total: queue.length, queue: limit === undefined ? queue : queue.slice(0, Math.max(0, limit)) };
}

export function getFlashcardMasterySummary(cardIds: string[]) {
  const p = getProgress();
  const today = jstDateKey();
  const cap = reviewIntervalCap(p.examDate, today);
  const state = p.flashcardState ?? {};
  const summary = { total: 0, mastered: 0, learning: 0, unseen: 0, due: 0 };
  for (const id of cardIds) {
    summary.total++;
    const item = Object.hasOwn(state, id) ? state[id] : undefined;
    if (!item) summary.unseen++;
    else if (item.graduated) summary.mastered++;
    else {
      summary.learning++;
      if (reviewOverdueDays(item, today, cap) >= 0) summary.due++;
    }
  }
  return summary;
}

export function recordCalcAttempt(topicId: string, isCorrect: boolean): SaveResult {
  return updateProgress((p) => {
    if (!validId(topicId) || typeof isCorrect !== "boolean") return "invalid-argument";
    const now = new Date();
    incrementStat(p.calcStats ??= {}, topicId, isCorrect, now);
    touchStudyDay(p, jstDateKey(now));
  });
}

export function getCalcStats(): Record<string, AnswerStat> {
  return getProgress().calcStats ?? {};
}

export function hasCompletedAttempt(attemptId: string): boolean {
  return getProgress().completedAttemptIds?.includes(attemptId) ?? false;
}

export function markAttemptCompleted(attemptId: string): SaveResult {
  return updateProgress((p) => {
    if (!validId(attemptId)) return "invalid-argument";
    const ids = p.completedAttemptIds ?? [];
    if (ids.includes(attemptId)) return "skip";
    p.completedAttemptIds = [...ids, attemptId].slice(-100);
  });
}

// ---------------------------------------------------------------------------
// 実技（記述）の自己採点
// ---------------------------------------------------------------------------

export function savePracticalAttempt(
  caseId: string,
  attempt: Omit<PracticalAttempt, "date">
): SaveResult {
  return updateProgress((p) => {
    const now = new Date();
    const entry: PracticalAttempt = {
      answerText: attempt.answerText,
      checkedIndices: attempt.checkedIndices,
      score: attempt.score,
      total: attempt.total,
      date: now.toISOString(),
    };
    if (!validId(caseId) || !validPracticalAttempt(entry)) return "invalid-argument";
    // 検証済み（密・一意）なので、昇順のコピーにするだけでよい
    entry.checkedIndices = [...entry.checkedIndices].sort((a, b) => a - b);
    const all = p.practicalAttempts ?? {};
    const previous = Object.hasOwn(all, caseId) ? all[caseId] : [];
    // 計算プロパティ名なので "__proto__" のような id も自身のプロパティになる
    p.practicalAttempts = { ...all, [caseId]: [...previous, entry].slice(-MAX_PRACTICAL_ATTEMPTS) };
    touchStudyDay(p, jstDateKey(now));
  });
}

/** 古い順。最後の要素が直近の回。 */
export function getPracticalAttempts(caseId: string): PracticalAttempt[] {
  const all = getAllPracticalAttempts();
  return Object.hasOwn(all, caseId) ? all[caseId] : [];
}

export function getAllPracticalAttempts(): Record<string, PracticalAttempt[]> {
  return getProgress().practicalAttempts ?? {};
}

// ---------------------------------------------------------------------------
// Study streak
// ---------------------------------------------------------------------------

function touchStudyDay(progress: UserProgress, today = jstDateKey()) {
  const days = new Set(progress.studyDays);
  days.add(today);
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

/** 全講義の学習メモ（lessonId → 本文）。横断検索用 */
export function getAllLessonNotes(): Record<string, string> {
  return getProgress().lessonNotes ?? {};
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
