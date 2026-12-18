import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

const src = new URL("../../src/", import.meta.url);
registerHooks({
  resolve(id, context, next) {
    if (id.startsWith("@/")) return { url: new URL(id.slice(2) + ".ts", src).href, shortCircuit: true };
    return next(id, context);
  },
});

const { buildStudyRoadmap, prioritySubject, reviewParams, examPlan } = await import("@/lib/study-roadmap");
const { getBankQuestions } = await import("@/lib/question-bank");
const { CATEGORIES, getLessons, getCategoryStorageId } = await import("@/lib/lessons-data");
const { getLessonForQuestion, getLessonHref } = await import("@/lib/lesson-question-map");
const { jstDateKey, daysUntilExam, getProgressSnapshot } = await import("@/lib/progress");

const today = "2026-12-18";
const category = CATEGORIES[0].id;
const questions = getBankQuestions({ grade: "2", category });
const stat = (correct, wrong) => ({ correct, wrong, lastSeen: today });
const log = (n, correct, wrong, pool = questions) =>
  Object.fromEntries(pool.slice(0, n).map(q => [q.id, stat(correct, wrong)]));
const roadmap = (answerLog = {}, fields = {}, grade = "2", date = today) =>
  buildStudyRoadmap(grade, {
    status: "ok", progress: { schemaVersion: 2, categories: {}, answerLog, ...fields },
  }, date);
const first = (...args) => roadmap(...args).subjects[0];
const due = { box: 0, reason: "wrong", dueDate: today };

describe("A-1 級別の弱点診断", () => {
  it("0、4、5問と70%の境界。表示の丸めで判定を変えない", () => {
    assert.equal(first().status, "unstarted");
    assert.equal(first().percent, null);
    assert.equal(first(log(4, 0, 1)).status, "insufficient");
    for (const [correct, wrong, percent, status] of [
      [69, 31, 69, "focus"], [6999, 3001, 69.99, "focus"], [7, 3, 70, "steady"],
    ]) {
      const s = first(log(5, correct, wrong));
      assert.equal(s.answered, 5);
      assert.equal(s.percent, percent);
      assert.equal(s.status, status);
    }
  });

  it("同じ設問の100回答も1問分の重み", () => {
    assert.equal(first(log(1, 100, 0)).answered, 1);
    const s = first({ ...log(5, 0, 1), ...log(1, 100, 0) });
    assert.equal(s.percent, 20);
    assert.equal(s.answered, 5);
    assert.equal(s.status, "focus");
  });

  it("無効な履歴・削除済みID・計算・実技を除外する", () => {
    const invalid = [[-1, 3], [1, -2], [0.5, 1], [2, 1.1], [NaN, 1], [1, Infinity], [0, 0]];
    const answerLog = Object.fromEntries(invalid.map(([c, w], i) => [questions[i].id, stat(c, w)]));
    const map = roadmap({ ...answerLog, deleted: stat(0, 5), constructor: stat(0, 1) }, {
      reviewState: { deleted: due }, calcStats: log(5, 1, 0), practicalAttempts: { case1: [] },
    });
    assert.ok(map.subjects.every(s => !s.answered && !s.due && s.percent === null));
    assert.equal(prioritySubject(map), undefined);
  });

  it("2級と1級を分離し各5科目の収録数・期限件数を集計する", () => {
    const other = getBankQuestions({ grade: "1", category });
    const both = { ...log(5, 1, 0), ...log(5, 0, 1, other) };
    for (const grade of ["2", "1"]) {
      const { subjects } = roadmap(both, {}, grade);
      assert.equal(subjects.length, 5);
      for (const s of subjects) {
        assert.equal(s.questionCount, getBankQuestions({ grade, category: s.category }).length);
        assert.equal(s.total, getLessons(grade, s.category).length);
      }
      assert.equal(subjects[0].answered, 5);
      assert.equal(subjects[0].due, grade === "2" ? 0 : 5);
      assert.equal(subjects[0].percent, grade === "2" ? 100 : 0);
    }
  });

  it("同率は科目順で安定し、期限到来があれば優先する", () => {
    const other = getBankQuestions({ grade: "2", category: CATEGORIES[1].id });
    const tied = { ...log(5, 6, 4, other), ...log(5, 6, 4) };
    assert.equal(prioritySubject(roadmap(tied)).category, category);
    assert.equal(prioritySubject(roadmap(tied, { reviewState: { [other[0].id]: due } })).category, other[0].category);
  });

  it("破損・未対応版・利用不可では診断しない。空の保存領域は未着手", () => {
    try {
      globalThis.window = globalThis;
      for (const [raw, status] of [["{", "corrupt"], ['{"schemaVersion":99}', "unsupported-version"], [undefined, "unavailable"], [null, "empty"]]) {
        globalThis.localStorage = { getItem() {
          if (raw === undefined) throw new Error("storage blocked");
          return raw;
        } };
        const snapshot = getProgressSnapshot();
        assert.equal(snapshot.status, status);
        const result = buildStudyRoadmap("2", snapshot, today);
        if (raw === null) assert.equal(result.subjects[0].status, "unstarted");
        else assert.deepEqual(result, { status: "unavailable", subjects: [] });
      }
    } finally {
      delete globalThis.localStorage;
      delete globalThis.window;
    }
  });
});

