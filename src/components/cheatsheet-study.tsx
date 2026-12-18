"use client";

import { useReducer, useRef, useState } from "react";
import { AnswerReveal } from "@/components/answer-reveal";
import { EyeOffIcon, PrinterIcon } from "@/components/icons";
import { useOnTargetGradeChange, useTargetGrade } from "@/lib/client-state";
import { CATEGORIES, type CategoryId, type Grade } from "@/lib/lessons-data";
import {
  CHEATSHEET_KINDS, filterCheatsheetItems, groupCheatsheetSections,
  printAnswer, updateReveals, type CheatsheetItem, type PrintMode,
} from "@/lib/cheatsheet-data";

const control = "min-h-11 rounded-lg border border-line bg-panel px-3 text-ink hover:border-muted cursor-pointer";
const select = control + " w-full block mt-1 text-base";
const printModes = { summary: "要点版", blank: "穴埋め版" };

export function CheatsheetStudy() {
  const gradeSelect = useRef<HTMLSelectElement>(null);
  const target = useTargetGrade();
  const [override, setOverride] = useState<Grade | "all">();
  useOnTargetGradeChange(() => setOverride(undefined));
  const grade = override ?? target ?? "all";
  const [category, setCategory] = useState<CategoryId | "all">("all");
  const [kind, setKind] = useState<CheatsheetItem["kind"] | "all">("all");
  const [revealed, dispatch] = useReducer(updateReveals, null);
  const [mode, setMode] = useState<PrintMode>("summary");
  const items = filterCheatsheetItems({ grade, category, kind });
  const groups = groupCheatsheetSections(items);
  const empty = items.length === 0;

  function reset() {
    gradeSelect.current?.focus();
    setOverride("all");
    setCategory("all");
    setKind("all");
  }

  return (
    <>
      <div className="print:hidden text-sm">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_2fr_1.5fr] font-semibold">
          <label>級
            <select ref={gradeSelect} className={select} value={grade} onChange={e => setOverride(e.target.value as Grade | "all")}>
              <option value="all">すべて</option>
              <option value="2">2級</option>
              <option value="1">1級</option>
            </select>
          </label>
          <label>科目
            <select className={select} value={category} onChange={e => setCategory(e.target.value as typeof category)}>
              <option value="all">すべて</option>
              {CATEGORIES.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
          <label>種類
            <select className={select} value={kind} onChange={e => setKind(e.target.value as typeof kind)}>
              <option value="all">すべて</option>
              {Object.entries(CHEATSHEET_KINDS).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </select>
          </label>
        </div>
        <div className="my-4 flex flex-wrap gap-3 justify-between border-y border-line py-3">
          <div className="flex flex-wrap gap-2 items-center">
            <button type="button" aria-pressed={revealed !== null}
              className={control + " inline-flex items-center gap-2 font-bold aria-pressed:border-danger aria-pressed:text-danger"}
              onClick={() => dispatch({ type: "toggleSheet" })}>
              <EyeOffIcon /> 赤シート {revealed ? "ON" : "OFF"}
            </button>
            {revealed && !empty && <>
              <button type="button" className={control} onClick={() => dispatch({ type: "showAll", items })}>すべて開示</button>
              <button type="button" className={control} onClick={() => dispatch({ type: "hideAll" })}>すべて隠す</button>
            </>}
          </div>
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <select aria-label="印刷形式" className={control + " min-w-0 max-w-full text-base"} value={mode}
              onChange={e => setMode(e.target.value as PrintMode)}>
              <option value="summary">要点版（答えあり）</option>
              <option value="blank">穴埋め版（空欄）</option>
            </select>
            <button type="button" disabled={empty} onClick={() => window.print()}
              className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg bg-primary px-3 font-bold text-on-primary hover:bg-primary-hover disabled:bg-raised disabled:text-muted enabled:cursor-pointer">
              <PrinterIcon /> 印刷
            </button>
          </div>
        </div>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-x-2">
          <p role="status" className="leading-relaxed">
            <strong>{items.length}件</strong>・{groups.length}セクション
            {empty && <span className="block">選んだ級・科目・種類の組み合わせに該当する項目がありません。</span>}
          </p>
          {(grade !== "all" || category !== "all" || kind !== "all") &&
            <button type="button" className="min-h-11 text-info hover:underline cursor-pointer" onClick={reset}>絞り込みを解除</button>}
        </div>
      </div>
      <p className="hidden print:block">{printModes[mode]}　{grade === "all" ? "全級" : grade + "級"}　{items.length}件</p>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start print:block">
        {groups.map(group => (
          <section key={group.sectionId} className="min-w-0 rounded-xl border border-line bg-panel px-4 print:px-0">
            <h2 className="py-3 text-lg font-bold border-b border-line">{group.sectionTitle}</h2>
            <dl className="divide-y divide-line">
              {group.items.map(item => (
                <div key={item.itemId} className="py-3 leading-relaxed wrap-anywhere">
                  <dt className="font-bold">{item.prompt}</dt>
                  <dd className="mt-1 whitespace-pre-line text-gray-300 print:hidden">
                    <AnswerReveal active={revealed !== null} expanded={revealed?.has(item.itemId)}
                      prompt={item.prompt} onToggle={() => dispatch({ type: "toggle", id: item.itemId })}>
                      {item.answer}
                      {item.note && <span className="block mt-1 text-sm text-muted">{item.note}</span>}
                    </AnswerReveal>
                  </dd>
                  <dd className="hidden print:block whitespace-pre-line" aria-hidden="true">
                    {printAnswer(item, mode) || <span className="answer-blank" style={{ height: item.answer.split("\n").length * 7 + "mm" }} />}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </>
  );
}
