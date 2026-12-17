import { beforeEach, afterEach, describe, it, mock } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as P from "../../src/lib/progress.ts";
import * as S from "../../src/lib/exam-session.ts";

const NOW = "2026-03-09T15:30:00.000Z";
const TODAY = "2026-03-10";
const KEY = P.PROGRESS_STORAGE_KEY;
const SESSION = S.EXAM_SESSION_STORAGE_KEY;
const ok = { ok: true };
const fail = reason => ({ ok: false, reason });
const stat = (correct, wrong, lastSeen = NOW) => ({ correct, wrong, lastSeen });
const item = (box, dueDate, reason = "wrong") => ({ box, dueDate, reason });
const main = () => JSON.parse(data.get(KEY));
const seed = fields => data.set(KEY, JSON.stringify({ schemaVersion: 2, categories: {}, ...fields }));
const at = day => mock.timers.setTime(Date.parse(day + "T00:30:00+09:00"));
const record = (outcome, id = "q") => assert.deepEqual(P.recordReviewOutcome(id, outcome), ok);
const ids = options => P.getDueReviewQueue(options).map(q => q.id);

let data, writes;
function setupStorageAndClock() {
  beforeEach(() => {
    mock.timers.reset();
    mock.timers.enable({ apis: ["Date"], now: Date.parse(NOW) });
    data = new Map();
    writes = [];
    globalThis.window = globalThis;
    globalThis.localStorage = {
      getItem: key => data.get(key) ?? null,
      setItem(key, value) {
        writes.push(["set", key]);
        data.set(key, String(value));
      },
      removeItem(key) {
        writes.push(["remove", key]);
        data.delete(key);
      },
    };
  });
  afterEach(() => {
    mock.timers.reset();
    delete globalThis.window;
    delete globalThis.localStorage;
  });
}

describe("設定・永続化", () => {
  setupStorageAndClock();
  it("未設定の既定値と読み取り専用", () => {
    assert.equal(P.getTargetGrade(), null);
    assert.equal(P.getDailyReviewLimit(), 20);
    assert.deepEqual(P.getDueReviewSummary(), { total: 0, queue: [] });
    assert.deepEqual(P.getCalcStats(), {});
    assert.equal(P.hasCompletedAttempt("a"), false);
    assert.equal(S.loadExamSession(), null);
    assert.deepEqual(writes, []);
  });

  it("級の設定・切替・解除、日次上限の変更は学習日に含めない", () => {
    for (const grade of ["2", "1", null]) {
      assert.deepEqual(P.setTargetGrade(grade), ok);
      assert.equal(P.getTargetGrade(), grade);
    }
    assert.equal(Object.hasOwn(main(), "targetGrade"), false);
    for (const limit of [10, 40, 20]) {
      assert.deepEqual(P.setDailyReviewLimit(limit), ok);
      assert.equal(P.getDailyReviewLimit(), limit);
    }
    assert.deepEqual(P.getStudyDays(), []);
  });

  it("不正な引数では移行も保存もしない", () => {
    data.set(KEY, '{"categories":{}}');
    for (const result of [
      P.setTargetGrade("2級"), P.setDailyReviewLimit(30), P.recordReviewOutcome("q", "skip"),
      P.recordReviewOutcome("", "wrong"), P.recordCalcAttempt(" ", true),
      P.recordCalcAttempt("oee", 1), P.markAttemptCompleted(""),
    ]) assert.deepEqual(result, fail("invalid-argument"));
    assert.deepEqual(writes, []);
  });

  it("v1 の未知フィールドと新規フィールドを v2 書き出し・全置換復元で保持", () => {
    const future = { list: [true, null, "値"] };
    const raw = JSON.stringify({ categories: {}, future });
    data.set(KEY, raw);
    P.setTargetGrade("1");
    assert.equal(data.get(P.PROGRESS_V1_BACKUP_KEY), raw);
    P.setDailyReviewLimit(40);
    P.recordCalcAttempt("oee", true);
    P.markAttemptCompleted("a");
    record("wrong");
    P.setUserName("test");
    const before = main();
    assert.equal(before.schemaVersion, 2);
    assert.deepEqual(before.future, future);
    const { json } = P.exportProgressJson();
    P.resetAllProgress();
    assert.deepEqual(P.importProgressJson(json), { ok: true, migratedFromV1: false });
    assert.deepEqual(main(), before);
  });

  it("壊れた任意フィールドは読み込み・復元時に保護", () => {
    for (const fields of [
      { targetGrade: 2 }, { dailyReviewLimit: 5 }, { completedAttemptIds: [1] },
      { calcStats: { x: null } }, { reviewState: [] },
      ...[item(5, TODAY), item(1, "2026-02-29"), item(0, TODAY, "other"),
        { ...item(0, TODAY), lastPromotedDate: 1 },
        { ...item(4, TODAY), graduated: "true" }].map(q => ({ reviewState: { q } })),
    ]) {
      seed(fields);
      assert.equal(P.getProgressStatus(), "corrupt");
      assert.deepEqual(P.importProgressJson(data.get(KEY)), fail("invalid-shape"));
    }
    assert.deepEqual(writes, []);
  });

  for (const reason of ["corrupt", "unsupported-version", "unavailable", "quota", "write-failed"]) {
    it("新規更新 API は失敗時に主キーを保持 " + reason, () => {
      seed({ targetGrade: "2", schemaVersion: reason === "unsupported-version" ? 3 : 2 });
      if (reason === "corrupt") data.set(KEY, "{");
      if (reason === "unavailable") localStorage.getItem = () => { throw Error(); };
      if (reason === "quota" || reason === "write-failed") {
        localStorage.setItem = () => { throw reason === "quota" ? new DOMException("q", "QuotaExceededError") : Error(); };
      }
      const raw = data.get(KEY);
      for (const result of [
        P.setTargetGrade("1"), P.setDailyReviewLimit(10), P.recordCalcAttempt("c", true),
        P.markAttemptCompleted("a"), P.recordReviewOutcome("x", "wrong"),
      ]) assert.deepEqual(result, fail(reason));
      assert.equal(data.get(KEY), raw);
      assert.deepEqual(writes, []);
    });
  }

  it("実行時 import なし、ストレージ差し替えを反映", () => {
    for (const file of ["progress", "exam-session"]) {
      const code = readFileSync(new URL("../../src/lib/" + file + ".ts", import.meta.url), "utf8");
      assert.doesNotMatch(code, /^\s*import\s+(?!type\b)/m);
    }
    P.setTargetGrade("2");
    globalThis.localStorage = { getItem: () => null };
    assert.equal(P.getTargetGrade(), null);
  });
});

