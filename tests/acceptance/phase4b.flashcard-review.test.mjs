import { beforeEach, afterEach, describe, it, mock } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as P from "../../src/lib/progress.ts";
import * as F from "../../src/lib/flashcard-data.ts";

// 固定時刻: JST の 2026-03-10 00:30（UTC では 03-09 15:30）。TZ に依存しないことも確認する
const NOW = "2026-03-09T15:30:00.000Z";
const TODAY = "2026-03-10";
const TOMORROW = "2026-03-11";
const KEY = P.PROGRESS_STORAGE_KEY;
const ok = { ok: true };
const fail = reason => ({ ok: false, reason });
const item = (box, dueDate, reason = "wrong") => ({ box, dueDate, reason });
const main = () => JSON.parse(data.get(KEY));
const seed = fields => data.set(KEY, JSON.stringify({ schemaVersion: 2, categories: {}, ...fields }));
const at = day => mock.timers.setTime(Date.parse(day + "T00:30:00+09:00"));
const rate = (id, knew) => assert.deepEqual(P.recordFlashcardOutcome(id, knew), ok);
const dueIds = options => P.getDueFlashcards(options).queue.map(q => q.id);

let data, writes;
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

describe("暗記カード ID", () => {
  it("全カードに非空で一意な ID があり、級マップと検索が一致する", () => {
    assert.ok(F.FLASHCARDS.length >= 150);
    const seen = new Set();
    for (const card of F.FLASHCARDS) {
      assert.equal(typeof card.id, "string");
      assert.ok(card.id.trim().length > 0, card.term);
      assert.ok(!seen.has(card.id), `重複 ID: ${card.id}`);
      seen.add(card.id);
      assert.equal(F.FLASHCARD_GRADE_MAP[card.id], card.grade);
      assert.equal(F.getFlashcardById(card.id), card);
    }
    assert.equal(Object.keys(F.FLASHCARD_GRADE_MAP).length, F.FLASHCARDS.length);
    assert.equal(F.getFlashcardById("fc-none"), undefined);
    assert.equal(F.getFlashcardById("__proto__"), undefined);
  });
});

