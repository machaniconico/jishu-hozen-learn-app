// Phase 1A 受け入れテスト（A〜J群）。SPEC §5.1〜§5.11 の ID と 1 対 1 で対応する。
// 実行: TZ=UTC|Asia/Tokyo|America/Los_Angeles node --test tests/acceptance/phase1a.progress.test.mjs
import { describe, it, beforeEach, afterEach, mock } from "node:test";
import assert from "node:assert/strict";
// 名前付き import にすると未実装の export で全件がリンクエラーになるため namespace import にする。
import * as P from "../../src/lib/progress.ts";

// ---------------------------------------------------------------------------
// 定数（永続フォーマットはテスト側でもリテラルで固定する）
// ---------------------------------------------------------------------------

const KEY = "jishu-hozen-progress";
const V1_BACKUP = "jishu-hozen-progress.backup-v1";
const PRE_IMPORT = "jishu-hozen-progress.backup-pre-import";
const FORMAT = "jishu-hozen-progress-export";
const MAX_CHARS = 2_000_000;

const NOW_ISO = "2026-03-09T15:30:00.000Z"; // JST 2026-03-10 00:30
const T = "2026-03-10";

const EXAM_RESULT = {
  examId: "g2-official-1",
  grade: "2",
  date: "2026-03-08T02:00:00.000Z",
  correct: 35,
  total: 50,
  percent: 70,
  durationSec: 1800,
  passed: true,
  subjects: [{ category: "seisan-kihon", correct: 7, total: 10, percent: 70, passed: true }],
  wrongIds: ["g2-seisan-001"],
};

const V1_FIXTURE = {
  categories: {
    "g2-seisan-kihon": {
      lessons: { l1: { completedAt: "2026-03-07T01:00:00.000Z", quizScore: 80 } },
    },
  },
  pastExamScores: {
    "g2-mock-1": { score: 12, total: 20, date: "2026-03-07T02:00:00.000Z" },
    "g2-official-1": { score: 35, total: 50, date: "2026-03-08T02:00:00.000Z" },
  },
  flashcardStats: { d1: { knew: 5, didnt: 2, date: "2026-03-08T03:00:00.000Z" } },
  examResults: [EXAM_RESULT],
  lastLesson: {
    grade: "2",
    category: "seisan-kihon",
    lessonId: "l1",
    title: "生産の基本 1",
    visitedAt: "2026-03-08T04:00:00.000Z",
  },
  userName: "テスト太郎",
  examDate: "2026-06-14",
  answerLog: { "g2-seisan-001": { correct: 1, wrong: 2, lastSeen: "2026-03-08T05:00:00.000Z" } },
  studyDays: ["2026-03-07", "2026-03-08"],
  bookmarks: ["l1"],
  lessonNotes: { l1: "メモ🔧" },
  futureField: { keep: true },
};

const RAW_V1 = JSON.stringify(V1_FIXTURE);
const v1 = () => structuredClone(V1_FIXTURE);
const v2 = (over = {}) => ({ schemaVersion: 2, ...v1(), ...over });
const rawV2 = (over = {}) => JSON.stringify(v2(over));
const minimalV2 = (over = {}) => ({ schemaVersion: 2, categories: {}, ...over });
const envelope = (progress) => JSON.stringify({ format: FORMAT, exportedAt: NOW_ISO, progress });

const makeResult = (i, over = {}) => ({
  ...structuredClone(EXAM_RESULT),
  examId: `exam-${i}`,
  ...over,
});

const addStudyDay = (d) => {
  d.studyDays = [...(d.studyDays ?? []), T];
};

// 12 件。apply は V1_FIXTURE に対して期待される差分。
const MUTATORS = [
  {
    name: "markLessonComplete",
    run: () => P.markLessonComplete("c1", "l9", 80),
    apply: (d) => {
      d.categories.c1 = { lessons: { l9: { completedAt: NOW_ISO, quizScore: 80 } } };
      addStudyDay(d);
    },
  },
  {
    name: "unmarkLessonComplete",
    run: () => P.unmarkLessonComplete("g2-seisan-kihon", "l1"),
    apply: (d) => {
      delete d.categories["g2-seisan-kihon"].lessons.l1;
    },
  },
  {
    name: "savePastExamScore",
    run: () => P.savePastExamScore("g2-official-2", 30, 50),
    apply: (d) => {
      d.pastExamScores["g2-official-2"] = { score: 30, total: 50, date: NOW_ISO };
      addStudyDay(d);
    },
  },
  {
    name: "saveFlashcardStats",
    run: () => P.saveFlashcardStats("d1", 3, 2),
    apply: (d) => {
      d.flashcardStats.d1 = { knew: 3, didnt: 2, date: NOW_ISO };
      addStudyDay(d);
    },
  },
  {
    name: "saveExamResult",
    run: () => P.saveExamResult(makeResult("new")),
    apply: (d) => {
      d.examResults.push(makeResult("new"));
      addStudyDay(d);
    },
  },
  {
    name: "logAnswer",
    run: () => P.logAnswer("q1", true),
    apply: (d) => {
      d.answerLog.q1 = { correct: 1, wrong: 0, lastSeen: NOW_ISO };
      addStudyDay(d);
    },
  },
  {
    name: "logAnswers",
    run: () => P.logAnswers([{ id: "q1", correct: false }]),
    apply: (d) => {
      d.answerLog.q1 = { correct: 0, wrong: 1, lastSeen: NOW_ISO };
      addStudyDay(d);
    },
  },
  {
    name: "setExamDate",
    run: () => P.setExamDate("2026-06-14"),
    apply: () => {},
  },
  {
    name: "recordStudyToday",
    run: () => P.recordStudyToday(),
    apply: addStudyDay,
  },
  {
    name: "saveLessonNote",
    run: () => P.saveLessonNote("l1", "n"),
    apply: (d) => {
      d.lessonNotes.l1 = "n";
    },
  },
  {
    name: "recordLastLesson",
    run: () =>
      P.recordLastLesson({ grade: "2", category: "seisan-kihon", lessonId: "l2", title: "次" }),
    apply: (d) => {
      d.lastLesson = {
        grade: "2",
        category: "seisan-kihon",
        lessonId: "l2",
        title: "次",
        visitedAt: NOW_ISO,
      };
    },
  },
  {
    name: "setUserName",
    run: () => P.setUserName("n"),
    apply: (d) => {
      d.userName = "n";
    },
  },
];

const expectedAfter = (mutator) => {
  const d = v2();
  mutator.apply(d);
  return d;
};

// B-11 / G-12 共通の形状違反パラメータ
const SHAPE_VIOLATIONS = [
  ["categories が配列", { categories: [] }],
  ["categories.x.lessons 欠落", { categories: { x: {} } }],
  ['studyDays:["2026/03/10"]', { studyDays: ["2026/03/10"] }],
  ["studyDays:[20260310]", { studyDays: [20260310] }],
  ['answerLog.x.correct:"1"', { answerLog: { x: { correct: "1", wrong: 0, lastSeen: NOW_ISO } } }],
  ["bookmarks:[1]", { bookmarks: [1] }],
  ["userName:null", { userName: null }],
  ["examResults:{}", { examResults: {} }],
  ["lessonNotes.x:1", { lessonNotes: { x: 1 } }],
];

// ---------------------------------------------------------------------------
// フェイクストレージとハーネス
// ---------------------------------------------------------------------------

