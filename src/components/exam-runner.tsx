"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import type { BankQuestion } from "@/lib/exam-types";
import {
  PASS_LINE,
  SUBJECT_PASS_LINE,
  type ExamResult,
  type SubjectScore,
} from "@/lib/exam-types";
import type { Grade } from "@/lib/lessons-data";
import { CATEGORIES } from "@/lib/lessons-data";
import { logAnswer, logAnswers, saveExamResult, type SaveResult } from "@/lib/progress";

interface ExamRunnerProps {
  questions: BankQuestion[];
  grade: Grade;
  /** seconds; null = untimed */
  timeLimitSec: number | null;
  title: string;
  /** id stored on the ExamResult, e.g. "g2-mock-50" or "review" */
  examId: string;
  /** persist an ExamResult to history (true for mock exams) */
  recordResult?: boolean;
  /** show subject-by-subject 足切り judgement (true for full mock exams) */
  showSubjectBreakdown?: boolean;
  /** true = show immediate right/wrong & explanation after each answer (quiz practice mode) */
  instantFeedback?: boolean;
  onExit?: () => void;
  /** called when the user wants a fresh randomized run */
  onRestart?: () => void;
  /** called once when the exam is scored; return a SaveResult to surface save failures */
  onFinish?: (result: ExamResult) => SaveResult | void;
}

const CAT_NAME: Record<string, string> = Object.fromEntries(
  CATEGORIES.map((c) => [c.id, `${c.icon} ${c.name}`])
);

function fmtTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function ExamRunner({
  questions: initialQuestions,
  grade,
  timeLimitSec,
  title,
  examId,
  recordResult = true,
  showSubjectBreakdown = true,
  instantFeedback = false,
  onExit,
  onRestart,
  onFinish,
}: ExamRunnerProps) {
  const [activeQuestions, setActiveQuestions] = useState<BankQuestion[]>(initialQuestions);
  const [runTitle, setRunTitle] = useState(title);
  const [isRetryWrongRun, setIsRetryWrongRun] = useState(false);

  const total = activeQuestions.length;
  const [answers, setAnswers] = useState<(number | null)[]>(() => Array(total).fill(null));
  const [flags, setFlags] = useState<boolean[]>(() => Array(total).fill(false));
  const [cur, setCur] = useState(0);
  const [finished, setFinished] = useState(false);
  const [showGrid, setShowGrid] = useState(false);
  const [streak, setStreak] = useState(0);
  const startRef = useRef<number>(Date.now());
  const [elapsed, setElapsed] = useState(0);
  const finishedRef = useRef(false);
  const topRef = useRef<HTMLDivElement>(null);
  const [result_, setResult_] = useState<ExamResult | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);
  /** 即時フィードバックで回答確定済みの設問 index（二重記録の防止） */
  const answeredRef = useRef(new Set<number>());
  /** logAnswer の保存に成功した index。採点時はこれ以外を記録する */
  const loggedRef = useRef(new Set<number>());

  const effectiveLimit = isRetryWrongRun ? null : timeLimitSec;
  const remaining = effectiveLimit != null ? Math.max(0, effectiveLimit - elapsed) : null;

  const finish = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    const secs = Math.round((Date.now() - startRef.current) / 1000);

    const bySub: Record<string, { correct: number; total: number }> = {};
    const wrongIds: string[] = [];
    let correct = 0;
    activeQuestions.forEach((q, i) => {
      const ok = answers[i] === q.answer;
      if (ok) correct++;
      else wrongIds.push(q.id);
      if (!bySub[q.category]) bySub[q.category] = { correct: 0, total: 0 };
      bySub[q.category].total++;
      if (ok) bySub[q.category].correct++;
    });
    const subjects: SubjectScore[] = CATEGORIES.filter((c) => bySub[c.id]).map((c) => {
      const v = bySub[c.id];
      const pct = Math.round((v.correct / v.total) * 100);
      return {
        category: c.id,
        correct: v.correct,
        total: v.total,
        percent: pct,
        passed: pct >= SUBJECT_PASS_LINE,
      };
    });
    const percent = total > 0 ? Math.round((correct / total) * 100) : 0;
    const passed =
      percent >= PASS_LINE && (!showSubjectBreakdown || subjects.every((s) => s.passed));
    const result: ExamResult = {
      examId,
      grade,
      date: new Date().toISOString(),
      correct,
      total,
      percent,
      durationSec: effectiveLimit != null ? Math.min(secs, effectiveLimit) : secs,
      passed,
      subjects,
      wrongIds,
    };
    // 保存に失敗しても結果画面は必ず出す
    let failed = false;
    try {
      if (recordResult && !isRetryWrongRun) failed = !saveExamResult(result).ok || failed;
      const unlogged = activeQuestions
        .map((q, i) => ({ id: q.id, correct: answers[i] === q.answer, i }))
        .filter(({ i }) => !loggedRef.current.has(i));
      if (unlogged.length > 0) failed = !logAnswers(unlogged).ok || failed;
      if (!isRetryWrongRun) {
        const extra = onFinish?.(result);
        if (extra && !extra.ok) failed = true;
      }
    } catch {
      failed = true;
    }
    setSaveFailed(failed);
    setResult_(result);
    setFinished(true);
    setElapsed(result.durationSec);
    requestAnimationFrame(() => topRef.current?.scrollIntoView({ behavior: "auto" }));
  }, [
    answers,
    activeQuestions,
    total,
    grade,
    examId,
    recordResult,
    isRetryWrongRun,
    showSubjectBreakdown,
    effectiveLimit,
    onFinish,
  ]);

  // timer
  useEffect(() => {
    if (finished) return;
    const id = setInterval(() => {
      const e = Math.round((Date.now() - startRef.current) / 1000);
      setElapsed(e);
      if (effectiveLimit != null && e >= effectiveLimit) finish();
    }, 1000);
    return () => clearInterval(id);
  }, [finished, effectiveLimit, finish]);

  const answeredCount = answers.filter((a) => a !== null).length;
  const flaggedCount = flags.filter(Boolean).length;

  const select = useCallback(
    (optIdx: number) => {
      if (instantFeedback && (answers[cur] !== null || answeredRef.current.has(cur))) return;
      setAnswers((prev) => {
        const next = [...prev];
        next[cur] = optIdx;
        return next;
      });
      if (instantFeedback) {
        const q = activeQuestions[cur];
        const isCorrect = optIdx === q.answer;
        answeredRef.current.add(cur);
        if (logAnswer(q.id, isCorrect).ok) loggedRef.current.add(cur);
        setStreak((s) => (isCorrect ? s + 1 : 0));
      }
    },
    [instantFeedback, answers, cur, activeQuestions]
  );

  const toggleFlag = useCallback(() => {
    setFlags((prev) => {
      const next = [...prev];
      next[cur] = !next[cur];
      return next;
    });
  }, [cur]);

  const goto = useCallback(
    (i: number) => {
      setCur(Math.max(0, Math.min(total - 1, i)));
      setShowGrid(false);
      requestAnimationFrame(() => topRef.current?.scrollIntoView({ behavior: "auto" }));
    },
    [total]
  );

  const attemptFinish = useCallback(() => {
    const left = total - answeredCount;
    if (left > 0 && !confirm(`未回答が ${left} 問あります。このまま採点しますか？`)) return;
    finish();
  }, [total, answeredCount, finish]);

  // keyboard shortcuts
  useEffect(() => {
    if (finished) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (k === "1" || k === "a") select(0);
      else if (k === "2" || k === "b") select(1);
      else if (k === "3" || k === "c") select(2);
      else if (k === "4" || k === "d") select(3);
      else if (k === "f") toggleFlag();
      else if (k === "arrowleft" && cur > 0) goto(cur - 1);
      else if ((k === "arrowright" || k === "enter") && cur < total - 1) {
        if (k === "enter" && answers[cur] === null) return;
        goto(cur + 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [finished, cur, total, answers, select, toggleFlag, goto]);

  const retryWrongOnly = () => {
    if (!result_) return;
    const wrongSet = new Set(result_.wrongIds);
    const wrongQs = activeQuestions.filter((q) => wrongSet.has(q.id));
    if (wrongQs.length === 0) return;
    setActiveQuestions(wrongQs);
    setRunTitle(`間違い問題リベンジ（${wrongQs.length}問）`);
    setIsRetryWrongRun(true);
    setAnswers(Array(wrongQs.length).fill(null));
    setFlags(Array(wrongQs.length).fill(false));
    setCur(0);
    setStreak(0);
    setFinished(false);
    setResult_(null);
    finishedRef.current = false;
    answeredRef.current.clear();
    loggedRef.current.clear();
    setSaveFailed(false);
    startRef.current = Date.now();
    setElapsed(0);
    requestAnimationFrame(() => topRef.current?.scrollIntoView({ behavior: "auto" }));
  };

  // ---------------------------------------------------------------- results
  if (finished && result_) {
    return (
      <ExamResultView
        result={result_}
        questions={activeQuestions}
        answers={answers}
        flags={flags}
        grade={grade}
        title={runTitle}
        showSubjectBreakdown={showSubjectBreakdown && !isRetryWrongRun}
        onExit={onExit}
        onRestart={onRestart}
        onRetryWrong={result_.wrongIds.length > 0 ? retryWrongOnly : undefined}
        topRef={topRef}
        saveFailed={saveFailed}
      />
    );
  }

  // ---------------------------------------------------------------- running
  const q = activeQuestions[cur];
  const currentAns = answers[cur];
  const isRevealed = instantFeedback && currentAns !== null;
  const timeCritical = remaining != null && remaining <= 60;

  return (
    <div className="max-w-3xl mx-auto px-4 py-6 scroll-mt-[var(--header-h)]" ref={topRef}>
      {/* sticky header bar */}
      <div className="sticky top-[var(--header-h)] z-30 -mx-4 px-4 py-3 bg-gray-950/95 backdrop-blur border-b border-gray-800 mb-6">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs text-gray-500 truncate">{runTitle}</p>
            <div className="flex items-center gap-2">
              <p className="text-sm font-bold text-gray-100">
                第 <span className="text-amber-400">{cur + 1}</span> / {total} 問
              </p>
              {instantFeedback && streak >= 2 && (
                <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[11px] font-bold">
                  🔥 {streak}連続正解
                </span>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {remaining != null && (
              <div
                className={`px-3 py-1.5 rounded-lg font-mono text-sm font-bold tabular-nums ${
                  timeCritical ? "bg-red-500/20 text-red-300 animate-pulse" : "bg-gray-800 text-gray-200"
                }`}
              >
                ⏱ {fmtTime(remaining)}
              </div>
            )}
            <button
              type="button"
              onClick={toggleFlag}
              title="見直しフラグ (Fキー)"
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                flags[cur]
                  ? "bg-orange-500/20 border-orange-500 text-orange-300"
                  : "bg-gray-800 border-gray-700 text-gray-400 hover:text-gray-200"
              }`}
            >
              🚩 {flags[cur] ? "見直し中" : "見直す"}
            </button>
            <button
              type="button"
              onClick={() => setShowGrid((v) => !v)}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-gray-800 text-gray-300 hover:bg-gray-700"
            >
              一覧 {answeredCount}/{total}
              {flaggedCount > 0 ? ` · 🚩${flaggedCount}` : ""}
            </button>
          </div>
        </div>
        <div className="mt-2 h-1.5 rounded-full bg-gray-800 overflow-hidden">
          <div className="h-full bg-amber-500 transition-all" style={{ width: `${(answeredCount / total) * 100}%` }} />
        </div>
        {showGrid && (
          <div className="mt-3 space-y-2">
            <div className="flex items-center gap-3 text-[11px] text-gray-400">
              <span>■  amber: 回答済</span>
              <span>■ gray: 未回答</span>
              <span>🚩: 見直しフラグ</span>
            </div>
            <div className="grid grid-cols-10 gap-1.5 max-h-48 overflow-y-auto pr-1">
              {activeQuestions.map((_, i) => {
                const a = answers[i] !== null;
                const fl = flags[i];
                return (
                  <button
                    key={i}
                    type="button"
                    onClick={() => goto(i)}
                    className={`relative aspect-square rounded text-[11px] font-bold transition-colors ${
                      i === cur
                        ? "bg-amber-500 text-gray-950 ring-2 ring-amber-300"
                        : a
                        ? "bg-amber-500/25 text-amber-300 hover:bg-amber-500/40"
                        : "bg-gray-800 text-gray-500 hover:bg-gray-700"
                    } ${fl ? "ring-1 ring-orange-400" : ""}`}
                  >
                    {i + 1}
                    {fl && <span className="absolute -top-1 -right-1 text-[9px]">🚩</span>}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* question */}
      <div className="mb-6">
        <div className="flex items-center gap-2 mb-3 flex-wrap">
          <span className="px-2 py-0.5 rounded bg-gray-800 text-xs text-gray-300">
            {CAT_NAME[q.category]}
          </span>
          {q.topic && (
            <span className="px-2 py-0.5 rounded bg-amber-500/10 border border-amber-500/20 text-[11px] text-amber-300">
              {q.topic}
            </span>
          )}
          <span className="text-xs text-amber-400/80">
            難易度 {"★".repeat(q.difficulty)}{"☆".repeat(3 - q.difficulty)}
          </span>
        </div>

        <p className="text-gray-100 text-[16px] leading-[1.8] font-medium mb-5 whitespace-pre-wrap">
          {q.question}
        </p>

        <div className="space-y-2.5">
          {q.options.map((opt, oi) => {
            const sel = currentAns === oi;
            let cls =
              "bg-gray-800/60 border-gray-700 text-gray-300 hover:border-gray-500 hover:bg-gray-800";
            if (isRevealed) {
              if (oi === q.answer) {
                cls = "bg-green-500/20 border-green-500 text-green-300 font-semibold";
              } else if (sel) {
                cls = "bg-red-500/20 border-red-500 text-red-300";
              } else {
                cls = "bg-gray-900/50 border-gray-800 text-gray-500";
              }
            } else if (sel) {
              cls = "bg-amber-500/20 border-amber-500 text-amber-100 font-medium";
            }

            return (
              <button
                key={oi}
                type="button"
                onClick={() => select(oi)}
                disabled={isRevealed}
                className={`w-full text-left px-4 py-3.5 rounded-xl border text-sm leading-relaxed transition-colors ${cls}`}
              >
                <span className="font-mono mr-2.5 opacity-60">{String.fromCharCode(65 + oi)}.</span>
                {opt}
                {isRevealed && oi === q.answer && (
                  <span className="ml-2 text-green-400 font-bold">✓ 正解</span>
                )}
                {isRevealed && sel && oi !== q.answer && (
                  <span className="ml-2 text-red-400 font-bold">✕ あなたの解答</span>
                )}
              </button>
            );
          })}
        </div>

        {/* Instant feedback explanation box */}
        {isRevealed && (
          <div
            className={`mt-4 p-4 rounded-xl border ${
              currentAns === q.answer
                ? "bg-green-500/10 border-green-500/35"
                : "bg-red-500/10 border-red-500/35"
            }`}
          >
            <p
              className={`text-sm font-bold mb-1.5 ${
                currentAns === q.answer ? "text-green-400" : "text-red-400"
              }`}
            >
              {currentAns === q.answer ? "🎉 正解！" : "💡 不正解（復習リストに記録されます）"}
            </p>
            <p className="text-sm text-gray-200 leading-relaxed">{q.explanation}</p>
          </div>
        )}
      </div>

      {/* nav */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => goto(cur - 1)}
          disabled={cur === 0}
          className="px-4 py-2.5 rounded-xl text-sm font-semibold bg-gray-800 text-gray-300 hover:bg-gray-700 disabled:opacity-30 disabled:cursor-not-allowed"
        >
          ← 前へ
        </button>
        {cur < total - 1 ? (
          <button
            type="button"
            onClick={() => goto(cur + 1)}
            className="flex-1 px-4 py-2.5 rounded-xl text-sm font-bold bg-amber-500 text-gray-950 hover:bg-amber-400"
          >
            次の問題 →
          </button>
        ) : (
          <button
            type="button"
            onClick={attemptFinish}
            className="flex-1 px-4 py-2.5 rounded-xl text-sm font-bold bg-green-600 text-white hover:bg-green-500"
          >
            採点・結果を見る
          </button>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-gray-500">
        <span className="hidden sm:inline">ショートカット: 1〜4で選択 / Fで見直しフラグ / ←→で移動</span>
        <div>
          <button type="button" onClick={attemptFinish} className="hover:text-gray-300 underline">
            ここで終了して採点する
          </button>
          {onExit && (
            <>
              <span className="mx-2 text-gray-700">·</span>
              <button type="button" onClick={onExit} className="hover:text-gray-300 underline">
                中断する
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// ===========================================================================
// Result view
// ===========================================================================

function ExamResultView({
  result,
  questions,
  answers,
  flags,
  grade,
  title,
  showSubjectBreakdown,
  onExit,
  onRestart,
  onRetryWrong,
  topRef,
  saveFailed,
}: {
  result: ExamResult;
  questions: BankQuestion[];
  answers: (number | null)[];
  flags: boolean[];
  grade: Grade;
  title: string;
  showSubjectBreakdown: boolean;
  onExit?: () => void;
  onRestart?: () => void;
  onRetryWrong?: () => void;
  topRef: React.RefObject<HTMLDivElement | null>;
  saveFailed: boolean;
}) {
  const [filter, setFilter] = useState<"wrong" | "flagged" | "all">(
    result.wrongIds.length > 0 ? "wrong" : "all"
  );
  const wrongSet = useMemo(() => new Set(result.wrongIds), [result.wrongIds]);
  const flaggedCount = flags.filter(Boolean).length;

  const shown = questions
    .map((q, i) => ({ q, i }))
    .filter(({ q, i }) => {
      if (filter === "wrong") return wrongSet.has(q.id);
      if (filter === "flagged") return flags[i];
      return true;
    });

  // Difficulty breakdown
  const diffStats = useMemo(() => {
    const map: Record<1 | 2 | 3, { ok: number; total: number }> = {
      1: { ok: 0, total: 0 },
      2: { ok: 0, total: 0 },
      3: { ok: 0, total: 0 },
    };
    questions.forEach((q, i) => {
      map[q.difficulty].total++;
      if (answers[i] === q.answer) map[q.difficulty].ok++;
    });
    return map;
  }, [questions, answers]);

  const pass = result.passed;
  const failedSubjects = result.subjects.filter((s) => !s.passed);
  const avgSec = result.total > 0 ? Math.round(result.durationSec / result.total) : 0;

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 scroll-mt-[var(--header-h)]" ref={topRef}>
      {saveFailed && (
        <div role="alert" className="mb-6 rounded-xl border border-red-500/40 bg-red-500/10 p-4">
          <p className="text-sm font-bold text-red-400">⚠ 保存できませんでした</p>
          <p className="text-xs text-gray-300 mt-1 leading-relaxed">
            この結果の一部または全部が学習履歴に残っていません。ブラウザの保存容量やプライベートモードの設定を確認してください。
          </p>
          <Link href="/dashboard" className="inline-block mt-2 text-xs font-bold text-amber-400 hover:underline">
            進捗ページで保存状態を確認する →
          </Link>
        </div>
      )}
      {/* verdict */}
      <div
        className={`rounded-2xl border p-6 text-center mb-6 ${
          pass ? "bg-green-500/10 border-green-500/40" : "bg-red-500/10 border-red-500/40"
        }`}
      >
        <p className="text-xs text-gray-500 mb-1">{title}</p>
        <p className={`text-sm font-bold mb-2 ${pass ? "text-green-400" : "text-red-400"}`}>
          {pass ? "合格ライン到達 🎉" : "合格ライン未達"}
        </p>
        <p className="text-5xl font-extrabold text-gray-100 tabular-nums">
          {result.percent}
          <span className="text-2xl text-gray-400 ml-1">%</span>
        </p>
        <p className="text-sm text-gray-400 mt-2">
          {result.correct} / {result.total} 問正解 · 所要 {fmtTime(result.durationSec)}（平均 {avgSec}秒/問）
        </p>
        <p className="text-xs text-gray-500 mt-2">
          判定基準: 全体 {PASS_LINE}% 以上
          {showSubjectBreakdown ? ` ＋ 各科目 ${SUBJECT_PASS_LINE}% 以上（足切り）` : ""}
        </p>
        {!pass && failedSubjects.length > 0 && (
          <p className="text-xs text-red-400 mt-2 font-semibold">
            足切り: {failedSubjects.map((s) => CAT_NAME[s.category]).join("・")} が基準未満
          </p>
        )}
      </div>

      {/* difficulty breakdown */}
      <div className="grid grid-cols-3 gap-2.5 mb-6">
        {([
          { d: 1 as const, label: "★ 基礎" },
          { d: 2 as const, label: "★★ 標準" },
          { d: 3 as const, label: "★★★ 応用" },
        ]).map(({ d, label }) => {
          const st = diffStats[d];
          const pct = st.total > 0 ? Math.round((st.ok / st.total) * 100) : null;
          return (
            <div key={d} className="rounded-xl border border-gray-800 bg-gray-900 p-3.5 text-center">
              <p className="text-xs text-amber-400 font-semibold mb-1">{label}</p>
              <p className="text-xl font-extrabold text-gray-100 tabular-nums">
                {pct != null ? `${pct}%` : "—"}
              </p>
              <p className="text-[11px] text-gray-500">
                {st.total > 0 ? `${st.ok}/${st.total}問` : "出題なし"}
              </p>
            </div>
          );
        })}
      </div>

      {/* subject breakdown */}
      {showSubjectBreakdown && result.subjects.length > 0 && (
        <div className="mb-6 rounded-2xl border border-gray-800 bg-gray-900 p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-gray-200">科目別スコア（足切りライン 50%）</h3>
          </div>
          <div className="space-y-3.5">
            {result.subjects.map((s) => (
              <div key={s.category}>
                <div className="flex items-center justify-between text-xs mb-1 gap-2">
                  <span className="text-gray-300 font-medium">{CAT_NAME[s.category]}</span>
                  <div className="flex items-center gap-2">
                    <span className={s.passed ? "text-gray-400" : "text-red-400 font-bold"}>
                      {s.correct}/{s.total}（{s.percent}%）{s.passed ? "" : " ⚠ 足切り"}
                    </span>
                    {!s.passed && (
                      <Link
                        href={`/learn/${grade}/${s.category}`}
                        className="text-[11px] text-amber-400 hover:underline"
                      >
                        テキスト復習 →
                      </Link>
                    )}
                  </div>
                </div>
                <div className="relative h-2.5 rounded-full bg-gray-800 overflow-hidden">
                  <div
                    className={`h-full transition-all ${s.passed ? "bg-green-500" : "bg-red-500"}`}
                    style={{ width: `${s.percent}%` }}
                  />
                  <div
                    className="absolute top-0 bottom-0 w-0.5 bg-amber-400/70"
                    style={{ left: `${SUBJECT_PASS_LINE}%` }}
                    title="足切りライン 50%"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* actions */}
      <div className="flex flex-wrap gap-3 mb-8">
        {onRetryWrong && (
          <button
            type="button"
            onClick={onRetryWrong}
            className="flex-1 min-w-[160px] px-4 py-3 rounded-xl text-sm font-bold bg-orange-600 text-white hover:bg-orange-500"
          >
            間違えた {result.wrongIds.length}問を今すぐ再挑戦
          </button>
        )}
        {onRestart && (
          <button
            type="button"
            onClick={onRestart}
            className="flex-1 min-w-[150px] px-4 py-3 rounded-xl text-sm font-bold bg-amber-500 text-gray-950 hover:bg-amber-400"
          >
            もう一度（新しい問題）
          </button>
        )}
        <Link
          href="/review"
          className="px-4 py-3 rounded-xl text-sm font-semibold bg-gray-800 text-gray-200 hover:bg-gray-700 text-center"
        >
          復習リスト →
        </Link>
        {onExit && (
          <button
            type="button"
            onClick={onExit}
            className="px-4 py-3 rounded-xl text-sm font-semibold bg-gray-800 text-gray-400 hover:bg-gray-700"
          >
            設定に戻る
          </button>
        )}
      </div>

      {/* review list */}
      <div className="flex items-center justify-between flex-wrap gap-2 mb-3">
        <h3 className="text-sm font-bold text-gray-200">解答と詳細解説</h3>
        <div className="flex gap-1 text-xs">
          <button
            type="button"
            onClick={() => setFilter("wrong")}
            className={`px-2.5 py-1 rounded ${filter === "wrong" ? "bg-red-500/20 text-red-300 font-bold" : "text-gray-500 hover:text-gray-300"}`}
          >
            間違いのみ（{result.wrongIds.length}）
          </button>
          {flaggedCount > 0 && (
            <button
              type="button"
              onClick={() => setFilter("flagged")}
              className={`px-2.5 py-1 rounded ${filter === "flagged" ? "bg-orange-500/20 text-orange-300 font-bold" : "text-gray-500 hover:text-gray-300"}`}
            >
              🚩 見直し（{flaggedCount}）
            </button>
          )}
          <button
            type="button"
            onClick={() => setFilter("all")}
            className={`px-2.5 py-1 rounded ${filter === "all" ? "bg-amber-500/20 text-amber-300 font-bold" : "text-gray-500 hover:text-gray-300"}`}
          >
            すべて（{result.total}）
          </button>
        </div>
      </div>
      {shown.length === 0 ? (
        <p className="text-sm text-green-400 py-6 text-center">該当する問題はありません。素晴らしい！</p>
      ) : (
        <div className="space-y-3">
          {shown.map(({ q, i }) => {
            const user = answers[i];
            const ok = user === q.answer;
            return (
              <div
                key={`${q.id}-${i}`}
                className={`rounded-xl border p-4 ${ok ? "border-gray-800 bg-gray-900/60" : "border-red-500/30 bg-red-500/5"}`}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <p className="text-xs text-gray-500">
                    Q{i + 1} · {CAT_NAME[q.category]} {q.topic ? `· ${q.topic}` : ""} · {"★".repeat(q.difficulty)}
                    {flags[i] && <span className="ml-1.5 text-orange-400">🚩見直し</span>}
                  </p>
                  <Link
                    href={`/learn/${q.grade}/${q.category}`}
                    className="text-[11px] text-amber-400/80 hover:text-amber-300 hover:underline shrink-0"
                  >
                    関連テキスト →
                  </Link>
                </div>
                <p className="text-sm text-gray-100 leading-relaxed mb-3 whitespace-pre-wrap">{q.question}</p>
                <div className="space-y-1.5 mb-3">
                  {q.options.map((opt, oi) => {
                    const isAns = oi === q.answer;
                    const isUser = oi === user;
                    let cls = "text-gray-500";
                    if (isAns) cls = "text-green-300 font-semibold";
                    else if (isUser) cls = "text-red-300 line-through";
                    return (
                      <p key={oi} className={`text-xs ${cls}`}>
                        <span className="font-mono mr-1.5 opacity-60">{String.fromCharCode(65 + oi)}.</span>
                        {opt}
                        {isAns && <span className="ml-2 text-green-500">✓ 正解</span>}
                        {isUser && !isAns && <span className="ml-2 text-red-500">← あなたの解答</span>}
                      </p>
                    );
                  })}
                  {user === null && <p className="text-xs text-gray-600 italic">（未回答）</p>}
                </div>
                <p className="text-xs text-gray-300 leading-relaxed bg-gray-950/60 rounded-lg p-3 border border-gray-800">
                  <span className="font-bold text-amber-400">解説：</span>
                  {q.explanation}
                </p>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