describe("recordFlashcardOutcome の遷移", () => {
  it("未登録で「わかった」は習得済みで登録し、要復習には積まない", () => {
    rate("a", true);
    assert.deepEqual(main().flashcardState.a, {
      box: 4, dueDate: TODAY, graduated: true, reason: "wrong", lastPromotedDate: TODAY,
    });
    assert.deepEqual(P.getDueFlashcards(), { total: 0, queue: [] });
    assert.deepEqual(P.getStudyDays(), [TODAY]);
    // 卒業済みはそのまま
    rate("a", true);
    assert.equal(main().flashcardState.a.graduated, true);
    assert.equal(main().flashcardState.a.box, 4);
  });

  it("未登録で「復習が必要」は箱 0・翌日が期限", () => {
    rate("a", false);
    assert.deepEqual(main().flashcardState.a, item(0, TOMORROW));
    assert.deepEqual(P.getDueFlashcards(), { total: 0, queue: [] });
    assert.deepEqual(P.getStudyDays(), [TODAY]);
    at(TOMORROW);
    assert.deepEqual(P.getDueFlashcards(), {
      total: 1, queue: [{ id: "a", ...item(0, TOMORROW), overdueDays: 0 }],
    });
  });

  it("期限到来のたびに箱 0→1→2→3→4→卒業と昇格する", () => {
    rate("a", false);
    const dates = ["2026-03-11", "2026-03-14", "2026-03-21", "2026-04-04", "2026-05-04"];
    for (const [box, day] of dates.entries()) {
      const expected = item(box, day);
      if (box) expected.lastPromotedDate = dates[box - 1];
      assert.deepEqual(main().flashcardState.a, expected);
      mock.timers.setTime(Date.parse(day + "T00:00:00+09:00") - 1);
      assert.deepEqual(dueIds(), []);
      mock.timers.tick(1);
      assert.deepEqual(dueIds(), ["a"]);
      rate("a", true);
    }
    assert.equal(main().flashcardState.a.graduated, true);
    assert.equal(main().flashcardState.a.box, 4);
    assert.deepEqual(dueIds(), []);
    assert.deepEqual(P.getStudyDays(), [TODAY, ...dates]);
  });

  it("期限前の「わかった」は昇格せず、同日の二重昇格もしない", () => {
    rate("a", false);
    rate("a", true);
    assert.deepEqual(main().flashcardState.a, item(0, TOMORROW));
    at(TOMORROW);
    rate("a", true);
    const promoted = { ...item(1, "2026-03-14"), lastPromotedDate: TOMORROW };
    assert.deepEqual(main().flashcardState.a, promoted);
    rate("a", true);
    assert.deepEqual(main().flashcardState.a, promoted);
  });

  it("復習中の「復習が必要」は箱 0 に戻り、当日の昇格印は保持する", () => {
    seed({ flashcardState: { a: { ...item(2, TODAY), lastPromotedDate: "2026-03-03" } } });
    rate("a", false);
    assert.deepEqual(main().flashcardState.a, item(0, TOMORROW));
    seed({ flashcardState: { a: { ...item(2, TODAY), lastPromotedDate: TODAY } } });
    rate("a", false);
    assert.deepEqual(main().flashcardState.a, { ...item(0, TOMORROW), lastPromotedDate: TODAY });
  });

  it("卒業後の「復習が必要」は箱 0 で再登録され、卒業印が消える", () => {
    seed({ flashcardState: { a: { ...item(4, "2026-03-01"), graduated: true, lastPromotedDate: "2026-03-01" } } });
    assert.deepEqual(dueIds(), []);
    rate("a", false);
    assert.deepEqual(main().flashcardState.a, item(0, TOMORROW));
    assert.deepEqual(dueIds(), []);
    at(TOMORROW);
    assert.deepEqual(dueIds(), ["a"]);
  });

  it("不正な引数は保存せず invalid-argument", () => {
    data.set(KEY, '{"categories":{}}');
    for (const result of [
      P.recordFlashcardOutcome("", true), P.recordFlashcardOutcome("  ", false),
      P.recordFlashcardOutcome(undefined, true), P.recordFlashcardOutcome(1, true),
      P.recordFlashcardOutcome("a", 1), P.recordFlashcardOutcome("a", "true"),
      P.recordFlashcardOutcome("a", undefined), P.recordFlashcardOutcome("a", null),
    ]) assert.deepEqual(result, fail("invalid-argument"));
    assert.deepEqual(writes, []);
    assert.equal(data.get(KEY), '{"categories":{}}');
  });

  it("__proto__・constructor も独立した ID として扱い、プロトタイプを汚さない", () => {
    for (const id of ["__proto__", "constructor"]) rate(id, false);
    assert.equal({}.box, undefined);
    assert.equal({}.dueDate, undefined);
    assert.deepEqual(Object.keys(P.getFlashcardState()).sort(), ["__proto__", "constructor"]);
    at(TOMORROW);
    assert.deepEqual(dueIds().sort(), ["__proto__", "constructor"]);
    rate("__proto__", true);
    assert.equal(main().flashcardState["__proto__"].box, 1);
    assert.equal(main().flashcardState.constructor.box, 0);
    assert.deepEqual(P.getFlashcardMasterySummary(["__proto__", "constructor", "toString"]), {
      total: 3, mastered: 0, learning: 2, unseen: 1, due: 1,
    });
  });

  for (const reason of ["corrupt", "unsupported-version", "unavailable", "quota", "write-failed"]) {
    it("保存失敗時は主キーを保持して失敗理由を返す " + reason, () => {
      seed({ schemaVersion: reason === "unsupported-version" ? 3 : 2 });
      if (reason === "corrupt") data.set(KEY, "{");
      if (reason === "unavailable") localStorage.getItem = () => { throw Error(); };
      if (reason === "quota" || reason === "write-failed") {
        localStorage.setItem = () => { throw reason === "quota" ? new DOMException("q", "QuotaExceededError") : Error(); };
      }
      const raw = data.get(KEY);
      assert.deepEqual(P.recordFlashcardOutcome("a", false), fail(reason));
      assert.equal(data.get(KEY), raw);
      assert.deepEqual(writes, []);
    });
  }
});