function createFakeStorage() {
  const map = new Map();
  const calls = [];
  const faults = new Map(); // `${op}\0${key}` / `${op}\0*` -> Error

  const record = (op, key, value) => {
    calls.push({ op, key, value });
    const fault = faults.get(`${op}\0${key}`) ?? faults.get(`${op}\0*`);
    if (fault) throw fault;
  };

  return {
    getItem(key) {
      record("getItem", key);
      return map.has(key) ? map.get(key) : null;
    },
    setItem(key, value) {
      record("setItem", key, String(value));
      map.set(key, String(value));
    },
    removeItem(key) {
      record("removeItem", key);
      map.delete(key);
    },
    // ここから下はテスト専用（呼び出しログに残さない）
    seed(key, value) {
      map.set(key, value);
    },
    peek(key) {
      return map.has(key) ? map.get(key) : null;
    },
    failOn(op, key, error) {
      faults.set(`${op}\0${key}`, error);
    },
    clearFaults() {
      faults.clear();
    },
    clearCalls() {
      calls.length = 0;
    },
    writes() {
      return calls.filter((c) => c.op === "setItem" || c.op === "removeItem");
    },
    setCalls(key) {
      return calls.filter((c) => c.op === "setItem" && (key === undefined || c.key === key));
    },
    callsFor(key) {
      return calls.filter((c) => c.key === key && c.op !== "getItem");
    },
  };
}

let storage;

function defineGlobal(name, value) {
  Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
}

/** 新しいストレージを差し込む。mainRaw を渡すと主キーに入れる。 */
function fresh(mainRaw) {
  storage = createFakeStorage();
  if (mainRaw !== undefined) storage.seed(KEY, mainRaw);
  defineGlobal("window", globalThis);
  defineGlobal("localStorage", storage);
  return storage;
}

function setNow(iso) {
  mock.timers.reset();
  mock.timers.enable({ apis: ["Date"], now: Date.parse(iso) });
}

const main = () => JSON.parse(storage.peek(KEY));
const quotaError = () => new DOMException("q", "QuotaExceededError");

const UNAVAILABLE = [
  ["localStorage 未定義", () => delete globalThis.localStorage],
  ["window 未定義", () => delete globalThis.window],
  ["getItem が例外", () => storage.failOn("getItem", "*", new Error("denied"))],
];

// 保護状態のデータは「読めてしまえば既定値と異なる」内容にする
const PROTECTED_DATA = () => ({
  ...v1(),
  studyDays: ["2026-03-08", "2026-03-09", "2026-03-10"],
});
const RAW_UNSUPPORTED = JSON.stringify({ ...PROTECTED_DATA(), schemaVersion: 3 });
const RAW_CORRUPT = "{not json";
const RAW_CORRUPT_SHAPE = JSON.stringify({
  schemaVersion: 2,
  ...PROTECTED_DATA(),
  bookmarks: ["l1", 1],
});

const PROTECTED_STATES = [
  { label: "corrupt", raw: RAW_CORRUPT, reason: "corrupt" },
  { label: "unsupported-version", raw: RAW_UNSUPPORTED, reason: "unsupported-version" },
];

const DEFAULT_READ_STATES = [
  ...PROTECTED_STATES,
  { label: "corrupt(形状違反)", raw: RAW_CORRUPT_SHAPE, reason: "corrupt" },
];

function readAll() {
  return {
    isLessonComplete: P.isLessonComplete("g2-seisan-kihon", "l1"),
    isBookmarked: P.isBookmarked("l1"),
    getLessonProgress: P.getLessonProgress("g2-seisan-kihon", "l1"),
    getPastExamScore: P.getPastExamScore("g2-mock-1"),
    getBestExamPercent: P.getBestExamPercent(),
    getLatestExamResult: P.getLatestExamResult(),
    getAnswerStat: P.getAnswerStat("g2-seisan-001"),
    getExamDate: P.getExamDate(),
    getDaysUntilExam: P.getDaysUntilExam(),
    getLastLesson: P.getLastLesson(),
    getExamResults: P.getExamResults(),
    getWrongQuestionIds: P.getWrongQuestionIds(),
    getCategoryAccuracy: P.getCategoryAccuracy({ "g2-seisan-001": "seisan-kihon" }),
    getStudyDays: P.getStudyDays(),
    getBookmarks: P.getBookmarks(),
    getAnswerLog: P.getAnswerLog(),
    getStreak: P.getStreak(),
    getTotalStudyDays: P.getTotalStudyDays(),
    getLessonNote: P.getLessonNote("l1"),
    getUserName: P.getUserName(),
    getCategoryCompletionCount: P.getCategoryCompletionCount("g2-seisan-kihon", 4),
    isCategoryComplete: P.isCategoryComplete("g2-seisan-kihon", 1),
    getOverallProgress: P.getOverallProgress([{ id: "g2-seisan-kihon", lessonCount: 4 }]),
  };
}

const DEFAULT_READS = {
  isLessonComplete: false,
  isBookmarked: false,
  getLessonProgress: null,
  getPastExamScore: null,
  getBestExamPercent: null,
  getLatestExamResult: null,
  getAnswerStat: null,
  getExamDate: null,
  getDaysUntilExam: null,
  getLastLesson: null,
  getExamResults: [],
  getWrongQuestionIds: [],
  getCategoryAccuracy: [],
  getStudyDays: [],
  getBookmarks: [],
  getAnswerLog: {},
  getStreak: 0,
  getTotalStudyDays: 0,
  getLessonNote: "",
  getUserName: "",
  getCategoryCompletionCount: { completed: 0, total: 4, percent: 0 },
  isCategoryComplete: false,
  getOverallProgress: {
    completedLessons: 0,
    totalLessons: 4,
    completedCategories: 0,
    totalCategories: 1,
    percent: 0,
  },
};

beforeEach(() => {
  fresh();
  mock.timers.enable({ apis: ["Date"], now: Date.parse(NOW_ISO) });
});

afterEach(() => {
  mock.timers.reset();
  delete globalThis.localStorage;
  delete globalThis.window;
});

// ---------------------------------------------------------------------------
// A
// ---------------------------------------------------------------------------

describe("A: 公開定数", () => {
  it("A-01 3 つのストレージキーが §2 のリテラルと一致する", () => {
    assert.equal(P.PROGRESS_STORAGE_KEY, KEY);
    assert.equal(P.PROGRESS_V1_BACKUP_KEY, V1_BACKUP);
    assert.equal(P.PROGRESS_PRE_IMPORT_BACKUP_KEY, PRE_IMPORT);
  });

  it("A-02 スキーマバージョンと書き出しフォーマット名", () => {
    assert.equal(P.PROGRESS_SCHEMA_VERSION, 2);
    assert.equal(P.PROGRESS_EXPORT_FORMAT, FORMAT);
  });

  it("A-03 上限値", () => {
    assert.equal(P.PROGRESS_IMPORT_MAX_CHARS, 2000000);
    assert.equal(P.MAX_EXAM_RESULTS, 50);
    assert.equal(P.MAX_STUDY_DAYS, 400);
  });

  it("A-04 §4.1 の新規 5 関数が export されている", () => {
    for (const name of [
      "getProgressStatus",
      "getRawProgress",
      "exportProgressJson",
      "importProgressJson",
      "jstDateKey",
    ]) {
      assert.equal(typeof P[name], "function", name);
    }
  });
});

// ---------------------------------------------------------------------------
// B
// ---------------------------------------------------------------------------

