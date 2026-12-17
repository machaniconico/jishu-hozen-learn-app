// Phase 3 受け入れテスト（計算ドリルの数値入力・実技の自己採点履歴）。
// 実行: TZ=UTC|Asia/Tokyo|America/Los_Angeles node --test tests/acceptance/phase3.calc-practical.test.mjs
import { describe, it, beforeEach, afterEach, mock } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as G from "../../src/lib/calc-generator.ts";
import * as P from "../../src/lib/progress.ts";

const NOW = "2026-03-09T15:30:00.000Z"; // JST 2026-03-10 00:30
const TODAY = "2026-03-10";
const KEY = "jishu-hozen-progress";
const ok = { ok: true };
const fail = (reason) => ({ ok: false, reason });
const answer = (over = {}) => ({ answerText: "解答", checkedIndices: [0, 2], score: 2, total: 5, ...over });

describe("parseNumericInput", () => {
  for (const [raw, expected] of [
    ["42", 42],
    ["0", 0],
    ["12.5", 12.5],
    [".5", 0.5],
    ["5.", 5],
    ["１２３", 123],
    ["６８．９", 68.9],
    ["-3.5", -3.5],
    ["－３．５", -3.5], // U+FF0D
    ["−4", -4], // U+2212
    ["ー4", -4], // かな入力の長音記号
    ["  7.25  ", 7.25],
    ["　８　", 8], // 全角空白
    ["1,234.5", 1234.5],
    ["１，２３４", 1234],
  ]) {
    it(`数値として読む ${JSON.stringify(raw)}`, () => {
      assert.equal(G.parseNumericInput(raw), expected);
    });
  }

  for (const raw of [
    "6,8.9", "6,,8.9", "６，８．９", ",100", "100,", "1,23", "1,2345", "1234,567", "1,234.", "1.234,5", "-,100",
  ]) {
    it(`不正なカンマ配置は null ${JSON.stringify(raw)}`, () => {
      assert.equal(G.parseNumericInput(raw), null);
    });
  }

  it("正しい 3 桁区切りは符号・全角・複数区切りでも読む", () => {
    assert.equal(G.parseNumericInput("-1,234.5"), -1234.5);
    assert.equal(G.parseNumericInput("１，２３４，５６７．８"), 1234567.8);
  });

  for (const raw of [
    "", "   ", "abc", "12a", "68.9%", "5V", "1.2.3", "1 2", "--1", "-", ".", ",",
    "1e3", "0x10", "Infinity", "-Infinity", "NaN", "9".repeat(400),
  ]) {
    it(`null を返す ${JSON.stringify(raw.slice(0, 12))}`, () => {
      assert.equal(G.parseNumericInput(raw), null);
    });
  }
});

describe("checkNumericAnswer", () => {
  const expected = { value: 68.9, unit: "%", decimalPlaces: 1, tolerance: 0.05 };

  it("許容誤差の境界は正解、その外は不正解", () => {
    for (const raw of ["68.9", "68.85", "68.95", "６８．９"]) {
      assert.equal(G.checkNumericAnswer(raw, expected), true, raw);
    }
    for (const raw of ["68.849", "68.951", "68.8", "69", "-68.9"]) {
      assert.equal(G.checkNumericAnswer(raw, expected), false, raw);
    }
  });

  it("数値でない入力は不正解（正解が 0 でも空欄は通さない）", () => {
    const zero = { value: 0, unit: "%", decimalPlaces: 1, tolerance: 0.05 };
    for (const raw of ["", " ", "abc"]) assert.equal(G.checkNumericAnswer(raw, zero), false);
    assert.equal(G.checkNumericAnswer("0", zero), true);
  });
});

