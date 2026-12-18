"use client";

import { createContext, useContext, useState } from "react";
import { AnswerReveal } from "@/components/answer-reveal";
import type { LessonSection } from "@/lib/lessons-data";
import { LessonDiagram } from "@/components/lesson-diagrams";
import { CalculatorIcon, CheckIcon } from "@/components/icons";

const RedSheet = createContext(false);

function RedMask({ children }: { children: React.ReactNode }) {
  const active = useContext(RedSheet);
  return (
    <>
      <AnswerReveal active={active}>{children}</AnswerReveal>
      {active && <span className="hidden print:inline" aria-hidden="true">{children}</span>}
    </>
  );
}

/** Highlights inline 『...』 or **...** phrases for textbook readability & red-sheet memorization */
function RichText({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return (
    <>
      {parts.map((part, i) => {
        if (part.startsWith("**") && part.endsWith("**")) {
          return (
            <strong key={i} className="font-bold text-amber-300">
              <RedMask>{part.slice(2, -2)}</RedMask>
            </strong>
          );
        }
        return <span key={i}>{part}</span>;
      })}
    </>
  );
}

export function LessonRenderer({
  sections,
  redSheet = false,
}: {
  sections: LessonSection[];
  redSheet?: boolean;
}) {
  return (
    <RedSheet value={redSheet}>
      <div className="space-y-8">
        {sections.map((section, idx) => (
          <SectionView key={idx} idx={idx} section={section} />
        ))}
      </div>
    </RedSheet>
  );
}

function SectionView({ section, idx }: { section: LessonSection; idx: number }) {
  const anchorId = `sec-${idx}`;

  switch (section.type) {
    case "paragraph":
      return (
        <section id={anchorId} className="space-y-3.5 scroll-mt-24">
          {section.heading && (
            <h2 className="text-xl font-bold text-ink border-l-4 border-amber-500 pl-3.5 py-0.5">
              {section.heading}
            </h2>
          )}
          {section.text?.split("\n\n").map((para, i) => (
            <p key={i} className="text-ink leading-[1.85] text-base">
              <RichText text={para} />
            </p>
          ))}
        </section>
      );

    case "bullets":
      return (
        <section id={anchorId} className="space-y-3 p-5 sm:p-6 rounded-2xl bg-panel border border-line scroll-mt-24">
          {section.heading && (
            <h3 className="text-base font-bold text-amber-400">{section.heading}</h3>
          )}
          {section.text && (
            <p className="text-ink text-sm leading-relaxed">
              <RichText text={section.text} />
            </p>
          )}
          <ul className="space-y-2.5">
            {section.items?.map((item, i) => (
              <li key={i} className="flex items-start gap-2.5 text-base text-ink leading-relaxed">
                <span className="text-amber-500 mt-1.5 text-xs shrink-0">●</span>
                <span><RichText text={item} /></span>
              </li>
            ))}
          </ul>
        </section>
      );

    case "numbered":
      return (
        <section id={anchorId} className="space-y-3 p-5 sm:p-6 rounded-2xl bg-panel border border-line scroll-mt-24">
          {section.heading && (
            <h3 className="text-base font-bold text-amber-400">{section.heading}</h3>
          )}
          {section.text && (
            <p className="text-ink text-sm leading-relaxed">
              <RichText text={section.text} />
            </p>
          )}
          <ol className="space-y-3">
            {section.items?.map((item, i) => (
              <li key={i} className="flex items-start gap-3 text-base text-ink leading-relaxed">
                <span className="flex-shrink-0 w-6 h-6 rounded-full bg-amber-500/20 border border-amber-500/40 text-amber-400 text-xs font-bold flex items-center justify-center mt-0.5">
                  {i + 1}
                </span>
                <span><RichText text={item} /></span>
              </li>
            ))}
          </ol>
        </section>
      );

    case "note":
      return (
        <section id={anchorId} className="p-5 rounded-2xl bg-amber-500/10 border border-amber-500/25 border-l-4 border-l-amber-500 scroll-mt-24">
          {section.heading && (
            <p className="font-bold text-amber-400 mb-2 flex items-center gap-2 text-sm">
              <svg className="w-5 h-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              {section.heading}
            </p>
          )}
          <p className="text-ink text-sm leading-[1.8] whitespace-pre-wrap">
            {section.text && <RichText text={section.text} />}
          </p>
        </section>
      );

    case "warning":
      return (
        <section id={anchorId} className="p-5 rounded-2xl bg-red-500/10 border border-red-500/25 border-l-4 border-l-red-500 scroll-mt-24">
          <p className="font-bold text-red-400 mb-2 flex items-center gap-2 text-sm">
            <svg className="w-5 h-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
            {section.heading ?? "安全・重要注意"}
          </p>
          <p className="text-ink text-sm leading-[1.8] whitespace-pre-wrap">
            {section.text && <RichText text={section.text} />}
          </p>
        </section>
      );

    case "examTip":
      return (
        <section id={anchorId} className="p-5 sm:p-6 rounded-2xl bg-orange-500/10 border border-orange-500/35 scroll-mt-24">
          <div className="flex items-center gap-2 mb-2.5">
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-orange-500 text-gray-950">
              試験のツボ
            </span>
            <h3 className="font-bold text-orange-400 text-sm">
              {section.heading ?? "本試験で狙われるポイント・ひっかけ対策"}
            </h3>
          </div>
          {section.text && (
            <p className="text-ink text-sm leading-[1.8] whitespace-pre-wrap mb-2.5">
              <RichText text={section.text} />
            </p>
          )}
          {section.items && section.items.length > 0 && (
            <ul className="space-y-1.5">
              {section.items.map((it, i) => (
                <li key={i} className="flex items-start gap-2 text-sm text-ink leading-relaxed">
                  <span className="text-orange-400 font-bold shrink-0">▶</span>
                  <span><RichText text={it} /></span>
                </li>
              ))}
            </ul>
          )}
        </section>
      );

    case "definitions":
      return (
        <section id={anchorId} className="space-y-3 scroll-mt-24">
          {section.heading && (
            <h3 className="text-lg font-bold text-ink border-l-4 border-amber-500 pl-3">
              {section.heading}
            </h3>
          )}
          <dl className="grid gap-3 sm:grid-cols-2">
            {section.definitions?.map((d, i) => (
              <div key={i} className="p-4 rounded-xl bg-panel border border-line">
                <dt className="text-amber-400 font-bold text-sm mb-1.5">
                  <RedMask>{d.term}</RedMask>
                </dt>
                <dd className="text-ink text-sm leading-relaxed">
                  <RichText text={d.def} />
                </dd>
              </div>
            ))}
          </dl>
        </section>
      );

    case "table":
      return (
        <section id={anchorId} className="space-y-3 overflow-x-auto scroll-mt-24">
          {section.heading && (
            <h3 className="text-lg font-bold text-ink border-l-4 border-amber-500 pl-3">
              {section.heading}
            </h3>
          )}
          <div className="rounded-xl border border-line overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-raised">
                  {section.table?.headers.map((h, i) => (
                    <th key={i} className="px-4 py-2.5 text-left text-amber-400 font-bold border-b border-line">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {section.table?.rows.map((row, i) => (
                  <tr key={i} className="border-b border-line last:border-b-0 bg-panel">
                    {row.map((cell, j) => (
                      <td key={j} className={`px-4 py-2.5 align-top leading-relaxed ${j === 0 ? "font-semibold text-ink" : "text-ink"}`}>
                        <RichText text={cell} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      );

    case "formula":
      return (
        <section id={anchorId} className="p-5 sm:p-6 rounded-2xl bg-panel border border-amber-500/40 scroll-mt-24">
          {section.heading && (
            <p className="text-amber-400 font-bold text-sm mb-2.5 flex items-center gap-1.5">
              <CalculatorIcon className="w-4 h-4" /> {section.heading}
            </p>
          )}
          <pre className="text-amber-200 font-mono text-sm leading-loose whitespace-pre-wrap bg-surface p-4 rounded-xl border border-line">
            {section.text}
          </pre>
        </section>
      );

    case "diagram":
      return section.diagramId ? (
        <section id={anchorId} className="scroll-mt-24">
          <LessonDiagram id={section.diagramId} caption={section.caption} />
        </section>
      ) : null;

    case "example":
      return section.example ? (
        <ExampleBox anchorId={anchorId} heading={section.heading} example={section.example} />
      ) : null;

    case "caseStudy":
      return section.caseStudy ? (
        <section id={anchorId} className="rounded-2xl border border-blue-500/30 bg-blue-500/[0.06] p-5 sm:p-6 space-y-3 scroll-mt-24">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-500/20 text-blue-300 border border-blue-500/40">
              現場ケーススタディ
            </span>
            {section.heading && (
              <h3 className="font-bold text-ink text-sm sm:text-base">{section.heading}</h3>
            )}
          </div>
          <div className="grid sm:grid-cols-2 gap-3 text-sm">
            <div className="p-3.5 rounded-xl bg-panel border border-line">
              <p className="text-xs font-bold text-blue-400 mb-1">① 現場の状況・異常兆候</p>
              <p className="text-ink leading-relaxed">{section.caseStudy.situation}</p>
            </div>
            <div className="p-3.5 rounded-xl bg-panel border border-line">
              <p className="text-xs font-bold text-amber-400 mb-1">② 原因の究明</p>
              <p className="text-ink leading-relaxed">{section.caseStudy.cause}</p>
            </div>
            <div className="p-3.5 rounded-xl bg-panel border border-line">
              <p className="text-xs font-bold text-orange-400 mb-1">③ 実施した対策・改善</p>
              <p className="text-ink leading-relaxed">{section.caseStudy.action}</p>
            </div>
            <div className="p-3.5 rounded-xl bg-panel border border-line">
              <p className="text-xs font-bold text-green-400 mb-1">④ 得られた効果・歯止め</p>
              <p className="text-ink leading-relaxed">{section.caseStudy.result}</p>
            </div>
          </div>
        </section>
      ) : null;

    case "checklist":
      return (
        <section id={anchorId} className="rounded-2xl border border-emerald-500/30 bg-emerald-500/[0.06] p-5 sm:p-6 space-y-3 scroll-mt-24">
          <h3 className="font-bold text-emerald-400 text-sm flex items-center gap-2">
            <CheckIcon className="w-4 h-4" /> {section.heading ?? "この章の重要チェックリスト"}
          </h3>
          <ul className="space-y-2">
            {section.items?.map((item, i) => (
              <li key={i} className="flex items-start gap-2.5 text-sm text-ink leading-relaxed">
                <span className="text-emerald-400 mt-0.5 shrink-0">☑</span>
                <span><RichText text={item} /></span>
              </li>
            ))}
          </ul>
        </section>
      );

    default:
      return null;
  }
}

function ExampleBox({
  anchorId,
  heading,
  example,
}: {
  anchorId: string;
  heading?: string;
  example: { problem: string; steps: string[]; answer: string };
}) {
  const [open, setOpen] = useState(true);
  return (
    <section id={anchorId} className="rounded-2xl border border-amber-500/35 bg-panel overflow-hidden scroll-mt-24">
      <div className="px-5 py-3.5 bg-amber-500/15 border-b border-amber-500/25 flex items-center justify-between gap-2">
        <span className="font-bold text-amber-400 text-sm flex items-center gap-2">
          <span>✏️</span> {heading ?? "実戦例題"}
        </span>
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          className="min-h-11 min-w-11 text-xs font-semibold text-amber-300 hover:underline print:hidden"
        >
          {open ? "解き方を隠す" : "解き方を見る"}
        </button>
      </div>
      <div className="p-5 space-y-4">
        <p className="text-sm text-ink leading-relaxed font-medium whitespace-pre-wrap">
          {example.problem}
        </p>
        <div className={`space-y-3 pt-3 border-t border-line ${open ? "" : "hidden print:block"}`}>
          <p className="text-xs font-bold text-amber-400">【ステップ解法】</p>
          <ol className="space-y-2">
            {example.steps.map((st, i) => (
              <li key={i} className="flex items-start gap-2.5 text-sm text-ink leading-relaxed">
                <span className="shrink-0 w-5 h-5 rounded-full bg-raised text-amber-400 text-xs font-bold flex items-center justify-center mt-0.5">
                  {i + 1}
                </span>
                <span><RichText text={st} /></span>
              </li>
            ))}
          </ol>
          <div className="p-3 rounded-xl bg-green-500/10 border border-green-500/30 text-sm font-bold text-green-300">
            答え：<RedMask>{example.answer}</RedMask>
          </div>
        </div>
      </div>
    </section>
  );
}
