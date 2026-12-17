"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ExamRunner } from "@/components/exam-runner";
import { getWrongQuestionIds, getAnswerStat, type AnswerStat } from "@/lib/progress";
import { getQuestionsByIds, shuffle } from "@/lib/question-bank";
import type { BankQuestion } from "@/lib/exam-types";
import { CATEGORIES, type CategoryId, type Grade } from "@/lib/lessons-data";

const CAT_NAME: Record<string, string> = Object.fromEntries(
  CATEGORIES.map((c) => [c.id, `${c.icon} ${c.name}`])
);

const MAX_PER_RUN = 20;

type GradeFilter = Grade | "all";
type CategoryFilter = CategoryId | "all";

const GRADE_FILTERS: { id: GradeFilter; label: string }[] = [
  { id: "all", label: "すべて" },
  { id: "2", label: "2級" },
  { id: "1", label: "1級" },
];

function applyFilter(list: BankQuestion[], grade: GradeFilter, category: CategoryFilter) {
  return list.filter(
    (q) => (grade === "all" || q.grade === grade) && (category === "all" || q.category === category)
  );
}

const chipClass = (active: boolean) =>
  `px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
    active
      ? "bg-amber-500/20 border-amber-500 text-amber-300"
      : "bg-gray-800 border-gray-700 text-gray-400 hover:border-gray-600"
  }`;

