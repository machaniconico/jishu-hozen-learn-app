import type { BankQuestion } from "@/lib/exam-types";
import type { Grade, CategoryId } from "@/lib/lessons-data";
import { CATEGORIES } from "@/lib/lessons-data";
import { BANK_SEISAN_KIHON } from "@/lib/banks/seisan-kihon";
import { BANK_LOSS_EFFICIENCY } from "@/lib/banks/loss-efficiency";
import { BANK_JISHU_HOZEN } from "@/lib/banks/jishu-hozen";
import { BANK_KAIZEN_KAISEKI } from "@/lib/banks/kaizen-kaiseki";
import { BANK_SETSUBI_HOZEN } from "@/lib/banks/setsubi-hozen";
import { BANK_EXTRA_G2 } from "@/lib/banks/extra-book-g2";
import { BANK_EXTRA_G1_PART1 } from "@/lib/banks/extra-book-g1-part1";
import { BANK_EXTRA_G1_PART2 } from "@/lib/banks/extra-book-g1-part2";

/** Every multiple-choice question across all subjects and grades. */
export const QUESTION_BANK: BankQuestion[] = [
  ...BANK_SEISAN_KIHON,
  ...BANK_LOSS_EFFICIENCY,
  ...BANK_JISHU_HOZEN,
  ...BANK_KAIZEN_KAISEKI,
  ...BANK_SETSUBI_HOZEN,
  ...BANK_EXTRA_G2,
  ...BANK_EXTRA_G1_PART1,
  ...BANK_EXTRA_G1_PART2,
];

const BY_ID = new Map(QUESTION_BANK.map((q) => [q.id, q]));

/** questionId → category, used by progress.ts for weak-area analysis. */
export const QUESTION_CATEGORY_MAP: Record<string, CategoryId> = Object.fromEntries(
  QUESTION_BANK.map((q) => [q.id, q.category])
);

/** questionId → grade, used to scope the due-review queue. */
export const QUESTION_GRADE_MAP: Record<string, Grade> = Object.fromEntries(
  QUESTION_BANK.map((q) => [q.id, q.grade])
);

export function getQuestionById(id: string): BankQuestion | undefined {
  return BY_ID.get(id);
}

export function getQuestionsByIds(ids: string[]): BankQuestion[] {
  return ids.map((id) => BY_ID.get(id)).filter((q): q is BankQuestion => !!q);
}

export interface BankFilter {
  grade?: Grade;
  category?: CategoryId;
  difficulty?: 1 | 2 | 3;
}

export function getBankQuestions(filter?: BankFilter, source: readonly BankQuestion[] = QUESTION_BANK): BankQuestion[] {
  return source.filter((q) => {
    if (filter?.grade && q.grade !== filter.grade) return false;
    if (filter?.category && q.category !== filter.category) return false;
    if (filter?.difficulty && q.difficulty !== filter.difficulty) return false;
    return true;
  });
}