describe("getDueFlashcards と習熟サマリー", () => {
  const A = F.FLASHCARDS.find(c => c.grade === "1");
  const B = F.FLASHCARDS.find(c => c.grade === "2");
  const C = F.FLASHCARDS.find(c => c.grade === "共通");

  it("級フィルタ: 「共通」は 1 級にも 2 級にも含まれ、他の級は含まれない", () => {
    seed({ flashcardState: { [A.id]: item(0, TODAY), [B.id]: item(0, TODAY), [C.id]: item(0, TODAY) } });
    const map = F.FLASHCARD_GRADE_MAP;
    assert.deepEqual(dueIds({ grade: "1", cardGradeMap: map }).sort(), [A.id, C.id].sort());
    assert.deepEqual(dueIds({ grade: "2", cardGradeMap: map }).sort(), [B.id, C.id].sort());
    assert.equal(P.getDueFlashcards({ grade: "1", cardGradeMap: map }).total, 2);
    assert.deepEqual(dueIds().sort(), [A.id, B.id, C.id].sort());
    // 級指定でもマップが無ければ判定できないので何も返さない
    assert.deepEqual(dueIds({ grade: "1" }), []);
  });

  it("優先順: 超過日数が多い順 → 箱が小さい順。limit は total に影響しない", () => {
    seed({
      flashcardState: {
        late: item(1, "2026-03-03"),        // 超過 7 日
        fresh: item(0, TODAY),               // 超過 0 日・箱 0
        freshBox2: item(2, TODAY),           // 超過 0 日・箱 2
        lateBox0: item(0, "2026-03-03"),     // 超過 7 日・箱 0
        future: item(0, "2026-03-20"),
        done: { ...item(4, "2026-03-01"), graduated: true },
      },
    });
    assert.deepEqual(dueIds(), ["lateBox0", "late", "fresh", "freshBox2"]);
    assert.deepEqual(P.getDueFlashcards({ limit: 2 }), {
      total: 4,
      queue: [
        { id: "lateBox0", ...item(0, "2026-03-03"), overdueDays: 7 },
        { id: "late", ...item(1, "2026-03-03"), overdueDays: 7 },
      ],
    });
    assert.deepEqual(P.getDueFlashcards({ limit: 0 }), { total: 4, queue: [] });
  });

  it("試験日が近いと間隔を詰めて期限到来にする（問題バンクと同じ規則）", () => {
    // 試験まで 4 日 → 間隔の上限は 2 日。箱 2（7 日）の期日が 5 日先でも前倒しで到来
    seed({ examDate: "2026-03-14", flashcardState: { a: item(2, "2026-03-15") } });
    assert.deepEqual(dueIds(), ["a"]);
    assert.equal(P.getFlashcardMasterySummary(["a"]).due, 1);
  });

  it("習熟サマリー: 習得済み・復習中・未習・期限到来を数える", () => {
    seed({
      flashcardState: {
        m1: { ...item(4, TODAY), graduated: true }, m2: { ...item(4, TODAY), graduated: true },
        l1: item(1, "2026-03-08"), l2: item(0, TOMORROW), l3: item(3, TODAY),
      },
    });
    assert.deepEqual(P.getFlashcardMasterySummary(["m1", "m2", "l1", "l2", "l3", "n1", "n2"]), {
      total: 7, mastered: 2, learning: 3, unseen: 2, due: 2,
    });
    assert.deepEqual(P.getFlashcardMasterySummary([]), {
      total: 0, mastered: 0, learning: 0, unseen: 0, due: 0,
    });
    // 卒業済みは期限が過ぎていても due に数えない
    seed({ flashcardState: { m: { ...item(4, "2026-01-01"), graduated: true } } });
    assert.equal(P.getFlashcardMasterySummary(["m"]).due, 0);
  });

  it("読み取り専用 API は何も書き込まず、未登録なら空を返す", () => {
    assert.deepEqual(P.getFlashcardState(), {});
    assert.deepEqual(P.getDueFlashcards(), { total: 0, queue: [] });
    assert.deepEqual(P.getFlashcardMasterySummary(["x"]), {
      total: 1, mastered: 0, learning: 0, unseen: 1, due: 0,
    });
    assert.deepEqual(writes, []);
  });
});