const RAW_UNSUPPORTED_VERSIONS = [3, 1, "2", null, 2.5].map((schemaVersion) =>
  JSON.stringify({ schemaVersion, categories: {} })
);
const RAW_NOT_PLAIN_OBJECT = ["", "null", "[]", "123", '"s"'];
const RAW_NO_CATEGORIES = ["{}", '{"schemaVersion":2}'];
const RAW_SHAPE_VIOLATIONS = SHAPE_VIOLATIONS.flatMap(([label, over]) => [
  [`v2 ${label}`, JSON.stringify(minimalV2(over))],
  [`v1 ${label}`, JSON.stringify({ categories: {}, ...over })],
]);
const RAW_UNKNOWN_KEY = JSON.stringify(minimalV2({ futureField: { keep: true } }));

describe("B: 状態判定 getProgressStatus", () => {
  it("B-01 localStorage 未定義なら unavailable", () => {
    delete globalThis.localStorage;
    assert.equal(P.getProgressStatus(), "unavailable");
  });

  it("B-02 window 未定義なら unavailable", () => {
    delete globalThis.window;
    assert.equal(P.getProgressStatus(), "unavailable");
  });

  it("B-03 getItem が例外を投げても throw せず unavailable", () => {
    storage.failOn("getItem", "*", new Error("denied"));
    assert.equal(P.getProgressStatus(), "unavailable");
  });

  it("B-04 主キー不在なら empty", () => {
    assert.equal(P.getProgressStatus(), "empty");
  });

  it('B-05 "{not json" は corrupt', () => {
    fresh("{not json");
    assert.equal(P.getProgressStatus(), "corrupt");
  });

  it("B-06 プレーンオブジェクトでない JSON はすべて corrupt", () => {
    for (const raw of RAW_NOT_PLAIN_OBJECT) {
      fresh(raw);
      assert.equal(P.getProgressStatus(), "corrupt", JSON.stringify(raw));
    }
  });

  it("B-07 RAW_V1 は needs-migration", () => {
    fresh(RAW_V1);
    assert.equal(P.getProgressStatus(), "needs-migration");
  });

  it("B-08 最小の v2 は ok", () => {
    fresh('{"schemaVersion":2,"categories":{}}');
    assert.equal(P.getProgressStatus(), "ok");
  });

  it('B-09 schemaVersion が 3 / 1 / "2" / null / 2.5 はすべて unsupported-version', () => {
    for (const raw of RAW_UNSUPPORTED_VERSIONS) {
      fresh(raw);
      assert.equal(P.getProgressStatus(), "unsupported-version", raw);
    }
  });

  it("B-10 v1・v2 とも categories 欠落は corrupt", () => {
    for (const raw of RAW_NO_CATEGORIES) {
      fresh(raw);
      assert.equal(P.getProgressStatus(), "corrupt", raw);
    }
  });

  it("B-11 形状違反はすべて corrupt", () => {
    for (const [label, raw] of RAW_SHAPE_VIOLATIONS) {
      fresh(raw);
      assert.equal(P.getProgressStatus(), "corrupt", label);
    }
  });

  it("B-12 未知のトップレベルキーがあっても ok", () => {
    fresh(RAW_UNKNOWN_KEY);
    assert.equal(P.getProgressStatus(), "ok");
  });

  it("B-13 全ケースで書き込み 0 回", () => {
    const cases = [
      [undefined, "empty"],
      ["{not json", "corrupt"],
      ...RAW_NOT_PLAIN_OBJECT.map((raw) => [raw, "corrupt"]),
      [RAW_V1, "needs-migration"],
      ['{"schemaVersion":2,"categories":{}}', "ok"],
      ...RAW_UNSUPPORTED_VERSIONS.map((raw) => [raw, "unsupported-version"]),
      ...RAW_NO_CATEGORIES.map((raw) => [raw, "corrupt"]),
      ...RAW_SHAPE_VIOLATIONS.map(([, raw]) => [raw, "corrupt"]),
      [RAW_UNKNOWN_KEY, "ok"],
    ];
    for (const [raw, status] of cases) {
      fresh(raw);
      assert.equal(P.getProgressStatus(), status, String(raw));
      assert.equal(storage.writes().length, 0, String(raw));
    }
    for (const [label, apply] of UNAVAILABLE) {
      fresh(RAW_V1);
      apply();
      assert.equal(P.getProgressStatus(), "unavailable", label);
      assert.equal(storage.writes().length, 0, label);
    }
  });

  it("B-14 getRawProgress は主キーの文字列をそのまま返す", () => {
    for (const raw of ['  { "x" : 1 }\n', "{not json", "", RAW_V1]) {
      fresh(raw);
      assert.equal(P.getRawProgress(), raw, JSON.stringify(raw));
    }
    fresh();
    assert.equal(P.getRawProgress(), null, "不在");
    for (const [label, apply] of UNAVAILABLE) {
      fresh(RAW_V1);
      apply();
      assert.equal(P.getRawProgress(), null, label);
    }
  });
});

// ---------------------------------------------------------------------------
// C
// ---------------------------------------------------------------------------

