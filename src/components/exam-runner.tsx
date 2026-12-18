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
import type { CategoryId, Grade } from "@/lib/lessons-data";
import { CATEGORIES } from "@/lib/lessons-data";
import {
  hasCompletedAttempt,
  recordReviewOutcome,
  recordStudyToday,
  type SaveResult,
} from "@/lib/progress";
import {
  clearExamSessionIfAttempt,
  createAttemptId,
  loadExamSession,
  saveExamSession,
  type ExamSession,
} from "@/lib/exam-session";
import { hasSessionWork, optionOrderOf, recordQuestionOutcome, saveAttempt, type SessionMode } from "@/lib/exam-runtime";
import { notifyProgressChange, useContextBar } from "@/lib/client-state";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { RelatedLessonLink } from "@/components/related-lesson-link";
import {
  AlertIcon,
  CategoryIcon,
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ClockIcon,
  FlagIcon,
  GridIcon,
} from "@/components/icons";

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
  isPracticeMode?: boolean;
  practiceSettings?: ExamSession["practiceSettings"];
  /** show subject-by-subject 足切り judgement (true for full mock exams) */
  showSubjectBreakdown?: boolean;
  /** true = show immediate right/wrong & explanation after each answer (quiz practice mode) */
  instantFeedback?: boolean;
  /** 指定すると中断データを保存し、あとで再開できるようにする */
  sessionMode?: SessionMode;
  /** 再開する中断データ。questions は restoreQuestions() で組み立てたもの */
  initialSession?: ExamSession | null;
  onExit?: () => void;
  /** called when the user wants a fresh randomized run */
  onRestart?: () => void;
  /** called once when the exam is scored; return a SaveResult to surface save failures */
  onFinish?: (result: ExamResult) => SaveResult | void;
}

const CAT_NAME: Record<string, string> = Object.fromEntries(
  CATEGORIES.map((c) => [c.id, c.name])
);

function CategoryLabel({ id }: { id: CategoryId }) {
  return (
    <span className="inline-flex items-center gap-1">
      <CategoryIcon id={id} className="w-3.5 h-3.5" />
      {CAT_NAME[id]}
    </span>
  );
}

function fmtTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

/** 画面が見えている間だけ進む時計。離れていた時間は interruptedMs に積む */
interface Clock {
  accumulatedMs: number;
  activeSince: number | null;
  pausedAt: number | null;
  interruptedCount: number;
  interruptedMs: number;
}

function startClock(): Clock {
  const now = Date.now();
  const hidden = document.visibilityState === "hidden";
  return {
    accumulatedMs: 0,
    activeSince: hidden ? null : now,
    pausedAt: hidden ? now : null,
    interruptedCount: 0,
    interruptedMs: 0,
  };
}

function elapsedSecOf(clock: Clock): number {
  const running = clock.activeSince === null ? 0 : Date.now() - clock.activeSince;
  return Math.max(0, Math.floor((clock.accumulatedMs + running) / 1000));
}

type GridFilter = "all" | "unanswered" | "flagged";

type SessionIssue = "save-failed" | "conflict";

const SESSION_ISSUE_TEXT: Record<SessionIssue, string> = {
  "save-failed": "中断データを保存できません。この画面を閉じると解答は失われます。",
  conflict:
    "別の演習の中断データが保存されているため、上書きを中止しました。この画面を閉じると、この演習の解答は失われます。",
};

