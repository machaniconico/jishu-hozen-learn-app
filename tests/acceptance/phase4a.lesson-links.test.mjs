// Phase 4-A 受け入れテスト: 問題バンク ⇔ 講義の双方向リンク。
// 実行: node --test tests/acceptance/phase4a.lesson-links.test.mjs
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

// 対象モジュールは tsconfig の "@/*" を実行時 import に使うため、Node 側で src/ に解決する。
const SRC = new URL("../../src/", import.meta.url);
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/")) {
      return { url: new URL(`${specifier.slice(2)}.ts`, SRC).href, shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
});

const M = await import("@/lib/lesson-question-map");
const { ALL_LESSONS } = await import("@/lib/lessons-data");
const { QUESTION_BANK, getQuestionById, shuffleQuestionOptions } = await import(
  "@/lib/question-bank"
);

const lessonIdOf = (questionId) => {
  const q = getQuestionById(questionId);
  assert.ok(q, `問題 ${questionId} が存在しない`);
  return M.getLessonForQuestion(q)?.id;
};

describe("問題 → 講義", () => {
  it("全613問が同じ級・同じ科目の講義に解決される", () => {
    assert.equal(QUESTION_BANK.length, 613);
    for (const q of QUESTION_BANK) {
      const lesson = M.getLessonForQuestion(q);
      assert.ok(lesson, q.id);
      assert.equal(lesson.grade, q.grade, q.id);
      assert.equal(lesson.category, q.category, q.id);
    }
  });

  it("同じ問題は選択肢をシャッフルしても同じ講義になる", () => {
    for (const q of QUESTION_BANK) {
      const first = M.getLessonForQuestion(q);
      assert.equal(M.getLessonForQuestion(shuffleQuestionOptions(q)), first, q.id);
    }
  });

  // [分野, 問題id, 期待する講義id]
  const CASES = [
    ["5S", "seisan-2-005", "5s"],
    ["ハインリッヒ", "seisan-2-009", "anzen-eisei"],
    ["安全(1級)", "seisan-1-007", "risk-assessment"],
    ["7大ロス", "loss-2-001", "7-losses"],
    ["OEE 定義", "loss-2-013", "oee"],
    ["OEE 計算(2級)", "loss-2-019", "g2-oee-calc-drill"],
    ["OEE(1級)", "loss-1-011", "teep-bottleneck"],
    ["7ステップ", "jishu-2-004", "7-steps"],
    ["第6ステップ(1級)", "g1-jishu-b04", "g1-step6-7"],
    ["第5ステップ(1級)", "jishu-1-003", "step4-5"],
    ["ステップ診断(1級)", "g1-jishu-b06", "g1-step-diagnosis"],
    ["なぜなぜ分析", "kaizen-2-001", "naze-naze"],
    ["QC七つ道具", "kaizen-2-011", "qc-7-tools"],
    ["新QC七つ道具(1級)", "g1-kaizen-b04", "g1-new-qc-7-tools"],
    ["PM分析", "g1-kaizen-b01", "pm-analysis"],
    ["潤滑", "setsubi-2-014", "junkatu"],
    ["ベアリング", "setsubi-2-007", "g2-bearings"],
    ["油圧", "setsubi-2-024", "g2-hydraulics"],
    ["空気圧", "setsubi-2-021", "g2-pneumatics"],
    ["電気", "setsubi-2-029", "denki-kiso"],
    ["PLC", "g1-setsubi-b10", "plc-sequence"],
    ["電動機(1級)", "g1-setsubi-b01", "g1-motor-inverter-safety"],
    ["MTBF/MTTR(1級)", "loss-1-004", "g1-availability-mtbf"],
  ];
  for (const [field, questionId, expected] of CASES) {
    it(`${field}: ${questionId} → ${expected}`, () => {
      assert.equal(lessonIdOf(questionId), expected);
    });
  }

  const synthetic = (question, topic) => ({
    id: "synthetic",
    grade: "2",
    category: "setsubi-hozen",
    topic,
    question,
    explanation: "",
  });

  it("対応表にない topic は講義の見出し・要点との照合で解決する", () => {
    const q = synthetic("パスカルの原理を使う油圧装置はどれか。", "未登録");
    assert.equal(M.getLessonForQuestion(q)?.id, "g2-hydraulics");
  });

  it("手がかりがなければ同級・同科目の第1講になる", () => {
    const lesson = M.getLessonForQuestion(synthetic("xyz", undefined));
    assert.equal(lesson?.order, 1);
    assert.equal(lesson.grade, "2");
    assert.equal(lesson.category, "setsubi-hozen");
  });
});

describe("講義 → 問題", () => {
  it("逆引きの合計が問題バンクと一致し、重複も漏れもない", () => {
    const ids = ALL_LESSONS.flatMap((l) => M.getQuestionsForLesson(l.id).map((q) => q.id));
    assert.equal(ids.length, QUESTION_BANK.length);
    assert.equal(new Set(ids).size, QUESTION_BANK.length);
  });

  it("逆引きは順引きと一致し、件数関数も同じ値を返す", () => {
    for (const lesson of ALL_LESSONS) {
      const questions = M.getQuestionsForLesson(lesson.id);
      assert.equal(M.getQuestionCountForLesson(lesson.id), questions.length, lesson.id);
      for (const q of questions) assert.equal(M.getLessonForQuestion(q)?.id, lesson.id, q.id);
    }
  });

  it("全講義に関連問題が 1 問以上ある", () => {
    const empty = ALL_LESSONS.filter((l) => M.getQuestionCountForLesson(l.id) === 0);
    assert.deepEqual(empty.map((l) => l.id), []);
  });

  it("戻り配列を変更しても次の結果に影響しない", () => {
    const first = M.getQuestionsForLesson("5s");
    const size = first.length;
    first.length = 0;
    assert.equal(M.getQuestionsForLesson("5s").length, size);
  });

  it("存在しない lessonId は空配列・0 件", () => {
    for (const id of ["nonexistent", "", "constructor"]) {
      assert.deepEqual(M.getQuestionsForLesson(id), [], id);
      assert.equal(M.getQuestionCountForLesson(id), 0, id);
      assert.equal(M.getLessonById(id), null, id);
    }
  });

  it("getLessonHref の書式", () => {
    assert.equal(
      M.getLessonHref({ grade: "1", category: "jishu-hozen", id: "step2-3" }),
      "/learn/1/jishu-hozen/step2-3"
    );
  });
});