describe("C: v1→v2 移行と v1 退避", () => {
  it("C-01 v1 状態の読み取りは書き込み 0 回", () => {
    fresh(RAW_V1);
    readAll();
    P.getProgressStatus();
    P.getRawProgress();
    P.exportProgressJson();
    assert.equal(storage.writes().length, 0);
    assert.equal(storage.peek(KEY), RAW_V1);
  });

  it("C-02 v1 状態の読み取りは v1 の内容を返す", () => {
    fresh(RAW_V1);
    assert.equal(P.getUserName(), "テスト太郎");
    assert.deepEqual(P.getStudyDays(), ["2026-03-07", "2026-03-08"]);
    assert.deepEqual(P.getExamResults(), [EXAM_RESULT]);
    assert.equal(P.isLessonComplete("g2-seisan-kihon", "l1"), true);
    assert.equal(P.getLessonNote("l1"), "メモ🔧");
  });

  it("C-03 最初のミューテータ成功後、v1 バックアップは元の生文字列と厳密一致", () => {
    // 整形済み JSON も使い、再シリアライズではなく生文字列の退避であることを確かめる
    for (const raw of [RAW_V1, JSON.stringify(V1_FIXTURE, null, 2)]) {
      fresh(raw);
      assert.deepEqual(P.setUserName("n"), { ok: true });
      assert.equal(storage.peek(V1_BACKUP), raw);
    }
  });

  it("C-04 主キーは schemaVersion 2 を持ち、v1 の全フィールドが残る", () => {
    fresh(RAW_V1);
    assert.deepEqual(P.setUserName("n"), { ok: true });
    assert.deepEqual(main(), { ...v1(), schemaVersion: 2, userName: "n" });
  });

  it("C-05 setItem の順序はバックアップ → 主キー", () => {
    fresh(RAW_V1);
    P.setUserName("n");
    assert.deepEqual(
      storage.setCalls().map((c) => c.key),
      [V1_BACKUP, KEY]
    );
  });

  it("C-06 移行後は ok、2 回目のミューテータはバックアップに setItem しない", () => {
    fresh(RAW_V1);
    P.setUserName("n");
    assert.equal(P.getProgressStatus(), "ok");
    storage.clearCalls();
    assert.deepEqual(P.setUserName("m"), { ok: true });
    assert.equal(storage.setCalls(V1_BACKUP).length, 0);
    assert.equal(main().userName, "m");
  });

  it("C-07 既存の v1 バックアップは上書きしない", () => {
    fresh(RAW_V1);
    storage.seed(V1_BACKUP, "older-backup");
    assert.deepEqual(P.setUserName("n"), { ok: true });
    assert.equal(storage.peek(V1_BACKUP), "older-backup");
    assert.equal(storage.callsFor(V1_BACKUP).length, 0);
    assert.equal(main().schemaVersion, 2);
  });

  it("C-08 バックアップ書き込みが容量超過なら quota、主キーは不変", () => {
    fresh(RAW_V1);
    storage.failOn("setItem", V1_BACKUP, quotaError());
    assert.deepEqual(P.setUserName("n"), { ok: false, reason: "quota" });
    assert.equal(storage.peek(KEY), RAW_V1);
    assert.equal(storage.setCalls(KEY).length, 0);
  });

  it("C-09 主キー失敗なら v1 のまま、再実行で移行が完了する", () => {
    fresh(RAW_V1);
    storage.failOn("setItem", KEY, quotaError());
    assert.deepEqual(P.setUserName("n"), { ok: false, reason: "quota" });
    assert.equal(storage.peek(KEY), RAW_V1);
    assert.equal(storage.peek(V1_BACKUP), RAW_V1);

    storage.clearFaults();
    assert.deepEqual(P.setUserName("n"), { ok: true });
    assert.deepEqual(main(), { ...v1(), schemaVersion: 2, userName: "n" });
    assert.equal(storage.peek(V1_BACKUP), RAW_V1);
  });

  it("C-10 未知フィールドと旧 pastExamScores キーが移行後も残る", () => {
    fresh(RAW_V1);
    P.setUserName("n");
    assert.equal(main().schemaVersion, 2);
    assert.deepEqual(main().futureField, { keep: true });
    assert.deepEqual(main().pastExamScores["g2-mock-1"], V1_FIXTURE.pastExamScores["g2-mock-1"]);
  });

  it("C-11 studyDays の既存 2 件は不変で今日が追加される", () => {
    fresh(RAW_V1);
    P.recordStudyToday();
    assert.deepEqual(main().studyDays, ["2026-03-07", "2026-03-08", "2026-03-10"]);
  });

  it("C-12 empty からの初回書き込みは schemaVersion 2 を含み、v1 バックアップを作らない", () => {
    // unmarkLessonComplete は empty では何も変えないので対象外
    for (const m of MUTATORS.filter((x) => x.name !== "unmarkLessonComplete")) {
      fresh();
      assert.deepEqual(m.run(), { ok: true }, m.name);
      assert.equal(main().schemaVersion, 2, m.name);
      assert.equal(storage.peek(V1_BACKUP), null, m.name);
      assert.equal(storage.callsFor(V1_BACKUP).length, 0, m.name);
    }
  });

  it("C-13 v1 状態の logAnswers([]) は ok で書き込み 0 回", () => {
    fresh(RAW_V1);
    assert.deepEqual(P.logAnswers([]), { ok: true });
    assert.equal(storage.writes().length, 0);
    assert.equal(P.getProgressStatus(), "needs-migration");
  });

  it("C-14 どのミューテータで移行しても退避と保持が成り立つ", () => {
    for (const m of MUTATORS) {
      fresh(RAW_V1);
      assert.deepEqual(m.run(), { ok: true }, m.name);
      assert.equal(storage.peek(V1_BACKUP), RAW_V1, m.name);
      assert.deepEqual(main(), expectedAfter(m), m.name);
    }
  });
});

// ---------------------------------------------------------------------------
// D
// ---------------------------------------------------------------------------

/** v2 の主キーを持つ状態で全ミューテータに例外を注入し、reason とバイト不変を確認する */
function assertMutatorsFail(makeError, reason) {
  for (const m of MUTATORS) {
    const raw = rawV2();
    fresh(raw);
    storage.failOn("setItem", "*", makeError());
    assert.deepEqual(m.run(), { ok: false, reason }, m.name);
    assert.equal(storage.peek(KEY), raw, m.name);
  }
}

describe("D: SaveResult と失敗経路", () => {
  it("D-01 MUTATORS の全件が成功時に {ok:true}", () => {
    for (const m of MUTATORS) {
      fresh(rawV2());
      assert.deepEqual(m.run(), { ok: true }, m.name);
    }
  });

  it("D-02 unavailable では MUTATORS 全件が unavailable を返し throw しない", () => {
    for (const [label, apply] of UNAVAILABLE) {
      for (const m of MUTATORS) {
        fresh(rawV2());
        apply();
        assert.deepEqual(m.run(), { ok: false, reason: "unavailable" }, `${label} ${m.name}`);
        assert.equal(storage.writes().length, 0, `${label} ${m.name}`);
      }
    }
  });

  it("D-03 QuotaExceededError は quota、主キーはバイト同一", () => {
    assertMutatorsFail(quotaError, "quota");
  });

  it("D-04 NS_ERROR_DOM_QUOTA_REACHED は quota", () => {
    assertMutatorsFail(
      () => Object.assign(new Error("q"), { name: "NS_ERROR_DOM_QUOTA_REACHED" }),
      "quota"
    );
  });

  it("D-05 その他の例外は write-failed", () => {
    assertMutatorsFail(() => new Error("x"), "write-failed");
  });

  it("D-06 注入解除後の呼び出しは成功し、失敗分の変更は入っていない", () => {
    fresh(rawV2());
    storage.failOn("setItem", "*", quotaError());
    assert.deepEqual(P.setUserName("失敗する名前"), { ok: false, reason: "quota" });
    storage.clearFaults();
    assert.deepEqual(P.saveLessonNote("l1", "次のメモ"), { ok: true });
    assert.equal(main().userName, "テスト太郎");
    assert.equal(main().lessonNotes.l1, "次のメモ");
  });

  it("D-07 toggleBookmark は反転後の状態を返す", () => {
    assert.equal(P.toggleBookmark("l2"), true);
    assert.deepEqual(P.getBookmarks(), ["l2"]);
    assert.equal(P.toggleBookmark("l2"), false);
    assert.deepEqual(P.getBookmarks(), []);
  });

  it("D-08 toggleBookmark は書き込み失敗時に変更前の状態を返す", () => {
    for (const makeError of [quotaError, () => new Error("x")]) {
      fresh(rawV2());
      storage.failOn("setItem", "*", makeError());
      assert.equal(P.toggleBookmark("l1"), true, "付箋ありのまま");
      assert.equal(P.toggleBookmark("l2"), false, "付箋なしのまま");
      assert.deepEqual(P.getBookmarks(), ["l1"]);
    }
  });

  it("D-09 unavailable では全読み取りが既定値", () => {
    for (const [label, apply] of UNAVAILABLE) {
      fresh(JSON.stringify({ schemaVersion: 2, ...PROTECTED_DATA() }));
      apply();
      assert.deepEqual(readAll(), DEFAULT_READS, label);
      assert.equal(storage.writes().length, 0, label);
    }
  });

  it("D-10 ストレージの直接書き換えが次の読み取りに反映される", () => {
    fresh(rawV2({ userName: "a" }));
    assert.equal(P.getUserName(), "a");
    storage.seed(KEY, rawV2({ userName: "b" }));
    assert.equal(P.getUserName(), "b");
    storage.seed(KEY, JSON.stringify(minimalV2()));
    assert.equal(P.getUserName(), "");
    assert.deepEqual(P.getBookmarks(), []);
  });

  it("D-11 不正な日付の setExamDate は invalid-argument で書き込み 0 回", () => {
    for (const date of ["2026/03/10", "2026-3-1", "2026-02-30", "abc"]) {
      fresh(rawV2());
      assert.deepEqual(P.setExamDate(date), { ok: false, reason: "invalid-argument" }, date);
      assert.equal(storage.writes().length, 0, date);
    }
  });

  it('D-12 setExamDate(null) と setExamDate("") は examDate を削除する', () => {
    for (const value of [null, ""]) {
      fresh(rawV2());
      assert.deepEqual(P.setExamDate(value), { ok: true }, JSON.stringify(value));
      assert.equal(Object.hasOwn(main(), "examDate"), false, JSON.stringify(value));
    }
  });

  it("D-13 resetAllProgress の unavailable と write-failed", () => {
    for (const [label, apply] of UNAVAILABLE) {
      fresh(rawV2());
      apply();
      assert.deepEqual(P.resetAllProgress(), { ok: false, reason: "unavailable" }, label);
    }
    fresh(rawV2());
    storage.failOn("removeItem", "*", new Error("x"));
    assert.deepEqual(P.resetAllProgress(), { ok: false, reason: "write-failed" });
  });
});