describe("flashcardState の保存・書き出し・復元", () => {
  it("書き出し → 全消去 → 取り込みで往復し、未知フィールドも保持する", () => {
    const future = { list: [true, null, "値"] };
    seed({ future, targetGrade: "2" });
    rate("a", false);
    rate("b", true);
    const before = main();
    assert.deepEqual(Object.keys(before.flashcardState).sort(), ["a", "b"]);
    assert.deepEqual(before.future, future);
    assert.equal(before.schemaVersion, 2);
    const { json } = P.exportProgressJson();
    P.resetAllProgress();
    assert.deepEqual(P.getFlashcardState(), {});
    assert.deepEqual(P.importProgressJson(json), { ok: true, migratedFromV1: false });
    assert.deepEqual(main(), before);
    assert.deepEqual(P.getFlashcardState(), before.flashcardState);
  });

  it("壊れた flashcardState は読み込み・取り込みで拒否する", () => {
    for (const flashcardState of [
      [], "x", 1, { a: null }, { a: item(5, TODAY) }, { a: item(1, "2026-02-29") },
      { a: item(0, TODAY, "other") }, { a: { ...item(0, TODAY), lastPromotedDate: 1 } },
      { a: { ...item(4, TODAY), graduated: "true" } },
    ]) {
      seed({ flashcardState });
      assert.equal(P.getProgressStatus(), "corrupt");
      assert.deepEqual(P.importProgressJson(data.get(KEY)), fail("invalid-shape"));
    }
    assert.deepEqual(writes, []);
  });

  it("v1 データからの移行時にバックアップを残し、既存の問題 reviewState と干渉しない", () => {
    const raw = JSON.stringify({ categories: {} });
    data.set(KEY, raw);
    P.recordReviewOutcome("q", "wrong");
    rate("a", false);
    assert.equal(data.get(P.PROGRESS_V1_BACKUP_KEY), raw);
    assert.deepEqual(Object.keys(main().reviewState), ["q"]);
    assert.deepEqual(Object.keys(main().flashcardState), ["a"]);
    assert.deepEqual(P.getDueReviewQueue(), []);
    at(TOMORROW);
    assert.deepEqual(P.getDueReviewQueue().map(q => q.id), ["q"]);
    assert.deepEqual(dueIds(), ["a"]);
  });

  it("progress.ts は実行時 import を持たない（Node 直接テスト制約）", () => {
    const code = readFileSync(new URL("../../src/lib/progress.ts", import.meta.url), "utf8");
    assert.doesNotMatch(code, /^\s*import\s+(?!type\b)/m);
    assert.match(code, /PROGRESS_SCHEMA_VERSION = 2/);
  });
});

describe("今日の点検 → 暗記カードの絞り込み引き継ぎ", () => {
  it("目標 2 級でも、1 級フィルタ・すべてのリンクは grade を渡し fc-014 を拾える", () => {
    assert.equal(F.FLASHCARD_GRADE_MAP["fc-014"], "1");
    seed({ targetGrade: "2", flashcardState: { "fc-014": item(0, TODAY) } });
    const grade2 = P.getDueFlashcards({ grade: "2", cardGradeMap: F.FLASHCARD_GRADE_MAP });
    assert.equal(grade2.total, 0);
    for (const g of ["1", "all"]) {
      const href = F.flashcardDueHref(g);
      const params = new URL(href, "http://x").searchParams;
      assert.equal(params.get("mode"), "due");
      assert.equal(params.get("grade"), g);
      assert.equal(params.has("category"), false);
      const grade = params.get("grade");
      const { queue } = P.getDueFlashcards({
        grade: grade === "all" ? undefined : grade,
        cardGradeMap: F.FLASHCARD_GRADE_MAP,
      });
      assert.deepEqual(queue.map(q => q.id), ["fc-014"]);
    }
  });

  it("科目フィルタは件数とリンクで一致し、他科目は除外される", () => {
    const card = F.getFlashcardById("fc-014");
    const other = F.FLASHCARDS.find(c => c.category !== card.category).category;
    seed({ flashcardState: { "fc-014": item(0, TODAY) } });
    const { queue } = P.getDueFlashcards({ cardGradeMap: F.FLASHCARD_GRADE_MAP });
    assert.equal(F.filterDueByCategory(queue, "all").length, 1);
    assert.equal(F.filterDueByCategory(queue, card.category).length, 1);
    assert.equal(F.filterDueByCategory(queue, other).length, 0);
    assert.equal(new URL(F.flashcardDueHref("1", card.category), "http://x").searchParams.get("category"), card.category);
  });

  it("未知のカード ID（fc-999）は grade=all・category=all でも件数に入らない", () => {
    assert.equal(F.getFlashcardById("fc-999"), undefined);
    seed({ flashcardState: { "fc-999": { box: 0, dueDate: "2026-01-01", reason: "wrong" } } });
    const due = P.getDueFlashcards({ cardGradeMap: F.FLASHCARD_GRADE_MAP });
    assert.deepEqual(due, { total: 0, queue: [] });
    assert.equal(P.getDueFlashcards({ grade: "1", cardGradeMap: F.FLASHCARD_GRADE_MAP }).total, 0);
    // マップ無しで取得したキューでも、科目フィルタ "all" で除外される
    const raw = P.getDueFlashcards().queue;
    assert.deepEqual(raw.map(q => q.id), ["fc-999"]);
    assert.equal(F.filterDueByCategory(raw, "all").length, 0);
    assert.equal(F.filterDueByCategory(due.queue, "all").length, 0);
  });
});