describe("生成問題の numericAnswer", () => {
  afterEach(() => mock.restoreAll());

  for (const { id } of G.CALC_TOPICS) {
    it(`${id}: 表示の正解と一致し、入力すれば正解になる`, () => {
      for (let k = 0; k < 400; k++) {
        const p = G.generateProblem(id);
        const n = p.numericAnswer;
        assert.ok(Number.isFinite(n.value));
        assert.ok(n.unit.length > 0);
        assert.ok(Number.isInteger(n.decimalPlaces) && n.decimalPlaces >= 0);
        assert.equal(n.tolerance, 0.5 / 10 ** n.decimalPlaces);
        assert.equal(p.answerText, `${n.value}${n.unit}`);
        assert.equal(p.options[p.answer], p.answerText);
        assert.equal(new Set(p.options).size, 4);
        assert.equal(G.checkNumericAnswer(String(n.value), n), true);
        assert.ok(p.formulaKey && p.formulaHint && p.substitutionHint && p.solution);
        assert.equal(p.substitutionHint.includes(p.answerText), false, p.substitutionHint);
      }
    });
  }

  it("ちょうど半分の値は浮動小数誤差があっても切り上げる（68.85% → 68.9%）", () => {
    // 時間稼働率 90%・性能稼働率 85%・良品率 90% を固定する
    const values = [0.74, 0.6, 0.05];
    mock.method(Math, "random", () => values.shift() ?? 0);
    const p = G.generateProblem("oee");
    assert.match(p.question, /90%.*85%.*90%/);
    assert.equal(p.numericAnswer.value, 68.9);
    assert.equal(p.answerText, "68.9%");
  });

  it("同じ公式でもう1問は単元と式を保つ", () => {
    for (const { id } of G.CALC_TOPICS) {
      for (let k = 0; k < 60; k++) {
        const source = G.generateProblem(id);
        const next = G.generateSimilarProblem(source);
        assert.equal(next.topic, source.topic);
        assert.equal(next.formulaKey, source.formulaKey);
        assert.equal(next.formulaHint, source.formulaHint);
      }
    }
  });

  it("calc-generator.ts は実行時 import を持たない", () => {
    const code = readFileSync(new URL("../../src/lib/calc-generator.ts", import.meta.url), "utf8");
    assert.doesNotMatch(code, /^\s*import\s+(?!type\b)/m);
    assert.doesNotMatch(code, /^\s*export\s+(\*|\{[^}]*\})[^;\n]*\bfrom\b/m);
  });
});