function ReviewCard({ q, stat }: { q: BankQuestion; stat: AnswerStat | null }) {
  const [open, setOpen] = useState(false);
  const panelId = `review-answer-${q.id}`;
  return (
    <div className="rounded-xl border border-gray-800 bg-gray-900/60 p-4">
      <div className="flex flex-wrap items-center gap-2 mb-2 text-[11px]">
        <span
          className={`px-2 py-0.5 rounded font-bold ${
            q.grade === "2" ? "bg-green-500/15 text-green-300" : "bg-red-500/15 text-red-300"
          }`}
        >
          {q.grade}級
        </span>
        <span className="px-2 py-0.5 rounded bg-gray-800 text-gray-300">{CAT_NAME[q.category]}</span>
        {stat && (
          <span className="text-gray-400">
            正 {stat.correct} / 誤 {stat.wrong}
          </span>
        )}
      </div>
      <p className="text-sm text-gray-100 leading-relaxed mb-3 whitespace-pre-wrap">{q.question}</p>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={panelId}
        className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-gray-800 border border-gray-700 text-gray-300 hover:bg-gray-700"
      >
        {open ? "解答・解説を閉じる ▲" : "解答・解説を見る ▼"}
      </button>
      <div id={panelId} hidden={!open}>
        {open && (
          <div className="mt-3">
            <div className="space-y-1 mb-2.5">
              {q.options.map((opt, oi) => (
                <p
                  key={oi}
                  className={`text-xs ${oi === q.answer ? "text-green-300 font-semibold" : "text-gray-400"}`}
                >
                  <span className="font-mono mr-1.5">{String.fromCharCode(65 + oi)}.</span>
                  {opt}
                  {oi === q.answer && <span className="ml-2 text-green-500">✓ 正解</span>}
                </p>
              ))}
            </div>
            <p className="text-xs text-gray-400 leading-relaxed bg-gray-950/60 rounded-lg p-2.5 border border-gray-800">
              <span className="font-semibold text-gray-300">解説：</span>
              {q.explanation}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

export default function ReviewPage() {
  const [ready, setReady] = useState(false);
  const [questions, setQuestions] = useState<BankQuestion[]>([]);
  const [run, setRun] = useState<BankQuestion[] | null>(null);
  const [gradeFilter, setGradeFilter] = useState<GradeFilter>("all");
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>("all");
  // 同じ並びになっても「もう一度」で ExamRunner を作り直すための通し番号
  const runSeq = useRef(0);

  const load = () => {
    const list = getQuestionsByIds(getWrongQuestionIds());
    setQuestions(list);
    return list;
  };

  useEffect(() => {
    load();
    setReady(true);
  }, []);

  const filtered = applyFilter(questions, gradeFilter, categoryFilter);

  const startRun = (source: BankQuestion[]) => {
    runSeq.current += 1;
    setRun(source.length > 0 ? shuffle(source).slice(0, MAX_PER_RUN) : null);
    window.scrollTo(0, 0);
  };

  if (run && run.length > 0) {
    return (
      <ExamRunner
        key={runSeq.current}
        questions={run}
        grade={run[0].grade}
        timeLimitSec={null}
        title={`復習テスト（${run.length}問）`}
        examId="review"
        recordResult={false}
        showSubjectBreakdown={false}
        onExit={() => {
          load();
          setRun(null);
          window.scrollTo(0, 0);
        }}
        onRestart={() => startRun(applyFilter(load(), gradeFilter, categoryFilter))}
      />
    );
  }

  if (!ready) {
    return <div className="max-w-2xl mx-auto px-4 py-10 text-gray-500">読み込み中…</div>;
  }

  const byCat: Record<string, BankQuestion[]> = {};
  for (const q of filtered) {
    (byCat[q.category] ??= []).push(q);
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-10">
      <h1 className="text-3xl font-extrabold text-amber-400 mb-2">復習リスト（間違えた問題）</h1>
      <p className="text-gray-400 text-sm mb-8">
        模試・クイズ・ドリルで間違えた問題が自動でたまります。正解を重ねるとリストから外れます。
      </p>

      {questions.length === 0 ? (
        <div className="rounded-2xl border border-gray-800 bg-gray-900 p-8 text-center">
          <p className="text-gray-300 mb-1">復習が必要な問題はありません 👍</p>
          <p className="text-gray-500 text-sm mb-5">
            まずは模試やクイズに挑戦しましょう。間違えるとここに記録されます。
          </p>
          <div className="flex flex-wrap gap-3 justify-center">
            <Link href="/exam" className="px-4 py-2.5 rounded-xl bg-amber-500 text-gray-950 font-bold text-sm hover:bg-amber-400">
              本番モードを受ける
            </Link>
            <Link href="/quiz" className="px-4 py-2.5 rounded-xl bg-gray-800 text-gray-200 font-semibold text-sm hover:bg-gray-700">
              ランダムクイズ
            </Link>
          </div>
        </div>
      ) : (
        <>
          <div className="space-y-2.5 mb-5">
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="級で絞り込む">
              <span className="text-xs text-gray-400 w-10">級</span>
              {GRADE_FILTERS.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setGradeFilter(g.id)}
                  aria-pressed={gradeFilter === g.id}
                  className={chipClass(gradeFilter === g.id)}
                >
                  {g.label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="科目で絞り込む">
              <span className="text-xs text-gray-400 w-10">科目</span>
              {[{ id: "all" as const, name: "すべて" }, ...CATEGORIES].map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCategoryFilter(c.id)}
                  aria-pressed={categoryFilter === c.id}
                  className={chipClass(categoryFilter === c.id)}
                >
                  {c.name}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-5 mb-8 flex items-center justify-between flex-wrap gap-3">
            <div>
              <p className="text-2xl font-extrabold text-gray-100">{filtered.length} 問</p>
              <p className="text-xs text-gray-400">
                復習待ち{filtered.length !== questions.length && `（全 ${questions.length} 問中）`}・最大 {MAX_PER_RUN} 問ずつ出題
              </p>
            </div>
            <button
              type="button"
              onClick={() => startRun(filtered)}
              disabled={filtered.length === 0}
              className="px-5 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:bg-gray-700 disabled:text-gray-500 disabled:cursor-not-allowed text-gray-950 font-bold text-sm"
            >
              復習テストを始める →
            </button>
          </div>

          {filtered.length === 0 && (
            <p className="text-sm text-gray-400 py-6 text-center">この条件に当てはまる復習問題はありません。</p>
          )}

          {CATEGORIES.filter((c) => byCat[c.id]?.length).map((c) => (
            <section key={c.id} className="mb-8">
              <h2 className="text-sm font-bold text-gray-300 mb-3">
                {CAT_NAME[c.id]} <span className="text-gray-600 font-normal">（{byCat[c.id].length}）</span>
              </h2>
              <div className="space-y-3">
                {byCat[c.id].map((q) => (
                  <ReviewCard key={q.id} q={q} stat={getAnswerStat(q.id)} />
                ))}
              </div>
            </section>
          ))}
        </>
      )}
    </div>
  );
}