describe("固定間隔復習", () => {
  setupStorageAndClock();
  it("誤答から 1・3・7・14・30 日の期日を経て卒業", () => {
    record("wrong");
    assert.deepEqual(writes, [["set", KEY]]);
    assert.deepEqual(P.getAnswerStat("q"), stat(0, 1));
    assert.deepEqual(P.getStudyDays(), [TODAY]);
    const dates = ["2026-03-11", "2026-03-14", "2026-03-21", "2026-04-04", "2026-05-04"];
    for (const [box, day] of dates.entries()) {
      assert.deepEqual(ids(), []);
      const expected = item(box, day);
      if (box) expected.lastPromotedDate = dates[box - 1];
      assert.deepEqual(main().reviewState.q, expected);
      mock.timers.setTime(Date.parse(day + "T00:00:00+09:00") - 1);
      assert.deepEqual(ids(), []);
      mock.timers.tick(1);
      assert.deepEqual(P.getDueReviewQueue(), [{ id: "q", ...item(box, day), overdueDays: 0 }]);
      record("correct");
    }
    assert.equal(main().reviewState.q.graduated, true);
    assert.deepEqual(ids(), []);
    assert.equal(P.getAnswerStat("q").correct, 5);
    assert.deepEqual(P.getStudyDays(), [TODAY, ...dates]);
  });

  for (const [outcome, reason, day] of [
    ["wrong", "wrong", "2026-03-12"],
    ["flagged-correct", "flagged", "2026-03-12"],
    ["unanswered", "unanswered", "2026-03-11"],
  ]) {
    it("誤答4回でも卒業後は旧形式から復活せず、箱0から再開 " + outcome, () => {
      seed({ answerLog: { q: stat(1, 4) }, reviewState: { q: item(4, TODAY) } });
      record("correct");
      assert.deepEqual(P.getAnswerStat("q"), stat(2, 4));
      assert.deepEqual(P.getDueReviewSummary(), { total: 0, queue: [] });
      record("correct");
      assert.equal(main().reviewState.q.graduated, true);
      at("2026-03-11");
      assert.deepEqual(ids(), []);
      record(outcome);
      assert.deepEqual(main().reviewState.q, item(0, day, reason));
      if (day === "2026-03-12") assert.deepEqual(ids(), []);
      at(day);
      assert.deepEqual(ids(), ["q"]);
    });
  }

  it("誤答当日の再正解では昇格しない", () => {
    record("wrong");
    record("correct");
    assert.deepEqual(main().reviewState.q, item(0, "2026-03-11"));
    assert.deepEqual(P.getAnswerStat("q"), stat(1, 1));
  });

  it("前倒し後も期日前なら正解しても昇格・卒業せず、統計と学習日だけを更新", () => {
    for (const box of [2, 4]) {
      const q = item(box, box === 2 ? "2026-03-15" : "2026-04-07");
      seed({ reviewState: { q }, examDate: "2026-03-16" });
      assert.deepEqual(ids(), []);
      record("correct");
      assert.deepEqual(main().reviewState.q, q);
      assert.deepEqual(P.getAnswerStat("q"), stat(1, 0));
      assert.deepEqual(P.getStudyDays(), [TODAY]);
    }
  });

  it("試験日による前倒しで期日が到来したら昇格する", () => {
    seed({ reviewState: { q: item(2, "2026-03-15") }, examDate: "2026-03-15" });
    assert.deepEqual(ids(), ["q"]);
    record("correct");
    assert.deepEqual(main().reviewState.q, { ...item(3, "2026-03-24"), lastPromotedDate: TODAY });
  });

  it("初回正解は統計と学習日だけを更新", () => {
    record("correct");
    assert.deepEqual(P.getAnswerStat("q"), stat(1, 0));
    assert.deepEqual(P.getStudyDays(), [TODAY]);
    assert.equal(main().reviewState, undefined);
  });

  for (const retry of ["correct", "wrong", "unanswered", "flagged-correct"]) {
    it("同日最大 1 昇格、途中の結果は " + retry, () => {
      record("wrong");
      at("2026-03-11");
      record("correct");
      record(retry);
      const before = main().reviewState.q;
      assert.equal(before.box, ["wrong", "unanswered"].includes(retry) ? 0 : 1);
      record("correct");
      assert.deepEqual(main().reviewState.q, before);
      assert.equal(P.getAnswerStat("q").correct, 2 + Number(["correct", "flagged-correct"].includes(retry)));
    });
  }

  it("見直し正解は正答に加算し、箱を維持して翌日に再出題", () => {
    seed({ reviewState: { q: item(3, TODAY) }, examDate: "2026-03-12" });
    record("flagged-correct");
    record("flagged-correct", "new");
    assert.deepEqual(main().reviewState.q, item(3, "2026-03-11", "flagged"));
    assert.deepEqual(main().reviewState.new, item(0, "2026-03-11", "flagged"));
    assert.deepEqual(P.getAnswerStat("q"), stat(1, 0));
    assert.deepEqual(P.getStudyDays(), [TODAY]);
    assert.deepEqual(ids(), []);
    at("2026-03-11");
    assert.deepEqual(ids(), ["new", "q"]);
    record("correct");
    assert.equal(main().reviewState.q.box, 4);
  });

  it("未回答では誤答・学習日・最終回答時刻を変更しない", () => {
    const log = { q: stat(1, 3, "2026-03-01T00:00:00Z") };
    seed({ answerLog: log, reviewState: { q: item(2, TODAY) } });
    record("unanswered");
    record("unanswered", "new");
    assert.deepEqual(P.getAnswerLog(), log);
    assert.deepEqual(P.getStudyDays(), []);
    assert.deepEqual(main().reviewState.q, item(0, TODAY, "unanswered"));
    assert.deepEqual(ids(), ["q", "new"]);
  });

  it("試験まで奇数日なら切り捨て、最短 1 日。保存期日を維持", () => {
    const q = { ...item(2, "2026-03-15"), lastPromotedDate: "2026-03-08" };
    for (const [examDate, overdue] of [
      ["2026-03-16", null], ["2026-03-15", 0], ["2026-03-11", 1],
      [TODAY, null], ["2026-03-09", null], ["invalid", null], [undefined, null],
    ]) {
      seed({ reviewState: { q }, examDate });
      assert.deepEqual(P.getDueReviewQueue(), overdue === null ? [] :
        [{ id: "q", ...item(2, q.dueDate), overdueDays: overdue }]);
      assert.deepEqual(main().reviewState.q, q);
    }
    assert.deepEqual(writes, []);
  });

  it("v1 の誤答条件を毎日無書き込みで導出し、登録済みの期日を優先", () => {
    const answerLog = { a: stat(2, 1), b: stat(3, 1), c: stat(0, 0), d: stat(0, 3) };
    const raw = JSON.stringify({ categories: {}, answerLog });
    data.set(KEY, raw);
    assert.deepEqual(ids(), P.getWrongQuestionIds());
    at("2026-03-11");
    assert.deepEqual(P.getDueReviewQueue(), ["d", "a"].map(id =>
      ({ id, ...item(0, "2026-03-11"), overdueDays: 0 })));
    assert.equal(data.get(KEY), raw);
    seed({ answerLog, reviewState: { d: item(0, "2026-03-12") } });
    assert.deepEqual(ids(), ["a"]);
    assert.deepEqual(writes, []);
  });

  it("超過日数 → 箱 → 理由、級で絞った後の総件数と上限", () => {
    seed({ reviewState: {
      flagged: item(0, TODAY, "flagged"), unanswered: item(0, TODAY, "unanswered"),
      box1: item(1, TODAY), old: item(3, "2026-03-08"), wrong: item(0, TODAY),
      later: item(0, "2026-03-11"),
    } });
    assert.deepEqual(ids(), ["old", "wrong", "unanswered", "flagged", "box1"]);
    const options = { grade: "1", questionGradeMap: { old: "2", wrong: "1", box1: "1", later: "1" }, limit: 1 };
    assert.deepEqual(ids(options), ["wrong"]);
    assert.deepEqual(P.getDueReviewSummary(options), { total: 2, queue: P.getDueReviewQueue(options) });
    assert.deepEqual(P.getDueReviewSummary({ limit: 0 }), { total: 5, queue: [] });
    assert.deepEqual(writes, []);
  });
});