describe("A-2 次の行動と復習URL", () => {
  const quiz = `/quiz?grade=2&category=${category}`;
  it("未着手・材料不足は科目別演習、重点復習は先頭誤答の講義、期限優先", () => {
    assert.equal(first().action.href, quiz);
    assert.equal(first(log(4, 1, 0)).action.href, quiz);
    const weak = log(5, 6, 4);
    assert.equal(first(weak).action.href, getLessonHref(getLessonForQuestion(questions[0])));
    const s = first(weak, { reviewState: { [questions[1].id]: due } });
    assert.equal(s.action.href, `/review?grade=2&category=${category}`);
    assert.deepEqual(reviewParams(new URL(s.action.href, "https://example.org").searchParams, "1", 20),
      { grade: "2", category, limit: null });
  });

  it("順調なら先頭の未完了講義へ、全完了なら演習へ", () => {
    const lessons = getLessons("2", category);
    const completed = {};
    const fields = { categories: { [getCategoryStorageId("2", category)]: { lessons: completed } } };
    for (const [i, lesson] of lessons.entries()) {
      const s = first(log(5, 1, 0), fields);
      assert.equal(s.completed, i);
      assert.equal(s.action.href, getLessonHref(lesson));
      completed[lesson.id] = { completedAt: today };
    }
    assert.equal(first(log(5, 1, 0), fields).action.href, quiz);
  });

  it("不正クエリは既定値へ戻し、5問・日次上限を維持する", () => {
    const parse = (query, grade = "1") => reviewParams(new URLSearchParams(query), grade, 40);
    assert.deepEqual(parse("grade=3&category=constructor&start=9"), { grade: "1", category: "all", limit: null });
    assert.deepEqual(parse("start=5", null), { grade: "all", category: "all", limit: 5 });
    assert.deepEqual(parse("start=daily"), { grade: "1", category: "all", limit: 40 });
    assert.deepEqual(parse(`grade=2&category=${category}&start=5`), { grade: "2", category, limit: 5 });
  });
});

describe("A-3 受験日の計画", () => {
  it("未設定・前日・当日・経過後・残り0講", () => {
    assert.deepEqual(examPlan(null, 7), { perDay: null, href: null });
    assert.deepEqual(examPlan(1, 7), { perDay: 7, href: null });
    assert.deepEqual(examPlan(0, 7), { perDay: null, href: "/cheatsheet" });
    assert.deepEqual(examPlan(-1, 7), { perDay: null, href: null });
    assert.equal(examPlan(3, 0).perDay, 0);
    assert.equal(examPlan(3, 7).perDay, 3);
  });

  it("JSTの0時で当日と復習期限が同時に切り替わる", () => {
    const fields = { examDate: today, reviewState: { [questions[0].id]: due } };
    for (const [instant, days, count] of [
      ["2026-12-17T14:59:59.999Z", 1, 0], ["2026-12-17T15:00:00Z", 0, 1],
      ["2026-12-18T15:00:00Z", -1, 1],
    ]) {
      const date = jstDateKey(new Date(instant));
      assert.equal(daysUntilExam(today, date), days);
      assert.equal(first({}, fields, "2", date).due, count);
    }
  });
});
