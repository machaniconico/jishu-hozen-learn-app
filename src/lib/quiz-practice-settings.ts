import { parsePracticeSettings } from "@/lib/exam-session";
import type { BankQuestion } from "@/lib/exam-types";
import { CATEGORIES, type CategoryId, type Grade } from "@/lib/lessons-data";
import {
  buildPracticeSetFrom, getBankQuestions, shuffle, shuffleQuestionOptions, type BuildOptions,
} from "@/lib/question-bank";

export const PRACTICE_ID = "custom-practice";
export const PRACTICE_COUNTS = [5, 10, 20, 30] as const;
const levels = { all: undefined, basic: 1, standard: 2, hard: 3 } as const;

export interface QuizPracticeSettings {
  grade: Grade;
  categories: CategoryId[];
  difficulty: keyof typeof levels;
  priority: "balanced" | "unseen" | "weak";
  count: typeof PRACTICE_COUNTS[number];
  instantFeedback: boolean;
}

export function normalizePracticeSettings(value: unknown): QuizPracticeSettings | undefined {
  const settings = parsePracticeSettings(value);
  if (!settings) return;
  return { ...settings, categories: CATEGORIES.map(c => c.id).filter(id => settings.categories.includes(id)) };
}

/** プレビューと抽選で同じ候補を使う。重複IDは選択範囲内で一度だけ数える。 */
export function getPracticeCandidates(settings: QuizPracticeSettings, source?: readonly BankQuestion[]) {
  const valid = normalizePracticeSettings(settings);
  const byCategory = new Map<CategoryId, BankQuestion[]>();
  const counts: Record<string, number> = {};
  const seen = new Set<string>();
  const pool = valid
    ? getBankQuestions({ grade: valid.grade, difficulty: levels[valid.difficulty] }, source)
    : [];

  for (const { id } of CATEGORIES) {
    const unique = new Map(pool.filter(q => q.category === id).map(q => [q.id, q]));
    if (!valid?.categories.includes(id)) {
      counts[id] = unique.size;
      continue;
    }
    const group = [...unique.values()].filter(q => !seen.has(q.id));
    for (const q of group) seen.add(q.id);
    counts[id] = group.length;
    if (group.length) byCategory.set(id, group);
  }
  return { byCategory, counts, total: seen.size, actualCount: Math.min(valid?.count ?? 0, seen.size) };
}

/** 優先順に並んだ各科目の先頭から1問ずつ取り、尽きた科目を飛ばす。 */
function distributePractice(groups: readonly BankQuestion[][], count: number) {
  const picked: BankQuestion[] = [];
  for (let round = 0; picked.length < count; round++) {
    const before = picked.length;
    for (const group of groups) {
      if (group[round]) picked.push(group[round]);
      if (picked.length === count) break;
    }
    if (picked.length === before) break;
  }
  return picked;
}

export function buildQuizPractice(
  settings: QuizPracticeSettings,
  answerLog: BuildOptions["answerLog"],
  source?: readonly BankQuestion[]
) {
  const { byCategory, actualCount } = getPracticeCandidates(settings, source);
  const groups = shuffle([...byCategory.values()]).map(group =>
    buildPracticeSetFrom(group, actualCount, {
      priority: settings.priority === "balanced" ? "random" : settings.priority,
      answerLog,
    })
  );
  return distributePractice(groups, actualCount).map(shuffleQuestionOptions);
}