export function ExamRunner({
  questions: initialQuestions,
  grade,
  timeLimitSec,
  title,
  examId,
  recordResult = true,
  isPracticeMode = false,
  practiceSettings,
  showSubjectBreakdown = true,
  instantFeedback: instantFeedbackProp = false,
  sessionMode,
  initialSession,
  onExit,
  onRestart,
  onFinish,
}: ExamRunnerProps) {
  // 再開時は呼び出し元の指定より保存値を優先する（次の中断でモードが失われないように）
  const instantFeedback = initialSession?.instantFeedback ?? instantFeedbackProp;
  const [activeQuestions, setActiveQuestions] = useState<BankQuestion[]>(initialQuestions);
  const [runTitle, setRunTitle] = useState(title);
  const [isRetryWrongRun, setIsRetryWrongRun] = useState(false);
  const [attempt, setAttempt] = useState(() => ({
    id: initialSession?.attemptId ?? createAttemptId(),
    startedAt: initialSession?.startedAt ?? new Date().toISOString(),
  }));

  const total = activeQuestions.length;
  const [answers, setAnswers] = useState<(number | null)[]>(
    () => initialSession?.answers.slice() ?? Array(total).fill(null)
  );
  const [flags, setFlags] = useState<boolean[]>(
    () => initialSession?.flags.slice() ?? Array(total).fill(false)
  );
  const [cur, setCur] = useState(initialSession?.currentIndex ?? 0);
  const [finished, setFinished] = useState(false);
  const [showGrid, setShowGrid] = useState(false);
  const [gridFilter, setGridFilter] = useState<GridFilter>("all");
  const [dialog, setDialog] = useState<"finish" | "exit" | null>(null);
  const [streak, setStreak] = useState(0);
  const [elapsed, setElapsed] = useState(initialSession?.elapsedSec ?? 0);
  const topRef = useRef<HTMLDivElement>(null);
  const [result_, setResult_] = useState<ExamResult | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);
  const [sessionIssue, setSessionIssue] = useState<SessionIssue | null>(null);
  /** 採点または破棄が済んだら true。以後は中断データを書かない */
  const closedRef = useRef(false);
  /**
   * recordReviewOutcome が成功した設問 index。中断データにも保存する。
   * 中断データの保存に失敗した場合の二重記録は、progress 側の attemptId 照合で防ぐ
   */
  const recordedRef = useRef(new Set<number>(initialSession?.recordedIndices));
  /** 自分以外で上書きしてよい中断データの attemptId。undefined = 最初の保存で判定する */
  const replaceableRef = useRef<string | null | undefined>(initialSession ? null : undefined);
  const clockRef = useRef<Clock | null>(null);
  /** イベントハンドラから読む最新の状態 */
  const stateRef = useRef({ answers, flags, cur, activeQuestions, runTitle, isRetryWrongRun, attempt });
  const aliveRef = useRef(false);

  const effectiveLimit = isRetryWrongRun ? null : timeLimitSec;
  const remaining = effectiveLimit != null ? Math.max(0, effectiveLimit - elapsed) : null;

  useContextBar(!finished);

  /** 中断データを書く。書けなかったら false（書く対象が無い時は true） */
  const persist = useCallback((): boolean => {
    const clock = clockRef.current;
    if (!sessionMode || !clock || closedRef.current) return true;
    const s = stateRef.current;
    // 別タブなどで始めた演習の中断データは上書きしない
    const stored = loadExamSession();
    if (replaceableRef.current === undefined) {
      replaceableRef.current = stored && !hasSessionWork(stored) ? stored.attemptId : null;
    }
    if (
      stored
      && stored.attemptId !== s.attempt.id
      && stored.attemptId !== replaceableRef.current
      && !hasCompletedAttempt(stored.attemptId)
    ) {
      setSessionIssue("conflict");
      return false;
    }
    const saved = saveExamSession({
      version: 1,
      attemptId: s.attempt.id,
      // 間違い直しの周回は履歴に残さないので、再開先は復習にする
      mode: s.isRetryWrongRun ? "review" : sessionMode,
      title: s.runTitle,
      grade,
      examId: s.isRetryWrongRun ? "review" : examId,
      instantFeedback,
      practiceSettings: s.isRetryWrongRun ? undefined : practiceSettings,
      questionIds: s.activeQuestions.map((q) => q.id),
      optionOrders: s.activeQuestions.map(optionOrderOf),
      answers: s.answers,
      flags: s.flags,
      currentIndex: s.cur,
      recordedIndices: [...recordedRef.current],
      timeLimitSec: s.isRetryWrongRun ? null : timeLimitSec,
      elapsedSec: elapsedSecOf(clock),
      interruptedCount: clock.interruptedCount,
      interruptedSec: Math.round(clock.interruptedMs / 1000),
      startedAt: s.attempt.startedAt,
      updatedAt: new Date().toISOString(),
    });
    setSessionIssue(saved.ok ? null : "save-failed");
    return saved.ok;
  }, [sessionMode, grade, examId, instantFeedback, timeLimitSec, practiceSettings]);

  const pause = useCallback(() => {
    const clock = clockRef.current;
    if (!clock || closedRef.current || clock.activeSince === null) return;
    const now = Date.now();
    clock.accumulatedMs += now - clock.activeSince;
    clock.activeSince = null;
    clock.pausedAt = now;
    clock.interruptedCount += 1;
    persist();
  }, [persist]);

  const resume = useCallback(() => {
    const clock = clockRef.current;
    if (!clock || closedRef.current || clock.activeSince !== null) return;
    const now = Date.now();
    if (clock.pausedAt !== null) clock.interruptedMs += now - clock.pausedAt;
    clock.pausedAt = null;
    clock.activeSince = now;
    persist();
  }, [persist]);

  // 時計の初期化（再開時は保存からの空白時間を中断時間に加える）
  useEffect(() => {
    if (clockRef.current) return;
    const clock = startClock();
    if (initialSession) {
      clock.accumulatedMs = initialSession.elapsedSec * 1000;
      clock.interruptedCount = Math.max(1, initialSession.interruptedCount);
      clock.interruptedMs =
        initialSession.interruptedSec * 1000
        + Math.max(0, Date.now() - Date.parse(initialSession.updatedAt));
    }
    clockRef.current = clock;
  }, [initialSession]);

  // 回答・フラグ・移動のたびに退避
  useEffect(() => {
    stateRef.current = { answers, flags, cur, activeQuestions, runTitle, isRetryWrongRun, attempt };
    persist();
  }, [answers, flags, cur, activeQuestions, runTitle, isRetryWrongRun, attempt, persist]);

  // 画面を離れたら一時停止
  useEffect(() => {
    if (finished) return;
    const onVisibility = () => (document.visibilityState === "hidden" ? pause() : resume());
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", pause);
    window.addEventListener("pageshow", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", pause);
      window.removeEventListener("pageshow", onVisibility);
    };
  }, [finished, pause, resume]);

  // アプリ内の画面移動でも一時停止（開発時の二重マウントは数えない）
  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
      queueMicrotask(() => {
        if (!aliveRef.current) pause();
      });
    };
  }, [pause]);

  /** 1 問分の結果を復習スケジュールへ記録する。失敗したら false */
  const recordQuestion = useCallback((i: number): boolean => {
    if (recordedRef.current.has(i)) return true;
    const s = stateRef.current;
    const { ok } = recordQuestionOutcome(
      s.activeQuestions[i], s.answers[i], s.flags[i], sessionMode ? s.attempt.id : undefined
    );
    if (ok) recordedRef.current.add(i);
    return ok;
  }, [sessionMode]);

  const finish = useCallback(() => {
    if (closedRef.current) return;
    closedRef.current = true;
    setDialog(null);
    const clock = clockRef.current ?? startClock();
    const secs = elapsedSecOf(clock);

    const bySub: Record<string, { correct: number; total: number }> = {};
    const wrongIds: string[] = [];
    let unansweredCount = 0;
    let correct = 0;
    activeQuestions.forEach((q, i) => {
      const ok = answers[i] === q.answer;
      if (ok) correct++;
      else if (answers[i] === null) unansweredCount++;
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
      interruptedCount: clock.interruptedCount,
      interruptedMinutes: Math.floor(clock.interruptedMs / 60_000),
      unansweredCount,
    };
    // 保存に失敗しても結果画面は必ず出す
    let failed = false;
    try {
      failed = !saveAttempt(result, {
        attemptId: attempt.id,
        recordResult: recordResult && !isRetryWrongRun,
        isPracticeMode,
        recordQuestion,
        onFinish: isRetryWrongRun ? undefined : onFinish,
      });
      clearExamSessionIfAttempt(attempt.id);
      notifyProgressChange();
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
    isPracticeMode,
    isRetryWrongRun,
    showSubjectBreakdown,
    effectiveLimit,
    attempt,
    onFinish,
    recordQuestion,
  ]);

  // タイマーは解答のたびに作り直さず、最新の finish を ref から呼ぶ
  const finishRef = useRef(finish);
  useEffect(() => {
    finishRef.current = finish;
  }, [finish]);

  // timer
  useEffect(() => {
    if (finished) return;
    const id = setInterval(() => {
      if (!clockRef.current) return;
      const e = elapsedSecOf(clockRef.current);
      setElapsed(e);
      if (effectiveLimit != null && e >= effectiveLimit) finishRef.current();
    }, 500);
    return () => clearInterval(id);
  }, [finished, effectiveLimit]);

  const answeredCount = answers.filter((a) => a !== null).length;
  const flaggedCount = flags.filter(Boolean).length;
  const unansweredLeft = total - answeredCount;

  const select = useCallback(
    (optIdx: number) => {
      if (instantFeedback && answers[cur] !== null) return;
      setAnswers((prev) => {
        const next = [...prev];
        next[cur] = optIdx;
        return next;
      });
      if (instantFeedback) {
        const q = activeQuestions[cur];
        const isCorrect = optIdx === q.answer;
        // 誤答は即記録。正答は設問を離れる時に記録して⚑を反映する
        if (!isCorrect && !recordedRef.current.has(cur)) {
          const saved = recordReviewOutcome(q.id, "wrong", sessionMode ? attempt.id : undefined);
          if (saved.ok) recordedRef.current.add(cur);
          else setSaveFailed(true);
        } else {
          recordStudyToday();
        }
        setStreak((s) => (isCorrect ? s + 1 : 0));
      }
    },
    [instantFeedback, answers, cur, activeQuestions, sessionMode, attempt]
  );

  /** 即時解説モードで、回答済みの設問を離れる前に記録を確定する */
  const settle = useCallback(
    (i: number) => {
      if (instantFeedback && stateRef.current.answers[i] !== null) recordQuestion(i);
    },
    [instantFeedback, recordQuestion]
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
      const target = Math.max(0, Math.min(total - 1, i));
      if (target !== cur) settle(cur);
      setCur(target);
      setShowGrid(false);
      requestAnimationFrame(() => topRef.current?.scrollIntoView({ behavior: "auto" }));
    },
    [total, cur, settle]
  );

  /** 現在より後ろ（末尾まで行ったら先頭）で条件に合う設問 */
  const findNext = (match: (i: number) => boolean): number | null => {
    for (let step = 1; step < total; step++) {
      const i = (cur + step) % total;
      if (match(i)) return i;
    }
    return null;
  };
  const nextUnanswered = findNext((i) => answers[i] === null);
  const nextFlagged = findNext((i) => flags[i]);

  const attemptFinish = useCallback(() => {
    if (unansweredLeft > 0) setDialog("finish");
    else finish();
  }, [unansweredLeft, finish]);

  const saveAndExit = () => {
    const before = clockRef.current && { ...clockRef.current };
    pause();
    if (!persist()) {
      // 保存できていないので画面に留まる。この中断は回数に数えない
      clockRef.current = before;
      return;
    }
    setDialog(null);
    onExit?.();
  };

  const discardAndExit = () => {
    activeQuestions.forEach((_, i) => settle(i));
    closedRef.current = true;
    clearExamSessionIfAttempt(attempt.id);
    notifyProgressChange();
    setDialog(null);
    onExit?.();
  };

  // keyboard shortcuts
  useEffect(() => {
    if (finished || dialog) return;
    const onKey = (e: KeyboardEvent) => {
      // 検索などのモーダルが開いている間は、背後の設問を操作しない
      if (document.querySelector('[role="dialog"][aria-modal="true"], dialog[open]')) return;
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
  }, [finished, dialog, cur, total, answers, select, toggleFlag, goto]);

  const retryWrongOnly = () => {
    if (!result_) return;
    const missed = activeQuestions.filter((q, i) => answers[i] !== q.answer);
    if (missed.length === 0) return;
    closedRef.current = false;
    recordedRef.current.clear();
    replaceableRef.current = undefined;
    setSessionIssue(null);
    clockRef.current = startClock();
    setAttempt({ id: createAttemptId(), startedAt: new Date().toISOString() });
    setActiveQuestions(missed);
    setRunTitle(`間違い問題リベンジ（${missed.length}問）`);
    setIsRetryWrongRun(true);
    setAnswers(Array(missed.length).fill(null));
    setFlags(Array(missed.length).fill(false));
    setCur(0);
    setStreak(0);
    setShowGrid(false);
    setGridFilter("all");
    setFinished(false);
    setResult_(null);
    setSaveFailed(false);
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
        showSubjectBreakdown={isPracticeMode || (showSubjectBreakdown && !isRetryWrongRun)}
        practice={isPracticeMode}
        canRepeat={!!practiceSettings}
        onExit={onExit}
        onRestart={onRestart}
        onReview={sessionMode === "review" ? onExit : undefined}
        onRetryWrong={result_.correct < result_.total ? retryWrongOnly : undefined}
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
  const isLast = cur === total - 1;
  const gridItems = activeQuestions
    .map((_, i) => i)
    .filter((i) =>
      gridFilter === "unanswered" ? answers[i] === null : gridFilter === "flagged" ? flags[i] : true
    );

  return (
    <div className="max-w-3xl mx-auto px-4 py-6 scroll-mt-[var(--header-h)]" ref={topRef}>
      {/* sticky header bar */}
      <div className="sticky top-[var(--header-h)] z-30 -mx-4 px-4 py-3 bg-surface/95 backdrop-blur border-b border-line mb-6">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs text-muted truncate">{runTitle}</p>
            <div className="flex flex-wrap items-center gap-x-2">
              <p className="text-sm font-bold text-ink tabular-nums">
                第 {cur + 1} / {total} 問
              </p>
              <p className="text-xs text-muted tabular-nums">回答 {answeredCount}問</p>
              {instantFeedback && streak >= 2 && (
                <span className="px-2 py-0.5 rounded-full bg-success/15 text-success text-xs font-bold tabular-nums">
                  {streak}問連続正解
                </span>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {remaining != null && (
              <div
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-sm font-bold tabular-nums ${
                  timeCritical ? "border-danger bg-danger/15 text-danger" : "border-line bg-panel text-ink"
                }`}
              >
                <ClockIcon className="w-4 h-4" />
                <span className="sr-only">残り時間</span>
                {fmtTime(remaining)}
              </div>
            )}
            <button
              type="button"
              onClick={toggleFlag}
              aria-pressed={flags[cur]}
              title="見直しフラグ (Fキー)"
              className={`hidden md:flex min-h-11 items-center gap-1 px-3 rounded-lg text-sm font-semibold border ${
                flags[cur] ? "bg-primary/15 border-primary text-ink" : "bg-panel border-line text-muted hover:text-ink"
              }`}
            >
              <FlagIcon className="w-4 h-4" />
              {flags[cur] ? "見直し中" : "見直す"}
            </button>
            <button
              type="button"
              onClick={() => setShowGrid((v) => !v)}
              aria-expanded={showGrid}
              className="hidden md:flex min-h-11 items-center gap-1 px-3 rounded-lg text-sm font-semibold bg-panel border border-line text-ink hover:bg-raised tabular-nums"
            >
              <GridIcon className="w-4 h-4" />
              一覧 {answeredCount}/{total}
              {flaggedCount > 0 ? ` · ⚑${flaggedCount}` : ""}
            </button>
          </div>
        </div>
        <div className="mt-2 h-1.5 rounded-full bg-raised overflow-hidden">
          <div className="h-full bg-primary transition-all" style={{ width: `${(answeredCount / total) * 100}%` }} />
        </div>
        {showGrid && (
          <div className="mt-3 space-y-2">
            <div className="flex flex-wrap gap-2" role="group" aria-label="問題番号の絞り込み">
              {([
                { id: "all", label: "すべて", n: total },
                { id: "unanswered", label: "未回答", n: unansweredLeft },
                { id: "flagged", label: "⚑ 見直し", n: flaggedCount },
              ] as const).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setGridFilter(f.id)}
                  aria-pressed={gridFilter === f.id}
                  className={`min-h-11 px-3 rounded-lg border text-sm font-semibold tabular-nums ${
                    gridFilter === f.id ? "bg-primary/15 border-primary text-ink" : "border-line text-muted"
                  }`}
                >
                  {f.label} {f.n}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={nextUnanswered === null}
                onClick={() => nextUnanswered !== null && goto(nextUnanswered)}
                className="min-h-11 px-3 rounded-lg bg-raised text-sm font-semibold text-ink disabled:opacity-40"
              >
                次の未回答へ
              </button>
              <button
                type="button"
                disabled={nextFlagged === null}
                onClick={() => nextFlagged !== null && goto(nextFlagged)}
                className="min-h-11 px-3 rounded-lg bg-raised text-sm font-semibold text-ink disabled:opacity-40"
              >
                次の⚑へ
              </button>
            </div>
            {gridItems.length === 0 ? (
              <p className="text-sm text-muted py-2">該当する問題はありません。</p>
            ) : (
              <div className="grid grid-cols-[repeat(auto-fill,minmax(2.75rem,1fr))] gap-1.5 max-h-[35vh] overflow-y-auto p-1">
                {gridItems.map((i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => goto(i)}
                    aria-current={i === cur ? "true" : undefined}
                    aria-label={`問${i + 1} ${answers[i] !== null ? "回答済み" : "未回答"}${flags[i] ? " 見直し" : ""}`}
                    className={`relative min-h-11 rounded-lg border text-sm font-bold tabular-nums ${
                      i === cur
                        ? "bg-primary border-primary text-on-primary"
                        : answers[i] !== null
                        ? "bg-raised border-line text-ink"
                        : "border-dashed border-line text-muted"
                    }`}
                  >
                    {i + 1}
                    {flags[i] && <span className="absolute top-0 right-0.5 text-xs" aria-hidden="true">⚑</span>}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {sessionIssue && (
        <p role="alert" className="mb-4 flex items-start gap-2 rounded-lg border border-caution p-3 text-sm text-caution">
          <AlertIcon className="w-4 h-4 mt-0.5" />
          {SESSION_ISSUE_TEXT[sessionIssue]}
        </p>
      )}

      {/* question */}
      <div className="mb-6">
        <div className="flex items-center gap-2 mb-3 flex-wrap">
          <span className="px-2 py-0.5 rounded bg-raised text-xs text-ink">
            <CategoryLabel id={q.category} />
          </span>
          {q.topic && (
            <span className="px-2 py-0.5 rounded border border-line text-xs text-muted">
              {q.topic}
            </span>
          )}
          <span className="text-xs text-muted">
            難易度 {"★".repeat(q.difficulty)}{"☆".repeat(3 - q.difficulty)}
          </span>
          {flags[cur] && (
            <span className="inline-flex items-center gap-1 text-xs font-bold text-primary">
              <FlagIcon className="w-3.5 h-3.5" />見直し
            </span>
          )}
        </div>

        <p className="text-ink text-base leading-[1.8] font-medium mb-5 whitespace-pre-wrap">
          {q.question}
        </p>

        <div className="space-y-2.5">
          {q.options.map((opt, oi) => {
            const sel = currentAns === oi;
            let cls = "bg-panel border-line text-ink hover:bg-raised";
            if (isRevealed) {
              if (oi === q.answer) cls = "bg-success/15 border-success text-ink font-semibold";
              else if (sel) cls = "bg-danger/10 border-danger text-ink";
              else cls = "border-line text-muted";
            } else if (sel) {
              cls = "bg-primary/15 border-primary text-ink font-semibold";
            }

            return (
              <button
                key={oi}
                type="button"
                onClick={() => select(oi)}
                disabled={isRevealed}
                aria-pressed={sel}
                className={`w-full min-h-12 text-left px-4 py-3 rounded-xl border text-base leading-relaxed ${cls}`}
              >
                <span className="font-mono mr-2.5 text-muted">{String.fromCharCode(65 + oi)}.</span>
                {opt}
                {isRevealed && oi === q.answer && (
                  <span className="ml-2 inline-flex items-center gap-1 text-success font-bold">
                    <CheckIcon className="w-4 h-4" />正解
                  </span>
                )}
                {isRevealed && sel && oi !== q.answer && (
                  <span className="ml-2 text-danger font-bold">✕ あなたの解答</span>
                )}
              </button>
            );
          })}
        </div>

        {/* Instant feedback explanation box */}
        {isRevealed && (
          <div className="mt-4 p-4 rounded-xl border border-info/50 bg-info/10">
            <p className={`text-sm font-bold mb-1.5 ${currentAns === q.answer ? "text-success" : "text-danger"}`}>
              {currentAns === q.answer ? "正解" : "不正解（今日の点検に登録されます）"}
            </p>
            <p className="text-sm font-bold text-info mb-1">解説</p>
            <p className="text-base text-ink leading-relaxed">{q.explanation}</p>
            <RelatedLessonLink q={q} newTab />
          </div>
        )}
      </div>

      {/* nav (md 以上。モバイルは下部の操作バー) */}
      <div className="hidden md:flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => goto(cur - 1)}
          disabled={cur === 0}
          className="min-h-11 px-4 rounded-xl text-sm font-semibold bg-panel border border-line text-ink hover:bg-raised disabled:opacity-30 disabled:cursor-not-allowed"
        >
          ← 前へ
        </button>
        <button
          type="button"
          onClick={isLast ? attemptFinish : () => goto(cur + 1)}
          className="flex-1 min-h-11 px-4 rounded-xl text-sm font-bold bg-primary text-on-primary hover:bg-primary-hover"
        >
          {isLast ? "採点・結果を見る" : "次の問題 →"}
        </button>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm text-muted">
        <span className="hidden md:inline text-xs">ショートカット: 1〜4で選択 / Fで見直しフラグ / ←→で移動</span>
        <div className="flex flex-wrap gap-x-4">
          <button type="button" onClick={attemptFinish} className="min-h-11 hover:text-ink underline">
            ここで終了して採点する
          </button>
          {onExit && (
            <button type="button" onClick={() => setDialog("exit")} className="min-h-11 hover:text-ink underline">
              中断する
            </button>
          )}
        </div>
      </div>

      {/* モバイル片手操作バー */}
      <div
        role="toolbar"
        aria-label="演習の操作"
        className="md:hidden print:hidden fixed inset-x-0 bottom-0 z-40 border-t border-line bg-panel pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-4 h-[var(--tabbar-h)]">
          <button
            type="button"
            onClick={() => goto(cur - 1)}
            disabled={cur === 0}
            className="flex flex-col items-center justify-center text-xs font-semibold text-ink disabled:opacity-30"
          >
            <ChevronLeftIcon />前へ
          </button>
          <button
            type="button"
            onClick={toggleFlag}
            aria-pressed={flags[cur]}
            className={`flex flex-col items-center justify-center text-xs font-semibold ${flags[cur] ? "bg-primary/15 text-ink" : "text-ink"}`}
          >
            <FlagIcon />⚑ {flags[cur] ? "見直し中" : "見直し"}
          </button>
          <button
            type="button"
            onClick={() => {
              setShowGrid((v) => !v);
              topRef.current?.scrollIntoView({ behavior: "auto" });
            }}
            aria-expanded={showGrid}
            className="flex flex-col items-center justify-center text-xs font-semibold text-ink tabular-nums"
          >
            <GridIcon />一覧 {answeredCount}/{total}
          </button>
          <button
            type="button"
            onClick={isLast ? attemptFinish : () => goto(cur + 1)}
            className="flex flex-col items-center justify-center text-xs font-bold bg-primary text-on-primary"
          >
            {isLast ? <CheckIcon /> : <ChevronRightIcon />}
            {isLast ? "採点" : "次へ"}
          </button>
        </div>
      </div>

      {dialog === "finish" && (
        <ConfirmDialog
          title="採点しますか？"
          message={`未回答が ${unansweredLeft} 問あります。このまま採点すると未回答は不正解扱いの点数になり、今日の点検に登録されます。`}
          onClose={() => setDialog(null)}
          actions={[
            { label: "このまま採点する", variant: "primary", onClick: finish },
            {
              label: "未回答の問題へ戻る",
              onClick: () => {
                setDialog(null);
                const i = answers[cur] === null ? cur : nextUnanswered;
                if (i !== null) goto(i);
              },
            },
          ]}
        />
      )}
      {dialog === "exit" && (
        <ConfirmDialog
          title="演習を中断しますか？"
          message={
            sessionMode ? (
              <>
                保存して中断すると、ホームの「今日」からいつでも続きを再開できます。
                {sessionIssue && (
                  <span role="alert" className="mt-2 block font-bold text-danger">
                    {SESSION_ISSUE_TEXT[sessionIssue]}
                  </span>
                )}
              </>
            ) : (
              "中断すると解答は破棄されます。"
            )
          }
          onClose={() => setDialog(null)}
          actions={[
            ...(sessionMode
              ? [{ label: "保存して中断する", variant: "primary" as const, onClick: saveAndExit }]
              : []),
            { label: "破棄して終了する", variant: "danger" as const, onClick: discardAndExit },
            { label: "解答を続ける", onClick: () => setDialog(null) },
          ]}
        />
      )}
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
  practice,
  canRepeat,
  showSubjectBreakdown,
  onExit,
  onRestart,
  onReview,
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
  practice: boolean;
  canRepeat: boolean;
  showSubjectBreakdown: boolean;
  onExit?: () => void;
  onRestart?: () => void;
  /** 復習ページ内で実行した時は、リンクではなく一覧へ戻る */
  onReview?: () => void;
  onRetryWrong?: () => void;
  topRef: React.RefObject<HTMLDivElement | null>;
  saveFailed: boolean;
}) {
  const unansweredCount = result.unansweredCount ?? 0;
  const [filter, setFilter] = useState<"wrong" | "unanswered" | "flagged" | "all">(
    result.wrongIds.length > 0 ? "wrong" : unansweredCount > 0 ? "unanswered" : "all"
  );
  const wrongSet = useMemo(() => new Set(result.wrongIds), [result.wrongIds]);
  const flaggedCount = flags.filter(Boolean).length;

  const shown = questions
    .map((q, i) => ({ q, i }))
    .filter(({ q, i }) => {
      if (filter === "wrong") return wrongSet.has(q.id);
      if (filter === "unanswered") return answers[i] === null;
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
  const interruptedMinutes = result.interruptedMinutes ?? 0;

  const filterButton = (id: typeof filter, label: string) => (
    <button
      type="button"
      onClick={() => setFilter(id)}
      aria-pressed={filter === id}
      className={`min-h-11 px-3 rounded-lg border text-sm tabular-nums ${
        filter === id ? "bg-primary/15 border-primary text-ink font-bold" : "border-line text-muted hover:text-ink"
      }`}
    >
      {label}
    </button>
  );

  const reviewLabel = practice ? "今日の点検で復習する" : "足切り科目・誤答を今日の点検で確認する";
  const reviewClass =
    "flex-1 min-w-[16rem] min-h-11 inline-flex items-center justify-center px-4 py-2 rounded-xl text-sm font-bold bg-primary text-on-primary hover:bg-primary-hover text-center";
  const secondaryClass =
    "min-h-11 px-4 rounded-xl text-sm font-semibold border border-line bg-panel text-ink hover:bg-raised";

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 scroll-mt-[var(--header-h)]" ref={topRef}>
      {saveFailed && (
        <div role="alert" className="mb-6 rounded-xl border border-danger bg-danger/10 p-4">
          <p className="flex items-center gap-2 text-sm font-bold text-danger">
            <AlertIcon className="w-4 h-4" />保存できませんでした
          </p>
          <p className="text-sm text-ink mt-1 leading-relaxed">
            この結果の一部または全部が学習履歴に残っていません。ブラウザの保存容量やプライベートモードの設定を確認してください。
          </p>
          <Link href="/dashboard" className="inline-block mt-2 text-sm font-bold text-info hover:underline">
            進捗ページで保存状態を確認する →
          </Link>
        </div>
      )}
      {/* verdict */}
      <div
        className={`rounded-2xl border p-6 text-center mb-6 ${
          practice ? "bg-panel border-line" : pass ? "bg-success/10 border-success" : "bg-danger/10 border-danger"
        }`}
      >
        <p className="text-xs text-muted mb-1">{title}</p>
        {practice ? <p className="text-sm font-bold text-ink mb-2">正答率</p> : (
          <p className={`text-sm font-bold mb-2 ${pass ? "text-success" : "text-danger"}`}>
            {pass ? "合格ライン到達" : "合格ライン未達"}
          </p>
        )}
        <p className="text-5xl font-extrabold text-ink tabular-nums">
          {result.percent}
          <span className="text-2xl text-muted ml-1">%</span>
        </p>
        <p className="text-sm text-muted mt-2 tabular-nums">
          {result.correct} / {result.total} 問正解 · 所要 {fmtTime(result.durationSec)}（平均 {avgSec}秒/問）
        </p>
        {unansweredCount > 0 && (
          <p className="text-sm font-bold text-caution mt-1 tabular-nums">未回答 {unansweredCount} 問</p>
        )}
        {interruptedMinutes >= 1 && (
          <p className="text-sm text-muted mt-1 tabular-nums">
            中断あり（{result.interruptedCount}回・{interruptedMinutes}分）
          </p>
        )}
        {!practice && (
          <p className="text-xs text-muted mt-2">
            判定基準: 全体 {PASS_LINE}% 以上
            {showSubjectBreakdown ? ` ＋ 各科目 ${SUBJECT_PASS_LINE}% 以上（足切り）` : ""}
          </p>
        )}
        {!practice && !pass && failedSubjects.length > 0 && showSubjectBreakdown && (
          <p className="text-sm text-danger mt-2 font-semibold">
            足切り: {failedSubjects.map((s) => CAT_NAME[s.category]).join("・")} が基準未満
          </p>
        )}
      </div>

      {/* actions */}
      <div className="flex flex-wrap gap-3 mb-6">
        {onReview ? (
          <button type="button" onClick={onReview} className={reviewClass}>
            {reviewLabel}
          </button>
        ) : (
          <Link href="/review" className={reviewClass}>
            {reviewLabel}
          </Link>
        )}
        {onRetryWrong && (
          <button type="button" onClick={onRetryWrong} className={`flex-1 min-w-[12rem] ${secondaryClass}`}>
            間違い・未回答の {result.total - result.correct}問を今すぐ再挑戦
          </button>
        )}
        {onRestart && (
          <button type="button" onClick={onRestart} className={`flex-1 min-w-[10rem] ${secondaryClass}`}>
            {canRepeat ? "同じ条件でもう一度" : "もう一度（新しい出題）"}
          </button>
        )}
        {onExit && (
          <button type="button" onClick={onExit} className={secondaryClass}>
            設定に戻る
          </button>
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
            <div key={d} className="rounded-xl border border-line bg-panel p-3.5 text-center tabular-nums">
              <p className="text-xs text-muted font-semibold mb-1">{label}</p>
              <p className="text-xl font-extrabold text-ink">{pct != null ? `${pct}%` : "—"}</p>
              <p className="text-xs text-muted">
                {st.total > 0 ? `${st.ok}/${st.total}問` : "出題なし"}
              </p>
            </div>
          );
        })}
      </div>

      {/* subject breakdown */}
      {showSubjectBreakdown && result.subjects.length > 0 && (
        <div className="mb-6 rounded-2xl border border-line bg-panel p-5">
          <h3 className="text-sm font-bold text-ink mb-4">科目別スコア{!practice && `（足切りライン ${SUBJECT_PASS_LINE}%）`}</h3>
          <div className="space-y-3.5">
            {result.subjects.map((s) => (
              <div key={s.category}>
                <div className="flex flex-wrap items-center justify-between text-sm mb-1 gap-x-2">
                  <span className="text-ink font-medium"><CategoryLabel id={s.category} /></span>
                  <div className="flex items-center gap-2 tabular-nums">
                    <span className={practice || s.passed ? "text-muted" : "text-danger font-bold"}>
                      {s.correct}/{s.total}（{s.percent}%）{practice || s.passed ? "" : " 足切り"}
                    </span>
                    {!practice && !s.passed && (
                      <Link href={`/learn/${grade}/${s.category}`} className="text-xs text-info hover:underline">
                        テキスト復習 →
                      </Link>
                    )}
                  </div>
                </div>
                <div className="relative h-2.5 rounded-full bg-raised overflow-hidden">
                  <div
                    className={`h-full transition-all ${practice ? "bg-info" : s.passed ? "bg-success" : "bg-danger"}`}
                    style={{ width: `${s.percent}%` }}
                  />
                  {!practice && <div
                    className="absolute top-0 bottom-0 w-0.5 bg-caution"
                    style={{ left: `${SUBJECT_PASS_LINE}%` }}
                    title={`足切りライン ${SUBJECT_PASS_LINE}%`}
                  />}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* review list */}
      <h3 className="text-base font-bold text-ink mb-2">解答と詳細解説</h3>
      <div className="flex flex-wrap gap-2 mb-3">
        {filterButton("wrong", `間違い（${result.wrongIds.length}）`)}
        {unansweredCount > 0 && filterButton("unanswered", `未回答（${unansweredCount}）`)}
        {flaggedCount > 0 && filterButton("flagged", `⚑ 見直し（${flaggedCount}）`)}
        {filterButton("all", `すべて（${result.total}）`)}
      </div>
      {shown.length === 0 ? (
        <p className="text-sm text-success py-6 text-center">該当する問題はありません。</p>
      ) : (
        <div className="space-y-3">
          {shown.map(({ q, i }) => {
            const user = answers[i];
            const ok = user === q.answer;
            return (
              <div
                key={`${q.id}-${i}`}
                className={`rounded-xl border bg-panel p-4 ${ok ? "border-line" : user === null ? "border-caution/60" : "border-danger/60"}`}
              >
                <div className="mb-2">
                  <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted">
                    <span className="tabular-nums">Q{i + 1}</span>
                    <CategoryLabel id={q.category} />
                    {q.topic && <span>{q.topic}</span>}
                    <span>{"★".repeat(q.difficulty)}</span>
                    {flags[i] && <span className="text-primary font-bold">⚑ 見直し</span>}
                  </p>
                </div>
                <p className="text-base text-ink leading-relaxed mb-3 whitespace-pre-wrap">{q.question}</p>
                <div className="space-y-1.5 mb-3">
                  {q.options.map((opt, oi) => {
                    const isAns = oi === q.answer;
                    const isUser = oi === user;
                    let cls = "text-muted";
                    if (isAns) cls = "text-success font-semibold";
                    else if (isUser) cls = "text-danger line-through";
                    return (
                      <p key={oi} className={`text-sm ${cls}`}>
                        <span className="font-mono mr-1.5">{String.fromCharCode(65 + oi)}.</span>
                        {opt}
                        {isAns && <span className="ml-2">✓ 正解</span>}
                        {isUser && !isAns && <span className="ml-2">← あなたの解答</span>}
                      </p>
                    );
                  })}
                  {user === null && <p className="text-sm text-caution">（未回答）</p>}
                </div>
                <p className="text-sm text-ink leading-relaxed rounded-lg p-3 border border-info/40 bg-info/10">
                  <span className="font-bold text-info">解説：</span>
                  {q.explanation}
                </p>
                <RelatedLessonLink q={q} />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
