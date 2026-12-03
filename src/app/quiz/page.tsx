"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ExamRunner } from "@/components/exam-runner";
import {
  buildPracticeSet,
  getBankQuestions,
  getBankStats,
  type QuestionPriority,
} from "@/lib/question-bank";
import type { BankQuestion } from "@/lib/exam-types";
import { CATEGORIES, type Grade, type CategoryId } from "@/lib/lessons-data";
import { getAnswerLog } from "@/lib/progress";

const COUNTS = [5, 10, 20, 30] as const;

function QuizPageInner() {
  const searchParams = useSearchParams();
  const [grade, setGrade] = useState<Grade | "all">("all");
  const [category, setCategory] = useState<CategoryId | "all">("all");
  const [difficulty, setDifficulty] = useState<1 | 2 | 3 | "all">("all");
  const [priority, setPriority] = useState<QuestionPriority>("unseen");
  const [instantFeedback, setInstantFeedback] = useState(true);
  const [shuffleOpts, setShuffleOpts] = useState(true);
  const [count, setCount] = useState(10);
  const [run, setRun] = useState<BankQuestion[] | null>(null);

  useEffect(() => {
    const g = searchParams.get("grade");
    const c = searchParams.get("category");
    if (g === "1" || g === "2") setGrade(g);
    if (c && CATEGORIES.some((x) => x.id === c)) setCategory(c as CategoryId);
  }, [searchParams]);

  const stats = getBankStats();

  const matchingCount = useMemo(() => {
    const filter: { grade?: Grade; category?: CategoryId; difficulty?: 1 | 2 | 3 } = {};
    if (grade !== "all") filter.grade = grade;
    if (category !== "all") filter.category = category;
    if (difficulty !== "all") filter.difficulty = difficulty;
    return getBankQuestions(filter).length;
  }, [grade, category, difficulty]);

  const start = () => {
    const filter: { grade?: Grade; category?: CategoryId; difficulty?: 1 | 2 | 3 } = {};
    if (grade !== "all") filter.grade = grade;
    if (category !== "all") filter.category = category;
    if (difficulty !== "all") filter.difficulty = difficulty;
    const picked = buildPracticeSet(count, filter, {
      priority,
      answerLog: getAnswerLog(),
      shuffleOptions: shuffleOpts,
    });
    if (picked.length === 0) return;
    setRun(picked);
    window.scrollTo(0, 0);
  };

  if (run && run.length > 0) {
    return (
      <ExamRunner
        key={run.map((q) => q.id).join(",") + String(instantFeedback)}
        questions={run}
        grade={grade === "all" ? run[0].grade : grade}
        timeLimitSec={null}
        title={`${instantFeedback ? "一問一答クイズ" : "確認テスト"}（${run.length}問）`}
        examId="quiz"
        recordResult={false}
        showSubjectBreakdown={category === "all"}
        instantFeedback={instantFeedback}
        onExit={() => {
          setRun(null);
          window.scrollTo(0, 0);
        }}
        onRestart={start}
      />
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-10">
      <h1 className="text-3xl font-extrabold text-amber-400 mb-2">一問一答・ランダムクイズ</h1>
      <p className="text-gray-400 text-sm mb-1">
        全{stats.total}問の問題バンクから、級・科目・難易度・優先順を自由に指定して演習。間違えた問題は自動で「復習リスト」に登録されます。
      </p>
      <p className="text-gray-500 text-xs mb-8">
        収録: 合計 {stats.total}問（2級 {stats.byGrade["2"]}問 / 1級 {stats.byGrade["1"]}問）
      </p>

      <div className="space-y-6 p-6 bg-gray-900 rounded-2xl border border-gray-800">
        {/* Answer mode */}
        <div>
          <h3 className="text-sm font-semibold text-gray-300 mb-3">解答モード</h3>
          <div className="grid sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setInstantFeedback(true)}
              className={`p-3 rounded-xl border text-left transition-colors ${
                instantFeedback
                  ? "bg-amber-500/20 border-amber-500 text-amber-300"
                  : "bg-gray-800 border-gray-700 text-gray-400 hover:border-gray-600"
              }`}
            >
              <span className="block text-sm font-bold">⚡ 一問一答（即時解説）</span>
              <span className="block text-xs opacity-75 mt-0.5">1問解くたびに正誤と解説を表示・連続正解コンボ付き</span>
            </button>
            <button
              type="button"
              onClick={() => setInstantFeedback(false)}
              className={`p-3 rounded-xl border text-left transition-colors ${
                !instantFeedback
                  ? "bg-amber-500/20 border-amber-500 text-amber-300"
                  : "bg-gray-800 border-gray-700 text-gray-400 hover:border-gray-600"
              }`}
            >
              <span className="block text-sm font-bold">📝 テスト形式（まとめて採点）</span>
              <span className="block text-xs opacity-75 mt-0.5">全問解き終えてから採点と解説を確認</span>
            </button>
          </div>
        </div>

        {/* Grade */}
        <div>
          <h3 className="text-sm font-semibold text-gray-300 mb-3">級</h3>
          <div className="grid grid-cols-3 gap-2">
            {(["all", "2", "1"] as const).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGrade(g)}
                className={`py-2.5 rounded-lg border text-sm font-semibold transition-colors ${
                  grade === g
                    ? "bg-amber-500/20 border-amber-500 text-amber-300"
                    : "bg-gray-800 border-gray-700 text-gray-400 hover:border-gray-600"
                }`}
              >
                {g === "all" ? "両方" : `${g}級`}
              </button>
            ))}
          </div>
        </div>

        {/* Category */}
        <div>
          <h3 className="text-sm font-semibold text-gray-300 mb-3">科目</h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => setCategory("all")}
              className={`py-2.5 rounded-lg border text-sm font-semibold transition-colors ${
                category === "all"
                  ? "bg-amber-500/20 border-amber-500 text-amber-300"
                  : "bg-gray-800 border-gray-700 text-gray-400 hover:border-gray-600"
              }`}
            >
              全科目
            </button>
            {CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCategory(c.id)}
                className={`py-2.5 rounded-lg border text-xs sm:text-sm font-semibold transition-colors ${
                  category === c.id
                    ? "bg-amber-500/20 border-amber-500 text-amber-300"
                    : "bg-gray-800 border-gray-700 text-gray-400 hover:border-gray-600"
                }`}
              >
                {c.icon} {c.name}
              </button>
            ))}
          </div>
        </div>

        {/* Difficulty */}
        <div>
          <h3 className="text-sm font-semibold text-gray-300 mb-3">難易度</h3>
          <div className="grid grid-cols-4 gap-2">
            {([
              { v: "all" as const, l: "すべて" },
              { v: 1 as const, l: "★ 基礎" },
              { v: 2 as const, l: "★★ 標準" },
              { v: 3 as const, l: "★★★ 応用" },
            ]).map((d) => (
              <button
                key={String(d.v)}
                type="button"
                onClick={() => setDifficulty(d.v)}
                className={`py-2 rounded-lg border text-xs sm:text-sm font-semibold transition-colors ${
                  difficulty === d.v
                    ? "bg-amber-500/20 border-amber-500 text-amber-300"
                    : "bg-gray-800 border-gray-700 text-gray-400 hover:border-gray-600"
                }`}
              >
                {d.l}
              </button>
            ))}
          </div>
        </div>

        {/* Priority & Count */}
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <h3 className="text-sm font-semibold text-gray-300 mb-2.5">出題優先</h3>
            <div className="grid grid-cols-3 gap-1.5">
              {([
                { id: "unseen" as const, l: "未出題優先" },
                { id: "weak" as const, l: "苦手優先" },
                { id: "random" as const, l: "ランダム" },
              ]).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPriority(p.id)}
                  className={`py-2 rounded-lg border text-xs font-semibold transition-colors ${
                    priority === p.id
                      ? "bg-amber-500/20 border-amber-500 text-amber-300"
                      : "bg-gray-800 border-gray-700 text-gray-400 hover:border-gray-600"
                  }`}
                >
                  {p.l}
                </button>
              ))}
            </div>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-gray-300 mb-2.5">問題数</h3>
            <div className="grid grid-cols-4 gap-1.5">
              {COUNTS.map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setCount(n)}
                  className={`py-2 rounded-lg border text-xs font-semibold transition-colors ${
                    count === n
                      ? "bg-amber-500/20 border-amber-500 text-amber-300"
                      : "bg-gray-800 border-gray-700 text-gray-400 hover:border-gray-600"
                  }`}
                >
                  {n}問
                </button>
              ))}
            </div>
          </div>
        </div>

        <label className="flex items-center gap-2.5 text-xs text-gray-300 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={shuffleOpts}
            onChange={(e) => setShuffleOpts(e.target.checked)}
            className="rounded border-gray-600 accent-amber-500"
          />
          選択肢の並び順をシャッフルする
        </label>

        <div className="rounded-lg bg-gray-950/60 border border-gray-800 px-3.5 py-2.5 text-xs text-gray-400 flex items-center justify-between">
          <span>条件に該当する問題数</span>
          <span className="font-bold text-amber-400">{matchingCount} 問</span>
        </div>

        <button
          type="button"
          onClick={start}
          disabled={matchingCount === 0}
          className="w-full py-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:bg-gray-700 disabled:text-gray-500 text-gray-950 font-bold text-base transition-colors"
        >
          {matchingCount === 0
            ? "該当する問題がありません"
            : `クイズスタート（${Math.min(count, matchingCount)}問） →`}
        </button>
      </div>

      <div className="mt-6 flex flex-wrap gap-x-4 gap-y-2 text-sm">
        <Link href="/exam" className="text-amber-400 hover:text-amber-300">→ 本番モード（時間制限・科目別判定）</Link>
        <Link href="/calc-drill" className="text-amber-400 hover:text-amber-300">→ 計算ドリル</Link>
        <Link href="/review" className="text-amber-400 hover:text-amber-300">→ 復習リスト</Link>
      </div>
    </div>
  );
}

export default function QuizPage() {
  return (
    <Suspense fallback={<div className="max-w-3xl mx-auto px-4 py-10 text-gray-500">読み込み中…</div>}>
      <QuizPageInner />
    </Suspense>
  );
}