describe("実技の自己採点履歴", () => {
  let data, writes;
  const main = () => JSON.parse(data.get(KEY));
  const seed = (fields) => data.set(KEY, JSON.stringify({ schemaVersion: 2, categories: {}, ...fields }));

  beforeEach(() => {
    mock.timers.reset();
    mock.timers.enable({ apis: ["Date"], now: Date.parse(NOW) });
    data = new Map();
    writes = [];
    globalThis.window = globalThis;
    globalThis.localStorage = {
      getItem: (key) => data.get(key) ?? null,
      setItem(key, value) {
        writes.push(key);
        data.set(key, String(value));
      },
      removeItem: (key) => data.delete(key),
    };
  });
  afterEach(() => {
    mock.timers.reset();
    delete globalThis.window;
    delete globalThis.localStorage;
  });

  it("未保存は空で、読み取りは書き込まない", () => {
    assert.deepEqual(P.getPracticalAttempts("a"), []);
    assert.deepEqual(P.getPracticalAttempts("constructor"), []);
    assert.deepEqual(P.getAllPracticalAttempts(), {});
    assert.deepEqual(writes, []);
  });

  it("日時と JST の学習日を記録する", () => {
    assert.deepEqual(P.savePracticalAttempt("a", answer()), ok);
    assert.deepEqual(P.getPracticalAttempts("a"), [{ ...answer(), date: NOW }]);
    assert.deepEqual(P.getStudyDays(), [TODAY]);
    assert.equal(main().schemaVersion, 2);
  });

  it("事例ごとに直近3件を古い順で保持する", () => {
    for (let i = 0; i < 5; i++) P.savePracticalAttempt("a", answer({ answerText: `回${i}` }));
    P.savePracticalAttempt("b", answer({ answerText: "別事例" }));
    assert.deepEqual(P.getPracticalAttempts("a").map((x) => x.answerText), ["回2", "回3", "回4"]);
    assert.deepEqual(Object.keys(P.getAllPracticalAttempts()), ["a", "b"]);
    assert.equal(P.getPracticalAttempts("b").length, 1);
  });

  it("組み込みプロパティ名の id も独立して保存する", () => {
    for (const id of ["__proto__", "constructor"]) {
      assert.deepEqual(P.savePracticalAttempt(id, answer({ answerText: id })), ok);
      assert.equal(P.getPracticalAttempts(id)[0].answerText, id);
    }
  });

  it("呼び出し側の余分な項目や date は保存しない", () => {
    P.savePracticalAttempt("a", { ...answer(), date: "1999-01-01", extra: 1 });
    assert.deepEqual(P.getPracticalAttempts("a"), [{ ...answer(), date: NOW }]);
  });

  it("不正な引数は書き込まない", () => {
    for (const [id, value] of [
      ["", answer()],
      [" ", answer()],
      ["a", answer({ answerText: null })],
      ["a", answer({ checkedIndices: [-1] })],
      ["a", answer({ checkedIndices: "0" })],
      ["a", answer({ score: 6 })],
      ["a", answer({ score: NaN })],
      ["a", answer({ total: 1.5 })],
    ]) {
      assert.deepEqual(P.savePracticalAttempt(id, value), fail("invalid-argument"));
    }
    assert.deepEqual(writes, []);
  });

  it("疎配列・重複・範囲外の checkedIndices は拒否し、進捗を壊さない", () => {
    seed({});
    const raw = data.get(KEY);
    for (const value of [
      answer({ checkedIndices: Array(1), score: 1 }),
      answer({ checkedIndices: Array(1), score: 0 }),
      answer({ checkedIndices: [0, , 2], score: 3 }),      answer({ checkedIndices: [1, 1] }),
      answer({ checkedIndices: [0, 5] }),
      answer({ checkedIndices: [0, undefined] }),
    ]) {
      assert.deepEqual(P.savePracticalAttempt("a", value), fail("invalid-argument"));
    }
    assert.equal(data.get(KEY), raw);
    assert.equal(P.getProgressStatus(), "ok");
    assert.deepEqual(writes, []);
  });

  it("score がチェック数と一致しない記録は保存も復元もしない", () => {
    seed({});
    const raw = data.get(KEY);
    for (const over of [
      { checkedIndices: [], score: 5 },
      { checkedIndices: [0, 2], score: 1 },
    ]) {
      assert.deepEqual(P.savePracticalAttempt("a", answer(over)), fail("invalid-argument"));
      const imported = JSON.stringify({
        schemaVersion: 2,
        categories: {},
        practicalAttempts: { a: [{ ...answer(over), date: NOW }] },
      });
      assert.deepEqual(P.importProgressJson(imported), fail("invalid-shape"));
    }
    assert.equal(data.get(KEY), raw);
    assert.deepEqual(writes, []);
  });

  it("checkedIndices は昇順の配列にして保存し、呼び出し側の配列は変えない", () => {
    const checkedIndices = [4, 0, 2];
    assert.deepEqual(P.savePracticalAttempt("a", answer({ checkedIndices, score: 3 })), ok);
    assert.deepEqual(P.getPracticalAttempts("a")[0].checkedIndices, [0, 2, 4]);
    assert.deepEqual(checkedIndices, [4, 0, 2]);
  });

  it("壊れた practicalAttempts は上書きも復元もしない", () => {
    for (const practicalAttempts of [
      [], "x", { a: {} }, { a: [null] },
      { a: [{ ...answer(), date: 1 }] },
      { a: [{ ...answer({ checkedIndices: [0.5] }), date: NOW }] },
      { a: [{ ...answer({ score: "2" }), date: NOW }] },
    ]) {
      seed({ practicalAttempts });
      const raw = data.get(KEY);
      assert.equal(P.getProgressStatus(), "corrupt", raw);
      assert.deepEqual(P.savePracticalAttempt("a", answer()), fail("corrupt"));
      assert.deepEqual(P.getAllPracticalAttempts(), {});
      assert.deepEqual(P.importProgressJson(raw), fail("invalid-shape"));
      assert.equal(data.get(KEY), raw);
    }
    assert.deepEqual(writes, []);
  });

  it("未知フィールドを保持し、書き出し・復元を往復できる", () => {
    const future = { list: [1, "値"] };
    seed({ future, practicalAttempts: { old: [{ ...answer(), date: NOW, memo: "将来の項目" }] } });
    P.savePracticalAttempt("a", answer());
    const before = main();
    assert.deepEqual(before.future, future);
    assert.equal(before.practicalAttempts.old[0].memo, "将来の項目");
    const { json } = P.exportProgressJson();
    P.resetAllProgress();
    assert.deepEqual(P.importProgressJson(json), { ok: true, migratedFromV1: false });
    assert.deepEqual(main(), before);
  });

  it("v1 データは退避してから保存する", () => {
    const raw = JSON.stringify({ categories: {}, userName: "test" });
    data.set(KEY, raw);
    assert.deepEqual(P.savePracticalAttempt("a", answer()), ok);
    assert.equal(data.get(P.PROGRESS_V1_BACKUP_KEY), raw);
    assert.equal(main().userName, "test");
  });

  it("保存の失敗理由を返し、主キーを変えない", () => {
    seed({});
    const raw = data.get(KEY);
    localStorage.setItem = () => {
      throw new DOMException("q", "QuotaExceededError");
    };
    assert.deepEqual(P.savePracticalAttempt("a", answer()), fail("quota"));
    assert.equal(data.get(KEY), raw);
  });
});
