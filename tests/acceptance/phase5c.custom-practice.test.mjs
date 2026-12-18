import { afterEach, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

const src = new URL("../../src/", import.meta.url);
registerHooks({
  resolve(id, context, next) {
    if (id.startsWith("@/")) return { url: new URL(id.slice(2) + ".ts", src).href, shortCircuit: true };
    return next(id, context);
  },
});
const { CATEGORIES } = await import("@/lib/lessons-data");
const { buildQuizPractice, getPracticeCandidates, normalizePracticeSettings, PRACTICE_ID } =
  await import("@/lib/quiz-practice-settings");
const bank = await import("@/lib/question-bank");
const session = await import("@/lib/exam-session");
const runtime = await import("@/lib/exam-runtime");
const progress = await import("@/lib/progress");
const ids = CATEGORIES.map(c => c.id);
const [a, b, c] = ids;
const settings = {
  grade: "1", categories: [a, b], count: 10, difficulty: "standard", priority: "weak", instantFeedback: false,
};
const pool = (category, n) => Array.from({ length: n }, (_, i) => ({
  ...bank.QUESTION_BANK[0], grade: "1", category, difficulty: 2, id: category + i,
}));

describe("C-1 候補と均等出題", () => {
  it("0科目・候補0問・1科目1問・希望30問未満", () => {
    for (const [categories, n, expected] of [[[], 5, 0], [[a], 0, 0], [[a], 1, 1], [[a], 12, 12]]) {
      const s = { ...settings, count: 30, categories };
      const source = pool(a, n);
      const preview = getPracticeCandidates(s, source);
      assert.equal(preview.total, expected);
      assert.equal(preview.actualCount, expected);
      assert.equal(buildQuizPractice(s, {}, source).length, expected);
    }
  });

  it("重複・範囲外を除き、不足分を残りの科目へ配分", () => {
    const s = { ...settings, categories: [a, a, "unknown", b, c] };
    const source = [...pool(a, 1), ...pool(b, 16), ...pool(c, 10), ...pool(b, 5),
      ...pool(ids[3], 10), { ...pool(a, 1)[0], id: "other", grade: "2" },
      { ...pool(a, 1)[0], id: "easy", difficulty: 1 }, { ...pool(b, 1)[0], category: c }];
    assert.deepEqual(normalizePracticeSettings(s).categories, [a, b, c]);
    const preview = getPracticeCandidates(s, source);
    assert.equal(preview.total, 27);
    assert.deepEqual([a,b,c].map(id => preview.counts[id]), [1,16,10]);
    for (const count of [10, 30]) {
      const run = buildQuizPractice({ ...s, count }, {}, source);
      assert.equal(new Set(run.map(q => q.id)).size, run.length);
      assert.equal(run.length, Math.min(27, count));
      assert.ok(run.every(q => q.grade === "1" && [a,b,c].includes(q.category) && q.difficulty === 2));
      const sizes = [a,b,c].map(id => run.filter(q => q.category === id).length);
      assert.equal(sizes[0], 1);
      if (count === 10) assert.equal(Math.abs(sizes[1] - sizes[2]), 1);
    }
  });

  it("5科目・両級・全難易度で予告と出題が一致", () => {
    for (const grade of ["1", "2"]) for (const difficulty of ["all", "basic", "standard", "hard"]) {
      const s = { ...settings, grade, difficulty, categories: ids, count: 30 };
      const p = getPracticeCandidates(s);
      const run = buildQuizPractice(s, {});
      assert.equal(run.length, p.actualCount);
      assert.equal(run.length, Math.min(30, p.total));
      assert.ok(run.every(q => q.grade === grade && (difficulty === "all" ||
        q.difficulty === ["all","basic","standard","hard"].indexOf(difficulty))));
      if (difficulty === "all") for (const id of ids) assert.equal(run.filter(q => q.category === id).length, 6);
    }
  });

  it("各科目内で苦手・未出題を優先", () => {
    const source = [...pool(a, 15), ...pool(b, 15)];
    const log = Object.fromEntries(source.filter(q => !q.id.endsWith("14")).map(q =>
      [q.id, { correct: 0, wrong: q.id.endsWith("13") ? 1 : 0 }]));
    for (const [priority, suffix] of [["weak","13"], ["unseen","14"]]) {
      assert.ok(buildQuizPractice({ ...settings, priority }, log, source).slice(0,2).every(q => q.id.endsWith(suffix)));
    }
  });
});

beforeEach(() => {
  const data = new Map();
  globalThis.window = globalThis;
  globalThis.localStorage = {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
    removeItem: key => data.delete(key),
  };
});
afterEach(() => {
  delete globalThis.window;
  delete globalThis.localStorage;
});

describe("C-2 中断・再開", () => {
  const run = buildQuizPractice(settings, {});
  const saved = {
    version: 1, attemptId: "one", mode: "quiz", title: "短時間演習", grade: "1", examId: PRACTICE_ID,
    instantFeedback: false, questionIds: run.map(q => q.id), optionOrders: run.map(runtime.optionOrderOf),
    answers: run.map((_,i) => i === 0 ? 2 : null), flags: run.map((_,i) => i === 1), currentIndex: 1,
    timeLimitSec: null, elapsedSec: 4, interruptedCount: 1, interruptedSec: 0,
    startedAt: new Date().toISOString(), updatedAt: new Date().toISOString(), practiceSettings: settings,
  };
  it("選択肢順・解答・フラグと再挑戦条件を復元", () => {
    assert.ok(session.saveExamSession(saved).ok);
    const restored = runtime.loadResumableSession("quiz");
    assert.deepEqual(restored, saved);
    assert.deepEqual(runtime.restoreQuestions(restored), run);
    const retry = buildQuizPractice(restored.practiceSettings, {});
    assert.equal(retry.length, settings.count);
    assert.ok(retry.every(q => settings.categories.includes(q.category) && q.grade === "1" && q.difficulty === 2));
    assert.equal(session.clearExamSessionIfAttempt("another"), false);
    assert.deepEqual(session.loadExamSession(), saved);
  });

  it("旧形式・条件欠損・不正値でも保存問題をそのまま再開", () => {
    for (const practiceSettings of [undefined, null, {}, { ...settings, priority: "bad" },
      { ...settings, count: 99 }, { ...settings, grade: "2" }, { ...settings, categories: ["bad"] }]) {
      const old = { ...saved, examId: practiceSettings === undefined ? "quiz" : PRACTICE_ID, practiceSettings };
      localStorage.setItem(session.EXAM_SESSION_STORAGE_KEY, JSON.stringify(old));
      const restored = runtime.loadResumableSession("quiz");
      assert.equal(restored.practiceSettings, undefined);
      assert.deepEqual(runtime.restoreQuestions(restored), run);
      assert.deepEqual(restored.flags, old.flags);
    }
  });
});

describe("C-3 復習と履歴", () => {
  const questions = bank.QUESTION_BANK.slice(0, 3);
  const [wrong, flagged, skipped] = questions;
  const answers = [(wrong.answer + 1) % 4, flagged.answer, null];
  const result = {
    examId: PRACTICE_ID, grade: "2", total: 3, correct: 1, percent: 33, passed: false,
    durationSec: 45, date: new Date().toISOString(), subjects: [], wrongIds: [wrong.id],
  };
  const record = i => runtime.recordQuestionOutcome(questions[i], answers[i], i === 1, "short").ok;

  it("即時記録・採点・再採点を通して一度だけ復習に反映し、模試履歴を増やさない", () => {
    assert.ok(record(0));
    const options = { attemptId: "short", isPracticeMode: true, recordResult: true, recordQuestion: record };
    assert.ok(runtime.saveAttempt(result, options));
    assert.ok(runtime.saveAttempt(result, options));
    const { answerLog, reviewState } = progress.getProgressSnapshot().progress;
    assert.equal(answerLog[wrong.id].wrong, 1);
    assert.equal(answerLog[flagged.id].correct, 1);
    assert.equal(answerLog[skipped.id], undefined);
    assert.deepEqual(questions.map(q => reviewState[q.id].reason), ["wrong", "flagged", "unanswered"]);
    assert.deepEqual(progress.getExamResults(), []);
  });

  it("講義の範囲と固定・ランダム模試の出題・保存を維持", async () => {
    const { getQuestionsForLesson } = await import("@/lib/lesson-question-map");
    const lesson = getQuestionsForLesson("5s");
    assert.ok(lesson.length);
    assert.ok(bank.buildPracticeSetFrom(lesson, 10).every(q => lesson.includes(q)));
    for (const run of [bank.buildMockExam("2", 50), bank.buildOfficialMockSet("2", 1)]) {
      for (const id of ids) assert.equal(run.filter(q => q.category === id).length, 10);
    }
    for (const examId of ["quiz", "mock", "official"]) {
      assert.ok(runtime.saveAttempt({ ...result, examId }, {
        attemptId: examId, recordResult: examId !== "quiz", isPracticeMode: false, recordQuestion: () => true,
      }));
    }
    assert.deepEqual(progress.getExamResults().map(r => r.examId), ["mock", "official"]);
  });

  it("保存失敗はランナーへ通知", () => {
    localStorage.setItem = () => { throw new Error("storage failure"); };
    assert.equal(runtime.saveAttempt(result, {
      attemptId: "short", isPracticeMode: true, recordResult: false, recordQuestion: record,
    }), false);
  });
});
