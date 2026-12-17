// Phase 1A 受け入れテスト（K群）。SPEC §5.12 の ID と 1 対 1 で対応する。
// 実行: node --test tests/acceptance/phase1a.exam-defs.test.mjs
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
// 名前付き import にすると未実装の export で全件がリンクエラーになるため namespace import にする。
import * as D from "../../src/lib/past-exam-data.ts";

const source = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");
const PAST_EXAM_PAGE = "src/app/past-exam/page.tsx";
const DASHBOARD_PAGE = "src/app/dashboard/page.tsx";

const EXPECTED_IDS = [
  "g2-official-1",
  "g2-official-2",
  "g2-official-3",
  "g1-official-1",
  "g1-official-2",
  "g1-official-3",
];

const EXPECTED_SUBTITLES = [
  "基礎〜標準バランス構成",
  "実戦力強化セット",
  "直前総仕上げセット",
  "リーダー基礎〜応用",
  "解析・計算重視セット",
  "本試験直前ファイナル",
];

describe("K: 予想模試定義の一本化", () => {
  it("K-01 past-exam-data.ts が定義と 3 関数を export する", () => {
    assert.ok(Array.isArray(D.OFFICIAL_EXAMS), "OFFICIAL_EXAMS");
    for (const name of ["officialExamId", "getOfficialExam", "getOfficialExams"]) {
      assert.equal(typeof D[name], "function", name);
    }
  });

  it("K-02 EXAM_SETS と getExamSet は export されていない", () => {
    assert.equal("EXAM_SETS" in D, false);
    assert.equal("getExamSet" in D, false);
  });

  it("K-03 OFFICIAL_EXAMS は 6 件で順序が固定", () => {
    assert.deepEqual(
      D.OFFICIAL_EXAMS.map((e) => e.id),
      EXPECTED_IDS
    );
  });

  it("K-04 id は officialExamId と一致し一意", () => {
    assert.equal(D.OFFICIAL_EXAMS.length, 6);
    for (const exam of D.OFFICIAL_EXAMS) {
      assert.equal(exam.id, D.officialExamId(exam.grade, exam.setIndex), exam.id);
    }
    assert.equal(new Set(D.OFFICIAL_EXAMS.map((e) => e.id)).size, 6);
  });

  it("K-05 grade × setIndex の全組合せが 1 回ずつ現れる", () => {
    const actual = D.OFFICIAL_EXAMS.map((e) => `${e.grade}:${e.setIndex}`).sort();
    const expected = ["2", "1"].flatMap((g) => [1, 2, 3].map((i) => `${g}:${i}`)).sort();
    assert.deepEqual(actual, expected);
  });

  it("K-06 title の書式", () => {
    assert.equal(D.OFFICIAL_EXAMS.length, 6);
    for (const exam of D.OFFICIAL_EXAMS) {
      assert.equal(exam.title, `${exam.grade}級 予想模擬試験 第${exam.setIndex}回`, exam.id);
    }
  });

  it("K-07 subtitle は順に一致し、description は非空文字列", () => {
    assert.deepEqual(
      D.OFFICIAL_EXAMS.map((e) => e.subtitle),
      EXPECTED_SUBTITLES
    );
    for (const exam of D.OFFICIAL_EXAMS) {
      assert.equal(typeof exam.description, "string", exam.id);
      assert.notEqual(exam.description.trim(), "", exam.id);
    }
  });

  it("K-08 getOfficialExam の検索", () => {
    const meta = D.getOfficialExam("g1-official-2");
    assert.equal(meta?.id, "g1-official-2");
    assert.equal(meta.grade, "1");
    assert.equal(meta.setIndex, 2);
    for (const id of ["g2-mock-1", "", "g3-official-1"]) {
      assert.equal(D.getOfficialExam(id), null, JSON.stringify(id));
    }
  });

  it("K-09 getOfficialExams の絞り込み", () => {
    const grade2 = D.getOfficialExams("2");
    assert.deepEqual(
      grade2.map((e) => [e.grade, e.setIndex]),
      [
        ["2", 1],
        ["2", 2],
        ["2", 3],
      ]
    );
    assert.deepEqual(
      D.getOfficialExams().map((e) => e.id),
      EXPECTED_IDS
    );
  });

  it("K-10 戻り配列を変更しても OFFICIAL_EXAMS は変わらない", () => {
    for (const grade of [undefined, "2"]) {
      const list = D.getOfficialExams(grade);
      assert.notEqual(list, D.OFFICIAL_EXAMS);
      list.reverse();
      list.pop();
      list.push({ id: "x" });
      assert.deepEqual(
        D.OFFICIAL_EXAMS.map((e) => e.id),
        EXPECTED_IDS
      );
    }
  });

  it("K-11 past-exam ページは共有定義を import する", () => {
    const page = source(PAST_EXAM_PAGE);
    assert.doesNotMatch(page, /\bconst\s+OFFICIAL_EXAMS\b/);
    assert.doesNotMatch(page, /\binterface\s+OfficialExamMeta\b/);
    assert.match(page, /\bimport\b[^;]*?\bfrom\s+["']@\/lib\/past-exam-data["']/);
  });

  it("K-12 dashboard ページは共有定義を参照する", () => {
    const page = source(DASHBOARD_PAGE);
    assert.doesNotMatch(page, /\bEXAM_SETS\b/);
    assert.match(page, /\b(OFFICIAL_EXAMS|getOfficialExams)\b/);
  });

  it("K-13 2 ページに模試 ID のリテラルがない", () => {
    for (const path of [PAST_EXAM_PAGE, DASHBOARD_PAGE]) {
      const page = source(path);
      for (const literal of ["g2-official-", "g1-official-"]) {
        assert.equal(page.includes(literal), false, `${path} に ${literal}`);
      }
    }
  });

  it("K-14 progress.ts と past-exam-data.ts は実行時 import を持たない", () => {
    for (const path of ["src/lib/progress.ts", "src/lib/past-exam-data.ts"]) {
      const code = source(path)
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/^\s*\/\/.*$/gm, "");
      for (const [statement] of code.matchAll(/^[ \t]*import\b(?!\s*[(.]).*$/gm)) {
        assert.match(statement, /^\s*import\s+type\b/, `${path}: ${statement.trim()}`);
      }
      // 再 export も実行時 import になる（T1）
      assert.doesNotMatch(code, /^[ \t]*export\s+(\*|\{[^}]*\})[^;\n]*\bfrom\s+["']/m, path);
    }
  });

  it("K-15 toLocaleDateString はすべて Asia/Tokyo を指定する", () => {
    const page = source(DASHBOARD_PAGE);
    const calls = page.match(/toLocaleDateString\(/g) ?? [];
    const zones = page.match(/timeZone:\s*["']Asia\/Tokyo["']/g) ?? [];
    assert.equal(zones.length, calls.length);
  });
});