describe("計算・採点", () => {
  setupStorageAndClock();
  it("単元ごとの正誤、UTC 最終時刻と JST 学習日を分離", () => {
    assert.deepEqual(P.recordCalcAttempt("oee", true), ok);
    P.recordCalcAttempt("mtbf", false);
    at("2026-03-11");
    P.recordCalcAttempt("oee", false);
    P.recordCalcAttempt("oee", true);
    assert.deepEqual(P.getCalcStats(), {
      oee: stat(2, 1, "2026-03-10T15:30:00.000Z"), mtbf: stat(0, 1),
    });
    assert.deepEqual(P.getStudyDays(), [TODAY, "2026-03-11"]);
    assert.deepEqual(P.getAnswerLog(), {});
    assert.deepEqual(ids(), []);
  });

  it("組み込みプロパティ名も独立した ID として集計", () => {
    for (const id of ["__proto__", "constructor"]) {
      P.recordCalcAttempt(id, true);
      record("wrong", id);
      assert.deepEqual(P.getCalcStats()[id], stat(1, 0));
      assert.deepEqual(P.getAnswerStat(id), stat(0, 1));
    }
    at("2026-03-11");
    assert.deepEqual(ids(), ["__proto__", "constructor"]);
  });

  it("完了 ID は重複書き込みなしで末尾 100 件を保持", () => {
    for (let i = 0; i < 101; i++) assert.deepEqual(P.markAttemptCompleted(String(i)), ok);
    assert.deepEqual(P.markAttemptCompleted("1"), ok);
    assert.equal(writes.length, 101);
    assert.deepEqual(main().completedAttemptIds, Array.from({ length: 100 }, (_, i) => String(i + 1)));
    assert.equal(P.hasCompletedAttempt("0"), false);
    assert.equal(P.hasCompletedAttempt("100"), true);
    assert.deepEqual(P.getStudyDays(), []);
  });

  it("旧結果と中断・未回答付きの結果を同時に保持", () => {
    const old = { examId: "e", grade: "2", date: NOW, correct: 1, total: 2, percent: 50,
      durationSec: 100, passed: false, subjects: [], wrongIds: ["q"] };
    const updated = { ...old, interruptedCount: 2, interruptedMinutes: 3, unansweredCount: 1 };
    P.saveExamResult(old);
    P.saveExamResult(updated);
    assert.deepEqual(P.getExamResults(), [old, updated]);
  });
});