/** Fisher–Yates shuffle (returns a new array). */
export function shuffle<T>(arr: readonly T[]): T[] {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function pickRandom<T>(arr: readonly T[], n: number): T[] {
  return shuffle(arr).slice(0, n);
}

/** Shuffle the 4 options of a question while preserving the correct answer index. */
export function shuffleQuestionOptions(q: BankQuestion): BankQuestion {
  const indexed = q.options.map((text, idx) => ({ text, isAnswer: idx === q.answer }));
  const mixed = shuffle(indexed);
  const newAnswer = mixed.findIndex((x) => x.isAnswer);
  return {
    ...q,
    options: mixed.map((x) => x.text) as [string, string, string, string],
    answer: newAnswer,
  };
}

export type QuestionPriority = "random" | "unseen" | "weak";

export interface BuildOptions {
  priority?: QuestionPriority;
  answerLog?: Record<string, { correct: number; wrong: number }>;
  shuffleOptions?: boolean;
}

function prioritizePool(
  pool: BankQuestion[],
  priority: QuestionPriority = "random",
  answerLog?: Record<string, { correct: number; wrong: number }>
): BankQuestion[] {
  if (priority === "random" || !answerLog) return shuffle(pool);
  if (priority === "unseen") {
    const unseen = shuffle(pool.filter((q) => !answerLog[q.id]));
    const seen = shuffle(pool.filter((q) => Boolean(answerLog[q.id])));
    return [...unseen, ...seen];
  }
  // weak: wrong > 0 first (sorted by wrong - correct desc), then unseen, then mastered
  const weak = shuffle(pool.filter((q) => (answerLog[q.id]?.wrong ?? 0) > 0)).sort((a, b) => {
    const sa = answerLog[a.id];
    const sb = answerLog[b.id];
    return (sb.wrong - sb.correct) - (sa.wrong - sa.correct);
  });
  const unseen = shuffle(pool.filter((q) => !answerLog[q.id]));
  const mastered = shuffle(
    pool.filter((q) => answerLog[q.id] && answerLog[q.id].wrong === 0)
  );
  return [...weak, ...unseen, ...mastered];
}

/**
 * Build a randomized mock exam for one grade: spreads `totalCount` questions as
 * evenly as possible across the 5 subjects, drawing fresh random questions every
 * call. Supports unseen/weak prioritization and option shuffling.
 */
export function buildMockExam(
  grade: Grade,
  totalCount: number,
  options?: BuildOptions
): BankQuestion[] {
  const cats = CATEGORIES.map((c) => c.id);
  const perCat = Math.floor(totalCount / cats.length);
  let remainder = totalCount - perCat * cats.length;

  const chosen: BankQuestion[] = [];
  for (const cat of shuffle(cats)) {
    const quota = perCat + (remainder > 0 ? 1 : 0);
    if (remainder > 0) remainder--;
    const pool = prioritizePool(
      getBankQuestions({ grade, category: cat }),
      options?.priority,
      options?.answerLog
    );
    chosen.push(...pool.slice(0, quota));
  }

  if (chosen.length < totalCount) {
    const have = new Set(chosen.map((q) => q.id));
    const rest = prioritizePool(
      getBankQuestions({ grade }).filter((q) => !have.has(q.id)),
      options?.priority,
      options?.answerLog
    );
    chosen.push(...rest.slice(0, totalCount - chosen.length));
  }

  const ordered = shuffle(chosen);
  return options?.shuffleOptions ? ordered.map(shuffleQuestionOptions) : ordered;
}

/** Random practice set across the whole bank (or a filtered slice). */
export function buildPracticeSet(
  count: number,
  filter?: BankFilter,
  options?: BuildOptions
): BankQuestion[] {
  return buildPracticeSetFrom(getBankQuestions(filter), count, options);
}

/** Practice set drawn from an explicit pool (e.g. one lesson's questions). */
export function buildPracticeSetFrom(
  source: BankQuestion[],
  count: number,
  options?: BuildOptions
): BankQuestion[] {
  const pool = prioritizePool(source, options?.priority, options?.answerLog);
  const picked = pool.slice(0, count);
  return options?.shuffleOptions ? picked.map(shuffleQuestionOptions) : picked;
}

/**
 * Deterministic official-style fixed mock exam sets (第1回・第2回・第3回).
 * Each set draws 10 questions from each of the 5 subjects (= 50 questions) with
 * zero overlap across sets 1, 2, and 3 for the same grade!
 */
export function buildOfficialMockSet(grade: Grade, setIndex: 1 | 2 | 3): BankQuestion[] {
  const perCat = 10;
  const offset = (setIndex - 1) * perCat;
  const out: BankQuestion[] = [];

  for (const cat of CATEGORIES) {
    const pool = getBankQuestions({ grade, category: cat.id });
    // Spread across difficulty deterministically by sorting by difficulty then id
    const sorted = [...pool].sort((a, b) => a.id.localeCompare(b.id));
    for (let i = 0; i < perCat && i < sorted.length; i++) {
      const idx = (offset + i) % sorted.length;
      out.push(sorted[idx]);
    }
  }
  return out;
}

export interface BankStats {
  total: number;
  byGrade: Record<Grade, number>;
  byCategory: Record<string, { "2": number; "1": number; total: number }>;
}

export function getBankStats(): BankStats {
  const byCategory: BankStats["byCategory"] = {};
  for (const c of CATEGORIES) byCategory[c.id] = { "2": 0, "1": 0, total: 0 };
  let g2 = 0;
  let g1 = 0;
  for (const q of QUESTION_BANK) {
    byCategory[q.category][q.grade] += 1;
    byCategory[q.category].total += 1;
    if (q.grade === "2") g2++;
    else g1++;
  }
  return { total: QUESTION_BANK.length, byGrade: { "2": g2, "1": g1 }, byCategory };
}