// ---------------------------------------------------------------------------
// E
// ---------------------------------------------------------------------------

function assertProtected(raw, reason) {
  for (const m of MUTATORS) {
    fresh(raw);
    assert.deepEqual(m.run(), { ok: false, reason }, m.name);
    assert.equal(storage.writes().length, 0, m.name);
    assert.equal(storage.peek(KEY), raw, m.name);
  }
}

describe("E: 破損・未知バージョンの保護", () => {
  it("E-01 corrupt では MUTATORS 全件が corrupt、書き込み 0 回", () => {
    assertProtected(RAW_CORRUPT, "corrupt");
  });

  it("E-02 unsupported-version では MUTATORS 全件が失敗、書き込み 0 回", () => {
    assertProtected(RAW_UNSUPPORTED, "unsupported-version");
  });

  it("E-03 形状違反の v2 でも corrupt として保護する", () => {
    assertProtected(
      rawV2({ answerLog: { x: { correct: "1", wrong: 0, lastSeen: NOW_ISO } } }),
      "corrupt"
    );
  });

  it("E-04 toggleBookmark は false、書き込み 0 回", () => {
    for (const { label, raw } of DEFAULT_READ_STATES) {
      fresh(raw);
      assert.equal(P.toggleBookmark("l1"), false, label);
      assert.equal(P.toggleBookmark("l2"), false, label);
      assert.equal(storage.writes().length, 0, label);
      assert.equal(storage.peek(KEY), raw, label);
    }
  });

  it("E-05 全読み取りが既定値、throw なし", () => {
    for (const { label, raw } of DEFAULT_READ_STATES) {
      fresh(raw);
      assert.deepEqual(readAll(), DEFAULT_READS, label);
      assert.equal(storage.writes().length, 0, label);
    }
  });

  it("E-06 getRawProgress は生文字列をそのまま返す", () => {
    for (const { label, raw } of PROTECTED_STATES) {
      fresh(raw);
      assert.equal(P.getRawProgress(), raw, label);
    }
  });

  it("E-07 exportProgressJson は状態と同じ reason で失敗する", () => {
    for (const { label, raw, reason } of PROTECTED_STATES) {
      fresh(raw);
      assert.deepEqual(P.exportProgressJson(), { ok: false, reason }, label);
    }
  });

  it("E-08 resetAllProgress は 3 キーを消し、無関係なキーは残す", () => {
    for (const { label, raw } of PROTECTED_STATES) {
      fresh(raw);
      storage.seed(V1_BACKUP, "b1");
      storage.seed(PRE_IMPORT, "b2");
      storage.seed("other-key", "keep");
      assert.deepEqual(P.resetAllProgress(), { ok: true }, label);
      assert.equal(storage.peek(KEY), null, label);
      assert.equal(storage.peek(V1_BACKUP), null, label);
      assert.equal(storage.peek(PRE_IMPORT), null, label);
      assert.equal(storage.peek("other-key"), "keep", label);
      assert.equal(storage.callsFor("other-key").length, 0, label);
      assert.equal(P.getProgressStatus(), "empty", label);
    }
  });

  it("E-09 正当な v2 の復元は成功し、旧生文字列が退避される", () => {
    for (const { label, raw } of PROTECTED_STATES) {
      fresh(raw);
      assert.deepEqual(
        P.importProgressJson(rawV2()),
        { ok: true, migratedFromV1: false },
        label
      );
      assert.equal(storage.peek(PRE_IMPORT), raw, label);
      assert.equal(P.getProgressStatus(), "ok", label);
    }
  });

  it("E-10 ok 状態でも resetAllProgress は 3 キーをすべて削除する", () => {
    fresh(rawV2());
    storage.seed(V1_BACKUP, "b1");
    storage.seed(PRE_IMPORT, "b2");
    assert.deepEqual(P.resetAllProgress(), { ok: true });
    assert.equal(storage.peek(KEY), null);
    assert.equal(storage.peek(V1_BACKUP), null);
    assert.equal(storage.peek(PRE_IMPORT), null);
  });
});

// ---------------------------------------------------------------------------
// F
// ---------------------------------------------------------------------------

function exportOk() {
  const result = P.exportProgressJson();
  assert.equal(result.ok, true, JSON.stringify(result));
  return { ...result, parsed: JSON.parse(result.json) };
}

describe("F: JSON 書き出し", () => {
  it("F-01 ok 状態の書き出し内容", () => {
    fresh(rawV2());
    const { parsed } = exportOk();
    assert.equal(parsed.format, FORMAT);
    assert.equal(parsed.exportedAt, NOW_ISO);
    assert.deepEqual(parsed.progress, main());
  });

  it("F-02 filename は JST の日付", () => {
    fresh(rawV2());
    assert.equal(exportOk().filename, "jishu-hozen-progress-2026-03-10.json");
  });

  it("F-03 empty は成功し、空の v2 を返す", () => {
    assert.deepEqual(exportOk().parsed.progress, { schemaVersion: 2, categories: {} });
  });

  it("F-04 needs-migration は移行済みビューを返す", () => {
    fresh(RAW_V1);
    assert.deepEqual(exportOk().parsed.progress, v2());
  });

  it("F-05 未知フィールドが progress に含まれる", () => {
    fresh(rawV2());
    assert.deepEqual(exportOk().parsed.progress.futureField, { keep: true });
  });

  it("F-06 unavailable は失敗", () => {
    for (const [label, apply] of UNAVAILABLE) {
      fresh(rawV2());
      apply();
      assert.deepEqual(P.exportProgressJson(), { ok: false, reason: "unavailable" }, label);
    }
  });

  it("F-07 全状態で書き込み 0 回", () => {
    const cases = [
      ["empty", undefined, true],
      ["ok", rawV2(), true],
      ["needs-migration", RAW_V1, true],
      ["corrupt", RAW_CORRUPT, false],
      ["unsupported-version", RAW_UNSUPPORTED, false],
    ];
    for (const [label, raw, ok] of cases) {
      fresh(raw);
      assert.equal(P.exportProgressJson().ok, ok, label);
      assert.equal(storage.writes().length, 0, label);
    }
    for (const [label, apply] of UNAVAILABLE) {
      fresh(rawV2());
      apply();
      assert.equal(P.exportProgressJson().ok, false, label);
      assert.equal(storage.writes().length, 0, label);
    }
  });

  it("F-08 書き出し → リセット → 復元の往復で内容が保たれる", () => {
    fresh(rawV2());
    const before = main();
    const { json } = exportOk();
    assert.deepEqual(P.resetAllProgress(), { ok: true });
    assert.equal(storage.peek(KEY), null);
    assert.deepEqual(P.importProgressJson(json), { ok: true, migratedFromV1: false });
    assert.deepEqual(main(), before);
  });
});

