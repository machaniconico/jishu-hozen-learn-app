import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  CHEATSHEET_ITEMS as items, filterCheatsheetItems as filter,
  groupCheatsheetSections as group, printAnswer, updateReveals,
} from "../../src/lib/cheatsheet-data.ts";

describe("B-1 直前チートシートの収録範囲と絞り込み", () => {
  it("12セクション・67項目を元の順序で一度ずつ収録する", () => {
    const sections = group(filter());
    assert.deepEqual(sections.map(s => [s.sectionId, s.items.length]), [
      ["efficiency", 7], ["reliability", 7], ["numbers", 9], ["autonomous", 1],
      ["loss", 1], ["tpm", 1], ["tools", 9], ["analysis", 4],
      ["maintenance", 6], ["electric", 7], ["mechanical", 8], ["safety", 7],
    ]);
    assert.equal(items.length, 67);
    assert.equal(new Set(items.map(i => i.itemId)).size, 67);
    assert.deepEqual(sections.flatMap(s => s.items), items);
    for (const s of sections) {
      for (const i of s.items) {
        assert.equal(i.sectionTitle, s.sectionTitle);
        assert.equal(i.sectionId, s.sectionId);
        assert.ok(i.itemId && i.sectionTitle && i.prompt.trim() && i.answer.trim());
      }
    }
    const text = items.map(i => printAnswer(i, "summary")).join("\n");
    for (const phrase of ["平均故障間隔", "平均修復時間", "冗長で向上", "自主管理の徹底",
      "清掃は点検なり", "16大ロス＝設備8", "1971年 JIPM", "─| |─", "─|/|─"]) {
      assert.ok(text.includes(phrase), phrase);
    }
  });

  it("全級、2級＋共通、1級＋共通を区別する", () => {
    assert.deepEqual(filter({ grade: "all", category: "all", kind: "all" }), items);
    assert.deepEqual(new Set(items.map(i => i.grade)), new Set(["common", "2", "1"]));
    for (const grade of ["2", "1"]) {
      assert.deepEqual(filter({ grade }), items.filter(i => i.grade === grade || i.grade === "common"));
    }
  });

  it("全科目・全種類の交差と0件を扱う", () => {
    for (const category of ["seisan-kihon", "loss-efficiency", "jishu-hozen", "kaizen-kaiseki", "setsubi-hozen"]) {
      assert.ok(filter({ category }).length);
      for (const kind of ["formula", "number", "steps", "compare"]) {
        assert.ok(filter({ kind }).length);
        const expected = items.filter(i => i.category === category && i.kind === kind && i.grade !== "1");
        assert.deepEqual(filter({ grade: "2", category, kind }), expected);
      }
    }
    const empty = filter({ category: "jishu-hozen", kind: "formula" });
    assert.equal(empty.length, 0);
    assert.deepEqual(group(empty), []);
  });
});

describe("B-2 赤シート", () => {
  it("個別・一括操作と解除後の再開で開示状態が混ざらない", () => {
    const sheet = { type: "toggleSheet" };
    const toggle = { type: "toggle", id: items[0].itemId };
    const hidden = updateReveals(null, sheet);
    const one = updateReveals(hidden, toggle);
    assert.equal(hidden.size, 0);
    assert.deepEqual([...one], [toggle.id]);
    assert.deepEqual(updateReveals(one, toggle), hidden);
    const visible = filter({ kind: "number" });
    const all = updateReveals(one, { type: "showAll", items: visible });
    assert.deepEqual([...all], visible.map(i => i.itemId));
    assert.deepEqual(updateReveals(all, { type: "hideAll" }), hidden);
    const off = updateReveals(all, sheet);
    assert.equal(off, null);
    assert.deepEqual(updateReveals(off, sheet), hidden);
  });
});

describe("B-3 印刷形式", () => {
  it("穴埋めは補足も含めて空欄、要点に戻すと元の内容をすべて復元する", () => {
    const original = structuredClone(items);
    assert.ok(original.some(i => i.note));
    for (const item of items) {
      const expected = item.answer + (item.note ? "\n" + item.note : "");
      assert.equal(printAnswer(item, "summary"), expected);
      assert.equal(printAnswer(item, "blank"), "");
      assert.equal(printAnswer(item, "summary"), expected);
    }
    assert.deepEqual(items, original);
  });
});