const session = {
  version: 1, attemptId: "a", mode: "exam", title: "模試", grade: "2", examId: "g2-official-1",
  instantFeedback: false, questionIds: ["q1", "q2"], optionOrders: [[2, 0, 1, 3], [3, 0, 1, 2]],
  answers: [0, null], flags: [true, false], currentIndex: 1, timeLimitSec: 1800,
  elapsedSec: 63, interruptedCount: 1, interruptedSec: 20,
  startedAt: "2026-03-09T15:28:37.000Z", updatedAt: NOW,
};

describe("ExamSession", () => {
  setupStorageAndClock();
  it("同一時刻でも一意な文字列 ID を生成", () => {
    const attempts = Array.from({ length: 100 }, () => S.createAttemptId());
    assert.ok(attempts.every(id => typeof id === "string" && id.length));
    assert.equal(new Set(attempts).size, attempts.length);
    assert.deepEqual(writes, []);
  });

  it("全モードを独立キーに保存し、最新データのみ復元・削除", () => {
    assert.equal(SESSION, "jishu-hozen-exam-session");
    seed({ targetGrade: "2" });
    const raw = data.get(KEY);
    for (const mode of ["exam", "past-exam", "quiz", "review"]) {
      const s = { ...session, mode };
      if (mode === "quiz" || mode === "review") {
        delete s.examId;
        s.timeLimitSec = null;
        s.instantFeedback = true;
      }
      assert.deepEqual(S.saveExamSession(s), ok);
      const loaded = S.loadExamSession();
      assert.deepEqual(loaded, s);
      loaded.answers[0] = 2;
      assert.deepEqual(S.loadExamSession(), s);
    }
    assert.equal(writes.length, 4);
    assert.deepEqual(S.clearExamSession(), ok);
    assert.equal(S.loadExamSession(), null);
    assert.equal(data.get(KEY), raw);
    assert.equal(data.has(SESSION), false);
  });

  it("破損 JSON・バージョン不一致・不整合を無書き込みで無視し、不正な保存を拒否", () => {
    for (const raw of ["", "{", "null", "[]", "{}"]) {
      data.set(SESSION, raw);
      assert.equal(S.loadExamSession(), null);
    }
    for (const changes of [
      { version: 2 }, { attemptId: "" }, { mode: "other" }, { grade: "3" }, { title: null },
      { examId: 1 }, { instantFeedback: 1 }, { questionIds: [] }, { questionIds: ["q", null] },
      { optionOrders: [[0], [1, 1]] }, { optionOrders: [[0, 2], [0]] }, { optionOrders: [null, []] },
      { answers: [4, null] }, { answers: [null] }, { flags: [false, 0] }, { flags: [] },
      { currentIndex: 2 }, { elapsedSec: -1 }, { timeLimitSec: "60" }, { interruptedCount: 0.5 },
      { interruptedSec: null }, { startedAt: "bad" }, { updatedAt: null },
    ]) {
      const bad = { ...session, ...changes };
      data.set(SESSION, JSON.stringify(bad));
      assert.equal(S.loadExamSession(), null, JSON.stringify(changes));
      data.set(SESSION, JSON.stringify(session));
      assert.deepEqual(S.saveExamSession(bad), fail("invalid-argument"));
      assert.deepEqual(S.loadExamSession(), session);
    }
    assert.deepEqual(writes, []);
  });

  it("不在・読み取り拒否は unavailable", () => {
    for (const storage of [undefined, { getItem() { throw Error(); } }]) {
      globalThis.localStorage = storage;
      assert.equal(S.loadExamSession(), null);
      assert.deepEqual(S.saveExamSession(session), fail("unavailable"));
      assert.deepEqual(S.clearExamSession(), fail("unavailable"));
    }
  });

  it("容量超過・保存失敗・削除失敗でも旧データを保護", () => {
    S.saveExamSession(session);
    for (const [error, reason] of [
      [new DOMException("q", "QuotaExceededError"), "quota"], [{ code: 1014 }, "quota"],
      [new Error(), "write-failed"],
    ]) {
      localStorage.setItem = () => { throw error; };
      assert.deepEqual(S.saveExamSession({ ...session, elapsedSec: 90 }), fail(reason));
    }
    localStorage.removeItem = () => { throw Error(); };
    assert.deepEqual(S.clearExamSession(), fail("write-failed"));
    assert.deepEqual(S.loadExamSession(), session);
  });
});