// ---------------------------------------------------------------------------
// G
// ---------------------------------------------------------------------------

const INPUT_V2 = () => v2({ userName: "復元ユーザー", futureField: { imported: [1, 2] } });

const INVALID_JSON_INPUTS = ["", "{", undefined, 123];

const INVALID_SHAPE_INPUTS = [
  ["null", "null"],
  ["[]", "[]"],
  ["1", "1"],
  ["envelope の progress が配列", envelope([])],
  ["categories 欠落 v2", JSON.stringify({ schemaVersion: 2 })],
  ["categories 欠落 v1", "{}"],
  ["categories 欠落 envelope", envelope({ schemaVersion: 2 })],
  ...SHAPE_VIOLATIONS.flatMap(([label, over]) => [
    [`裸 ${label}`, JSON.stringify(minimalV2(over))],
    [`envelope ${label}`, envelope(minimalV2(over))],
  ]),
];

const UNSUPPORTED_INPUTS = [3, "2", 1].flatMap((schemaVersion) => {
  const candidate = { schemaVersion, categories: {} };
  return [
    [`裸 ${JSON.stringify(schemaVersion)}`, JSON.stringify(candidate)],
    [`envelope ${JSON.stringify(schemaVersion)}`, envelope(candidate)],
  ];
});

const OTHER_FORMAT_INPUT = JSON.stringify({
  format: "something-else",
  progress: { schemaVersion: 2, categories: {} },
});

// 上限 + 1 は「正しい JSON」にして、長さ検査がないと成功してしまうようにする
const tooLargeInput = () => {
  const json = JSON.stringify(minimalV2());
  return json + " ".repeat(MAX_CHARS + 1 - json.length);
};
const atLimitInvalidInput = () => "{" + "x".repeat(MAX_CHARS - 1);

function assertImportRejected(cases) {
  const raw = rawV2();
  for (const [label, input, reason] of cases) {
    fresh(raw);
    assert.deepEqual(P.importProgressJson(input), { ok: false, reason }, label);
    assert.equal(storage.writes().length, 0, label);
    assert.equal(storage.peek(KEY), raw, label);
  }
}

describe("G: 全置換復元 importProgressJson", () => {
  it("G-01 v2 エンベロープを復元する", () => {
    fresh(rawV2());
    const input = INPUT_V2();
    assert.deepEqual(P.importProgressJson(envelope(input)), {
      ok: true,
      migratedFromV1: false,
    });
    assert.deepEqual(main(), input);
  });

  it("G-02 入力にないフィールドは消える", () => {
    fresh(rawV2());
    assert.deepEqual(P.importProgressJson(envelope(minimalV2())), {
      ok: true,
      migratedFromV1: false,
    });
    assert.equal(Object.hasOwn(main(), "userName"), false);
    assert.equal(Object.hasOwn(main(), "bookmarks"), false);
  });

  it("G-03 裸の v2 を受理する", () => {
    const input = INPUT_V2();
    assert.deepEqual(P.importProgressJson(JSON.stringify(input)), {
      ok: true,
      migratedFromV1: false,
    });
    assert.deepEqual(main(), input);
  });

  it("G-04 裸の v1 は移行して復元する", () => {
    assert.deepEqual(P.importProgressJson(RAW_V1), { ok: true, migratedFromV1: true });
    assert.deepEqual(main(), v2());
  });

  it("G-05 エンベロープ内の v1 も移行して復元する", () => {
    assert.deepEqual(P.importProgressJson(envelope(v1())), { ok: true, migratedFromV1: true });
    assert.deepEqual(main(), v2());
  });

  it("G-06 先頭の U+FEFF を受理する", () => {
    const input = INPUT_V2();
    assert.deepEqual(P.importProgressJson("﻿" + envelope(input)), {
      ok: true,
      migratedFromV1: false,
    });
    assert.deepEqual(main(), input);
  });

  it("G-07 復元前バックアップは旧生文字列、順序はバックアップ → 主キー", () => {
    const old = JSON.stringify(v2(), null, 2);
    fresh(old);
    assert.equal(P.importProgressJson(envelope(minimalV2())).ok, true);
    assert.equal(storage.peek(PRE_IMPORT), old);
    assert.deepEqual(
      storage.setCalls().map((c) => c.key),
      [PRE_IMPORT, KEY]
    );
  });

  it("G-08 主キー不在なら復元前バックアップを書かない", () => {
    assert.equal(P.importProgressJson(envelope(minimalV2())).ok, true);
    assert.equal(storage.setCalls(PRE_IMPORT).length, 0);
  });

  it("G-09 2 回連続の復元で、復元前バックアップは直前の主キーになる", () => {
    fresh(rawV2());
    assert.equal(P.importProgressJson(envelope(minimalV2({ userName: "1回目" }))).ok, true);
    const afterFirst = storage.peek(KEY);
    assert.equal(P.importProgressJson(envelope(minimalV2({ userName: "2回目" }))).ok, true);
    assert.equal(storage.peek(PRE_IMPORT), afterFirst);
  });

  it("G-10 v1 バックアップには setItem も removeItem もしない", () => {
    for (const raw of [undefined, RAW_V1, rawV2(), RAW_CORRUPT]) {
      for (const input of [envelope(minimalV2()), RAW_V1]) {
        fresh(raw);
        storage.seed(V1_BACKUP, "original-v1");
        assert.equal(P.importProgressJson(input).ok, true);
        assert.equal(storage.callsFor(V1_BACKUP).length, 0);
        assert.equal(storage.peek(V1_BACKUP), "original-v1");
      }
    }
  });

  it('G-11 "" / "{" / undefined / 123 は invalid-json', () => {
    for (const input of INVALID_JSON_INPUTS) {
      fresh(rawV2());
      assert.deepEqual(
        P.importProgressJson(input),
        { ok: false, reason: "invalid-json" },
        String(input)
      );
    }
  });

  it("G-12 形状違反は invalid-shape", () => {
    for (const [label, input] of INVALID_SHAPE_INPUTS) {
      fresh(rawV2());
      assert.deepEqual(P.importProgressJson(input), { ok: false, reason: "invalid-shape" }, label);
    }
  });

  it("G-13 未知の schemaVersion は unsupported-version", () => {
    for (const [label, input] of UNSUPPORTED_INPUTS) {
      fresh(rawV2());
      assert.deepEqual(
        P.importProgressJson(input),
        { ok: false, reason: "unsupported-version" },
        label
      );
    }
  });

  it("G-14 別の format で categories のないオブジェクトは invalid-shape", () => {
    fresh(rawV2());
    assert.deepEqual(P.importProgressJson(OTHER_FORMAT_INPUT), {
      ok: false,
      reason: "invalid-shape",
    });
  });

  it("G-15 上限 + 1 は too-large、ちょうど上限の不正 JSON は invalid-json", () => {
    const tooLarge = tooLargeInput();
    assert.equal(tooLarge.length, MAX_CHARS + 1);
    assert.deepEqual(P.importProgressJson(tooLarge), { ok: false, reason: "too-large" });

    const atLimit = atLimitInvalidInput();
    assert.equal(atLimit.length, MAX_CHARS);
    assert.deepEqual(P.importProgressJson(atLimit), { ok: false, reason: "invalid-json" });
  });

  it("G-16 G-11〜G-15 の全ケースで書き込み 0 回、主キー不変", () => {
    assertImportRejected([
      ...INVALID_JSON_INPUTS.map((i) => [String(i), i, "invalid-json"]),
      ...INVALID_SHAPE_INPUTS.map(([label, i]) => [label, i, "invalid-shape"]),
      ...UNSUPPORTED_INPUTS.map(([label, i]) => [label, i, "unsupported-version"]),
      ["別 format", OTHER_FORMAT_INPUT, "invalid-shape"],
      ["上限+1", tooLargeInput(), "too-large"],
      ["上限ちょうど", atLimitInvalidInput(), "invalid-json"],
    ]);
  });

  it("G-17 復元前バックアップが容量超過なら quota、主キーは触らない", () => {
    const raw = rawV2();
    fresh(raw);
    storage.failOn("setItem", PRE_IMPORT, quotaError());
    assert.deepEqual(P.importProgressJson(envelope(minimalV2())), { ok: false, reason: "quota" });
    assert.equal(storage.peek(KEY), raw);
    assert.equal(storage.setCalls(KEY).length, 0);
  });

  it("G-18 主キーの書き込み失敗は quota / write-failed、主キー不変", () => {
    for (const [error, reason] of [
      [quotaError(), "quota"],
      [new Error("x"), "write-failed"],
    ]) {
      const raw = rawV2();
      fresh(raw);
      storage.failOn("setItem", KEY, error);
      assert.deepEqual(P.importProgressJson(envelope(minimalV2())), { ok: false, reason }, reason);
      assert.equal(storage.peek(KEY), raw, reason);
    }
  });

  it("G-19 unavailable は失敗", () => {
    for (const [label, apply] of UNAVAILABLE) {
      fresh(rawV2());
      apply();
      assert.deepEqual(
        P.importProgressJson(envelope(minimalV2())),
        { ok: false, reason: "unavailable" },
        label
      );
      assert.equal(storage.writes().length, 0, label);
    }
  });

  it("G-20 入力の未知フィールドが主キーに残る", () => {
    const input = minimalV2({ brandNewField: { nested: ["値"] } });
    assert.equal(P.importProgressJson(envelope(input)).ok, true);
    assert.deepEqual(main().brandNewField, { nested: ["値"] });
  });

  it("G-21 同じ JSON を 2 回復元しても結果は同一", () => {
    const json = envelope(INPUT_V2());
    assert.equal(P.importProgressJson(json).ok, true);
    const first = main();
    assert.equal(P.importProgressJson(json).ok, true);
    assert.deepEqual(main(), first);
  });

  it("G-22 復元は studyDays に今日を追加しない", () => {
    assert.equal(P.importProgressJson(envelope(v2())).ok, true);
    assert.deepEqual(main().studyDays, ["2026-03-07", "2026-03-08"]);
  });

  it("G-23 needs-migration 状態でも復元でき、v1 バックアップは作らない", () => {
    fresh(RAW_V1);
    assert.deepEqual(P.importProgressJson(envelope(minimalV2())), {
      ok: true,
      migratedFromV1: false,
    });
    assert.deepEqual(main(), minimalV2());
    assert.equal(storage.peek(V1_BACKUP), null);
  });
});

