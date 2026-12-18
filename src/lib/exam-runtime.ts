import type { BankQuestion, ExamResult } from "@/lib/exam-types";
import { loadExamSession, clearExamSession, type ExamSession } from "@/lib/exam-session";
import {
  getDueReviewSummary, hasCompletedAttempt, markAttemptCompleted,
  recordReviewOutcome, saveExamResult, type SaveResult,
} from "@/lib/progress";
import { getQuestionById, getQuestionsByIds, QUESTION_GRADE_MAP } from "@/lib/question-bank";
import type { CategoryId, Grade } from "@/lib/lessons-data";

export type SessionMode = ExamSession["mode"];

const MODE_PATH: Record<SessionMode, string> = {
  exam: "/exam",
  "past-exam": "/past-exam",
  quiz: "/quiz",
  review: "/review",
};

export function resumeHref(mode: SessionMode): string {
  return `${MODE_PATH[mode]}?resume=1`;
}

/** 出題中の選択肢の並びを、問題バンク側の index の順列として表す */
export function optionOrderOf(q: BankQuestion): number[] {
  const base = getQuestionById(q.id);
  if (!base) return q.options.map((_, i) => i);
  const used = new Set<number>([base.answer]);
  return q.options.map((text, k) => {
    if (k === q.answer) return base.answer;
    let j = base.options.findIndex((option, i) => !used.has(i) && option === text);
    if (j < 0) j = base.options.findIndex((_, i) => !used.has(i));
    used.add(j);
    return j;
  });
}

/** 保存データから出題を組み立て直す。問題が差し替わっていて復元できなければ null */
export function restoreQuestions(session: ExamSession): BankQuestion[] | null {
  const out: BankQuestion[] = [];
  for (let i = 0; i < session.questionIds.length; i++) {
    const base = getQuestionById(session.questionIds[i]);
    const order = session.optionOrders[i];
    if (!base || order.length !== base.options.length) return null;
    out.push({
      ...base,
      options: order.map((j) => base.options[j]) as BankQuestion["options"],
      answer: order.indexOf(base.answer),
    });
  }
  return out;
}

/** 再開できる中断データ。採点済みの残骸はここで掃除する */
export function loadResumableSession(mode?: SessionMode): ExamSession | null {
  const session = loadExamSession();
  if (!session) return null;
  if (hasCompletedAttempt(session.attemptId)) {
    clearExamSession();
    return null;
  }
  return !mode || session.mode === mode ? session : null;
}

/** 回答もフラグも無い中断データは、確認なしで上書きしてよい */
export function hasSessionWork(session: ExamSession): boolean {
  return session.answers.some((a) => a !== null) || session.flags.some(Boolean);
}

/** 今日の点検キュー。grade 未指定は全級、category は任意の絞り込み */
export function getDueQuestions(grade?: Grade, category?: CategoryId): BankQuestion[] {
  const { queue } = getDueReviewSummary(
    grade ? { grade, questionGradeMap: QUESTION_GRADE_MAP } : {}
  );
  const questions = getQuestionsByIds(queue.map((item) => item.id));
  return category ? questions.filter((q) => q.category === category) : questions;
}

/** 即時解説での確定時と、最後の一括採点で同じ復習ルールを使う。 */
export function recordQuestionOutcome(
  q: BankQuestion, answer: number | null, flagged: boolean, attemptId?: string
): SaveResult {
  const outcome =
    answer === null ? "unanswered"
    : answer !== q.answer ? "wrong"
    : flagged ? "flagged-correct"
    : "correct";
  return recordReviewOutcome(q.id, outcome, attemptId);
}

/** 模試履歴の有無にかかわらず全問を復習に反映し、一部の保存失敗も呼び出し元に返す。 */
export function saveAttempt(result: ExamResult, options: {
  attemptId: string;
  recordResult: boolean;
  isPracticeMode: boolean;
  recordQuestion: (index: number) => boolean;
  onFinish?: (result: ExamResult) => SaveResult | void;
}): boolean {
  const { attemptId, recordResult, isPracticeMode, recordQuestion, onFinish } = options;
  if (hasCompletedAttempt(attemptId)) return true;
  let ok = true;
  if (recordResult && !isPracticeMode) ok = saveExamResult(result).ok;
  for (let i = 0; i < result.total; i++) {
    if (!recordQuestion(i)) ok = false;
  }
  const extra = onFinish?.(result);
  if (extra && !extra.ok) ok = false;
  return markAttemptCompleted(attemptId).ok && ok;
}
