"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ExamRunner } from "@/components/exam-runner";
import { ResumeSessionCard } from "@/components/home-resume-banner";
import { useStartGuard } from "@/components/use-start-guard";
import { useResumeParam } from "@/components/use-resume-param";
import { CategoryIcon } from "@/components/icons";
import type { ExamSession } from "@/lib/exam-session";
import { chipClass } from "@/lib/ui";
import { useOnTargetGradeChange } from "@/lib/client-state";
import {
  buildPracticeSet,
  getBankQuestions,
  getBankStats,
  type QuestionPriority,
} from "@/lib/question-bank";
import type { BankQuestion } from "@/lib/exam-types";
import { CATEGORIES, type Grade, type CategoryId } from "@/lib/lessons-data";
import { getAnswerLog, getTargetGrade } from "@/lib/progress";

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
  const [resumed, setResumed] = useState<ExamSession | null>(null);
  // 同じ問題が選ばれても「もう一度」で ExamRunner を作り直すための通し番号
  const [runNonce, setRunNonce] = useState(0);
  const { guard, dialog } = useStartGuard();
  // 出題中に切り替えても、実行中の演習の級は変えない
  useOnTargetGradeChange((g) => !run && setGrade(g ?? "all"));

  useEffect(() => {
    const g = searchParams.get("grade") ?? getTargetGrade();
    const c = searchParams.get("category");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- URL クエリと localStorage の受験級はマウント後に反映する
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

  const startNow = () => {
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
    setResumed(null);
    setRun(picked);
    setRunNonce((n) => n + 1);
    window.scrollTo(0, 0);
  };

  const start = () => guard(startNow);

  useResumeParam("quiz", (session, questions) => {
    setInstantFeedback(session.instantFeedback);
    setResumed(session);
    setRun(questions);
    setRunNonce((n) => n + 1);
  });

  if (run && run.length > 0) {
    const runGrade = resumed?.grade ?? (grade === "all" ? run[0].grade : grade);
    const instant = resumed?.instantFeedback ?? instantFeedback;
    return (
      <ExamRunner
        key={runNonce}
        sessionMode="quiz"
        initialSession={resumed}
        questions={run}
        grade={runGrade}
        timeLimitSec={null}
        title={resumed?.title ?? `${instant ? "一問一答クイズ" : "確認テスト"}（${run.length}問）`}
        examId="quiz"
        recordResult={false}
        showSubjectBreakdown={new Set(run.map((q) => q.category)).size > 1}
        instantFeedback={instant}
        onExit={() => {
          setRun(null);
          setResumed(null);
          window.scrollTo(0, 0);
        }}
        onRestart={startNow}
      />
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-10">
      {dialog}
      <h1 className="text-2xl sm:text-3xl font-extrabold text-ink mb-2">一問一答・ランダムクイズ</h1>
      <p className="text-muted text-sm mb-1">
        全{stats.total}問の問題バンクから、級・科目・難易度・優先順を自由に指定して演習。間違えた問題は自動で「復習リスト」に登録されます。
      </p>
      <p className="text-muted text-xs mb-8">
        収録: 合計 {stats.total}問（2級 {stats.byGrade["2"]}問 / 1級 {stats.byGrade["1"]}問）
      </p>

      <ResumeSessionCard className="mb-6" />

      <div className="space-y-6 p-5 sm:p-6 bg-panel rounded-2xl border border-line">
        {/* Answer mode */}
        <div>
          <h3 className="text-sm font-semibold text-ink mb-3">解答モード</h3>
          <div className="grid sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setInstantFeedback(true)}
              aria-pressed={instantFeedback}
              className={`${chipClass(instantFeedback)} text-left`}
            >
              <span className="block text-sm font-bold">一問一答（即時解説）</span>
              <span className="block text-xs text-muted font-normal mt-0.5">1問解くたびに正誤と解説を表示・連続正解コンボ付き</span>
            </button>
            <button
              type="button"
              onClick={() => setInstantFeedback(false)}
              aria-pressed={!instantFeedback}
              className={`${chipClass(!instantFeedback)} text-left`}
            >
              <span className="block text-sm font-bold">テスト形式（まとめて採点）</span>
              <span className="block text-xs text-muted font-normal mt-0.5">全問解き終えてから採点と解説を確認</span>
            </button>
          </div>
        </div>

        {/* Grade */}
        <div>
          <h3 className="text-sm font-semibold text-ink mb-3">級</h3>
          <div className="grid grid-cols-3 gap-2">
            {(["all", "2", "1"] as const).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGrade(g)}
                aria-pressed={grade === g}
              className={`${chipClass(grade === g)}`}
              >
                {g === "all" ? "両方" : `${g}級`}
              </button>
            ))}
          </div>
        </div>

        {/* Category */}
        <div>
          <h3 className="text-sm font-semibold text-ink mb-3">科目</h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => setCategory("all")}
              aria-pressed={category === "all"}
              className={`${chipClass(category === "all")}`}
            >
              全科目
            </button>
            {CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCategory(c.id)}
                aria-pressed={category === c.id}
              className={`${chipClass(category === c.id)}`}
              >
                <span className="inline-flex items-center gap-1.5"><CategoryIcon id={c.id} className="w-4 h-4" />{c.name}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Difficulty */}
        <div>
          <h3 className="text-sm font-semibold text-ink mb-3">難易度</h3>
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
                aria-pressed={difficulty === d.v}
              className={`${chipClass(difficulty === d.v)}`}
              >
                {d.l}
              </button>
            ))}
          </div>
        </div>

        {/* Priority & Count */}
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <h3 className="text-sm font-semibold text-ink mb-2.5">出題優先</h3>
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
                  aria-pressed={priority === p.id}
              className={`${chipClass(priority === p.id)}`}
                >
                  {p.l}
                </button>
              ))}
            </div>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-ink mb-2.5">問題数</h3>
            <div className="grid grid-cols-4 gap-1.5">
              {COUNTS.map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setCount(n)}
                  aria-pressed={count === n}
              className={`${chipClass(count === n)}`}
                >
                  {n}問
                </button>
              ))}
            </div>
          </div>
        </div>

        <label className="flex items-center gap-2.5 text-xs text-ink cursor-pointer select-none">
          <input
            type="checkbox"
            checked={shuffleOpts}
            onChange={(e) => setShuffleOpts(e.target.checked)}
            className="w-4 h-4 rounded border-line accent-primary"
          />
          選択肢の並び順をシャッフルする
        </label>

        <div className="rounded-lg border border-line px-3.5 py-2.5 text-xs text-muted flex items-center justify-between">
          <span>条件に該当する問題数</span>
          <span className="font-bold text-ink tabular-nums">{matchingCount} 問</span>
        </div>

        <button
          type="button"
          onClick={start}
          disabled={matchingCount === 0}
          className="w-full min-h-12 rounded-xl bg-primary hover:bg-primary-hover disabled:bg-raised disabled:text-muted text-on-primary font-bold text-base"
        >
          {matchingCount === 0
            ? "該当する問題がありません"
            : `クイズスタート（${Math.min(count, matchingCount)}問） →`}
        </button>
      </div>

      <div className="mt-6 flex flex-wrap gap-x-4 gap-y-2 text-sm">
        <Link href="/exam" className="text-info hover:underline">→ 本番モード（時間制限・科目別判定）</Link>
        <Link href="/calc-drill" className="text-info hover:underline">→ 計算ドリル</Link>
        <Link href="/review" className="text-info hover:underline">→ 復習リスト</Link>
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