// ---------------------------------------------------------------------------
// H
// ---------------------------------------------------------------------------

const seedDays = (studyDays) => fresh(JSON.stringify(minimalV2({ studyDays })));

describe("H: JST 日付", () => {
  it("H-01 14:59:59.999Z は同日", () => {
    assert.equal(P.jstDateKey(new Date("2026-03-09T14:59:59.999Z")), "2026-03-09");
  });

  it("H-02 15:00Z は翌日", () => {
    assert.equal(P.jstDateKey(new Date("2026-03-09T15:00:00.000Z")), "2026-03-10");
  });

  it("H-03 年またぎ", () => {
    assert.equal(P.jstDateKey(new Date("2026-12-31T15:00:00.000Z")), "2027-01-01");
  });

  it("H-04 うるう日", () => {
    assert.equal(P.jstDateKey(new Date("2028-02-28T15:00:00.000Z")), "2028-02-29");
  });

  it("H-05 引数省略は現在時刻", () => {
    assert.equal(P.jstDateKey(), T);
  });

  it("H-06 Invalid Date は RangeError", () => {
    assert.throws(() => P.jstDateKey(new Date(NaN)), RangeError);
  });

  it("H-07 recordStudyToday は JST の今日を記録する", () => {
    P.recordStudyToday();
    assert.deepEqual(P.getStudyDays(), ["2026-03-10"]);
  });

  it("H-08 JST 0 時前は前日を記録する", () => {
    setNow("2026-03-09T14:59:59.999Z");
    P.recordStudyToday();
    assert.deepEqual(P.getStudyDays(), ["2026-03-09"]);
  });

  it("H-09 同じ JST 日に 2 回記録しても 1 件", () => {
    P.recordStudyToday();
    setNow("2026-03-10T14:00:00.000Z"); // UTC では翌日側だが JST は同じ 03-10
    P.recordStudyToday();
    assert.deepEqual(P.getStudyDays(), ["2026-03-10"]);
  });

  it("H-10 JST 0 時をまたぐと 2 件", () => {
    setNow("2026-03-09T14:59:00.000Z");
    P.recordStudyToday();
    setNow("2026-03-09T15:00:00.000Z");
    P.recordStudyToday();
    assert.deepEqual(P.getStudyDays(), ["2026-03-09", "2026-03-10"]);
  });

  it("H-11 未整列・重複は記録時に整理される", () => {
    seedDays(["2026-03-08", "2026-03-01", "2026-03-08", "2026-02-15"]);
    P.recordStudyToday();
    assert.deepEqual(P.getStudyDays(), ["2026-02-15", "2026-03-01", "2026-03-08", "2026-03-10"]);
  });

  it("H-12 400 件を超えたら最古が落ちる", () => {
    const days = Array.from({ length: 400 }, (_, i) =>
      new Date(Date.UTC(2026, 2, 9) - (399 - i) * 86_400_000).toISOString().slice(0, 10)
    );
    seedDays(days);
    P.recordStudyToday();
    assert.equal(P.getStudyDays().length, 400);
    assert.deepEqual(P.getStudyDays(), [...days.slice(1), T]);
  });

  it("H-13 getStreak の基本形", () => {
    for (const [days, expected] of [
      [[T], 1],
      [["2026-03-09"], 1],
      [["2026-03-08"], 0],
      [[], 0],
    ]) {
      seedDays(days);
      assert.equal(P.getStreak(), expected, JSON.stringify(days));
    }
  });

  it("H-14 getStreak の連続・欠落・重複", () => {
    for (const [days, expected] of [
      [["2026-03-08", "2026-03-09", T], 3],
      [["2026-03-07", "2026-03-09", T], 2],
      [[T, T], 1],
    ]) {
      seedDays(days);
      assert.equal(P.getStreak(), expected, JSON.stringify(days));
    }
  });

  it("H-15 getStreak の月またぎ", () => {
    setNow("2026-02-28T15:30:00.000Z");
    seedDays(["2026-02-27", "2026-02-28", "2026-03-01"]);
    assert.equal(P.getStreak(), 3);
  });

  it("H-16 getStreak の米国夏時間開始またぎ", () => {
    setNow("2026-03-08T15:30:00.000Z");
    seedDays(["2026-03-07", "2026-03-08", "2026-03-09"]);
    assert.equal(P.getStreak(), 3);
  });

  it("H-17 getDaysUntilExam の日数", () => {
    for (const [examDate, expected] of [
      ["2026-03-10", 0],
      ["2026-03-11", 1],
      ["2026-03-09", -1],
      ["2026-06-14", 96],
    ]) {
      fresh(JSON.stringify(minimalV2({ examDate })));
      assert.equal(P.getDaysUntilExam(), expected, examDate);
    }
  });

  it("H-18 未設定・不正な examDate は null", () => {
    assert.equal(P.getDaysUntilExam(), null, "未設定");
    for (const examDate of ["2026-02-30", "x"]) {
      fresh(JSON.stringify(minimalV2({ examDate })));
      assert.equal(P.getDaysUntilExam(), null, examDate);
    }
  });

  it("H-19 completedAt と lastSeen は現在の ISO 瞬間", () => {
    P.markLessonComplete("c1", "l1");
    P.logAnswer("q1", true);
    assert.equal(P.getLessonProgress("c1", "l1").completedAt, NOW_ISO);
    assert.equal(P.getAnswerStat("q1").lastSeen, NOW_ISO);
  });
});

// ---------------------------------------------------------------------------
// I
// ---------------------------------------------------------------------------

describe("I: 学習日の記録", () => {
  it("I-01 logAnswer は学習日を記録する", () => {
    P.logAnswer("q1", true);
    assert.deepEqual(P.getStudyDays(), [T]);
  });

  it("I-02 logAnswer は既存の統計に累積する", () => {
    fresh(JSON.stringify(minimalV2({ answerLog: { q1: { correct: 1, wrong: 2, lastSeen: "" } } })));
    P.logAnswer("q1", true);
    assert.deepEqual(P.getAnswerStat("q1"), { correct: 2, wrong: 2, lastSeen: NOW_ISO });
    P.logAnswer("q1", false);
    assert.deepEqual(P.getAnswerStat("q1"), { correct: 2, wrong: 3, lastSeen: NOW_ISO });
  });

  it("I-03 学習系ミューテータは単独で学習日を記録する", () => {
    const recording = [
      "markLessonComplete",
      "savePastExamScore",
      "saveFlashcardStats",
      "saveExamResult",
      "logAnswers",
      "recordStudyToday",
    ];
    for (const name of recording) {
      fresh();
      MUTATORS.find((m) => m.name === name).run();
      assert.deepEqual(P.getStudyDays(), [T], name);
    }
  });

  it("I-04 学習系でないミューテータは学習日を記録しない", () => {
    const seeded = () =>
      fresh(
        JSON.stringify(
          minimalV2({
            categories: { c1: { lessons: { l1: { completedAt: NOW_ISO } } } },
          })
        )
      );
    const cases = [
      ["unmarkLessonComplete", () => P.unmarkLessonComplete("c1", "l1")],
      ["setExamDate", () => P.setExamDate("2026-06-14")],
      ["toggleBookmark", () => P.toggleBookmark("l1")],
      ["saveLessonNote", () => P.saveLessonNote("l1", "n")],
      [
        "recordLastLesson",
        () =>
          P.recordLastLesson({ grade: "2", category: "seisan-kihon", lessonId: "l1", title: "t" }),
      ],
      ["setUserName", () => P.setUserName("n")],
    ];
    for (const [name, run] of cases) {
      seeded();
      run();
      assert.equal(storage.setCalls(KEY).length, 1, `${name} は書き込んでいる`);
      assert.deepEqual(P.getStudyDays(), [], name);
    }
  });

  it("I-05 logAnswers([]) は ok で書き込み 0 回", () => {
    for (const raw of [undefined, rawV2()]) {
      fresh(raw);
      assert.deepEqual(P.logAnswers([]), { ok: true });
      assert.equal(storage.writes().length, 0);
    }
  });
});

// ---------------------------------------------------------------------------
// J
// ---------------------------------------------------------------------------

describe("J: 既存挙動の互換", () => {
  it("J-01 examResults は末尾 50 件", () => {
    for (let i = 0; i < 51; i++) P.saveExamResult(makeResult(i));
    const results = P.getExamResults();
    assert.equal(results.length, 50);
    assert.equal(results[0].examId, "exam-1");
    assert.equal(results[49].examId, "exam-50");
  });

  it("J-02 級の絞り込み・最高点・最新", () => {
    P.saveExamResult(makeResult(1, { grade: "2", percent: 80 }));
    P.saveExamResult(makeResult(2, { grade: "1", percent: 95 }));
    P.saveExamResult(makeResult(3, { grade: "2", percent: 60 }));
    assert.deepEqual(
      P.getExamResults("2").map((r) => r.examId),
      ["exam-1", "exam-3"]
    );
    assert.equal(P.getBestExamPercent("2"), 80);
    assert.equal(P.getBestExamPercent(), 95);
    assert.equal(P.getLatestExamResult("2").examId, "exam-3");
    assert.equal(P.getLatestExamResult("1").examId, "exam-2");
  });

  it("J-03 getWrongQuestionIds の判定と並び順", () => {
    const stat = (correct, wrong) => ({ correct, wrong, lastSeen: NOW_ISO });
    fresh(
      JSON.stringify(
        minimalV2({
          answerLog: {
            a: stat(0, 1),
            b: stat(4, 3),
            c: stat(3, 1), // correct == wrong + 2 は除外
            d: stat(0, 0),
            e: stat(0, 5),
          },
        })
      )
    );
    assert.deepEqual(P.getWrongQuestionIds(), ["e", "b", "a"]);
  });

  it("J-04 getCategoryAccuracy は正答率の昇順", () => {
    const stat = (correct, wrong) => ({ correct, wrong, lastSeen: NOW_ISO });
    fresh(
      JSON.stringify(
        minimalV2({
          answerLog: { q1: stat(3, 1), q2: stat(1, 3), q3: stat(1, 1), unmapped: stat(0, 9) },
        })
      )
    );
    assert.deepEqual(
      P.getCategoryAccuracy({ q1: "seisan-kihon", q2: "loss-efficiency", q3: "jishu-hozen" }),
      [
        { category: "loss-efficiency", correct: 1, total: 4, percent: 25 },
        { category: "jishu-hozen", correct: 1, total: 2, percent: 50 },
        { category: "seisan-kihon", correct: 3, total: 4, percent: 75 },
      ]
    );
  });

  it("J-05 saveLessonNote は空白のみで削除、非空は原文保存", () => {
    P.saveLessonNote("l1", "x");
    P.saveLessonNote("l1", "  ");
    assert.equal(P.getLessonNote("l1"), "");
    assert.equal(Object.hasOwn(main().lessonNotes, "l1"), false);
    P.saveLessonNote("l1", " a ");
    assert.equal(P.getLessonNote("l1"), " a ");
  });

  it("J-06 完了と完了解除", () => {
    P.markLessonComplete("c", "l1");
    assert.equal(P.isLessonComplete("c", "l1"), true);
    P.unmarkLessonComplete("c", "l1");
    assert.equal(P.isLessonComplete("c", "l1"), false);
  });

  it("J-07 getCategoryCompletionCount", () => {
    P.markLessonComplete("c", "l1");
    assert.deepEqual(P.getCategoryCompletionCount("c", 4), {
      completed: 1,
      total: 4,
      percent: 25,
    });
    assert.equal(P.getCategoryCompletionCount("c", 0).percent, 0);
  });

  it("J-08 savePastExamScore → getPastExamScore", () => {
    P.savePastExamScore("g2-official-1", 40, 50);
    assert.deepEqual(P.getPastExamScore("g2-official-1"), {
      score: 40,
      total: 50,
      date: NOW_ISO,
    });
  });
});
