"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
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
  buildPracticeSetFrom,
  getBankQuestions,
  getBankStats,
  type QuestionPriority,
} from "@/lib/question-bank";
import type { BankQuestion } from "@/lib/exam-types";
import { CATEGORIES, type Grade, type CategoryId } from "@/lib/lessons-data";
import { getAnswerLog, getTargetGrade } from "@/lib/progress";
import { getLessonById, getQuestionsForLesson } from "@/lib/lesson-question-map";
import { QuizPracticeBuilder, practiceChoice } from "@/components/quiz-practice-builder";
import {
  buildQuizPractice, PRACTICE_COUNTS as COUNTS, PRACTICE_ID, type QuizPracticeSettings,
} from "@/lib/quiz-practice-settings";

function QuizPageInner() {
  const searchParams = useSearchParams();
  const [grade, setGrade] = useState<Grade | "all">("all");
  const [category, setCategory] = useState<CategoryId | "all">("all");
  const [difficulty, setDifficulty] = useState<1 | 2 | 3 | "all">("all");
  const [priority, setPriority] = useState<QuestionPriority>("unseen");
  const [instantFeedback, setInstantFeedback] = useState(true);
  const [shuffleOpts, setShuffleOpts] = useState(true);
  const [count, setCount] = useState(10);
  const [practice, setPractice] = useState<QuizPracticeSettings | null>(null);
  const [run, setRun] = useState<BankQuestion[] | null>(null);
  const [resumed, setResumed] = useState<ExamSession | null>(null);
  // 同じ問題が選ばれても「もう一度」で ExamRunner を作り直すための通し番号
  const [runNonce, setRunNonce] = useState(0);
  const { guard, dialog } = useStartGuard();
  // 出題中に切り替えても、実行中の演習の級は変えない
  // 講義の絞り込みは URL の ?lesson= だけを状態源にする（存在しない id は無視）
  const lessonParam = searchParams.get("lesson");
  const lesson = getLessonById(lessonParam ?? "");
  const lessonPool = useMemo(() => (lesson ? getQuestionsForLesson(lesson.id) : []), [lesson]);

  const clearLesson = () => {
    if (lessonParam === null) return;
    // 解除後の画面状態は講義の級・科目（または直後に選んだ値）なので、
    // 食い違う grade / category も URL から外して画面状態と一致させる
    const url = new URL(window.location.href);
    url.searchParams.delete("lesson");
    url.searchParams.delete("grade");
    url.searchParams.delete("category");
    window.history.replaceState(null, "", url.pathname + url.search + url.hash);
  };

  // 出題中に切り替えても、実行中の演習の級は変えない
  useOnTargetGradeChange((g) => {
    if (run) return;
    setGrade(g ?? "all");
    if (practice && g) setPractice({ ...practice, grade: g });
    clearLesson();
  });

  const gradeParam = searchParams.get("grade");
  const categoryParam = searchParams.get("category");
  const paramsApplied = useRef(false);
  useEffect(() => {
    // 受験級の既定値は初回だけ。解除で grade が URL から消えても画面状態は上書きしない
    const first = !paramsApplied.current;
    paramsApplied.current = true;
    const g = gradeParam ?? (first ? getTargetGrade() : null);
    // URL クエリと localStorage の受験級はマウント後に反映する
    if (g === "1" || g === "2") setGrade(g);
    if (categoryParam && CATEGORIES.some((x) => x.id === categoryParam)) {
      setCategory(categoryParam as CategoryId);
    }
  }, [gradeParam, categoryParam]);

  // 上の effect より後に置き、講義指定があれば級・科目を講義側に合わせる
  useEffect(() => {
    const target = getLessonById(lessonParam ?? "");
    if (!target) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- URL クエリはマウント後に反映する
    setPractice(null);
    setGrade(target.grade);
    setCategory(target.category);
    setDifficulty("all");
  }, [lessonParam]);

  const stats = getBankStats();

  const pool = useMemo(() => {
    if (lesson) {
      return lessonPool.filter((q) => difficulty === "all" || q.difficulty === difficulty);
    }
    const filter: { grade?: Grade; category?: CategoryId; difficulty?: 1 | 2 | 3 } = {};
    if (grade !== "all") filter.grade = grade;
    if (category !== "all") filter.category = category;
    if (difficulty !== "all") filter.difficulty = difficulty;
    return getBankQuestions(filter);
  }, [lesson, lessonPool, grade, category, difficulty]);
  const matchingCount = pool.length;

  // 講義の関連問題が 30 問未満なら、選べる問題数を該当数で打ち切る
  const maxCount = COUNTS[COUNTS.length - 1];
  const countOptions =
    lesson && matchingCount > 0 && matchingCount < maxCount
      ? [
          ...COUNTS.filter((n) => n < matchingCount).map((n) => ({
            value: n,
            label: `${n}問`,
            active: count === n,
          })),
          { value: maxCount, label: `全${matchingCount}問`, active: count >= matchingCount },
        ]
      : COUNTS.map((n) => ({ value: n, label: `${n}問`, active: count === n }));

  const startNow = () => {
    const answerLog = getAnswerLog();
    const picked = practice
      ? buildQuizPractice(practice, answerLog)
      : buildPracticeSetFrom(pool, count, { priority, answerLog, shuffleOptions: shuffleOpts });
    if (picked.length === 0) return;
    setResumed(null);
    setRun(picked);
    setRunNonce((n) => n + 1);
    window.scrollTo(0, 0);
  };

  const start = () => guard(startNow);

  useResumeParam("quiz", (session, questions) => {
    setPractice(session.practiceSettings ?? null);
    if (!session.practiceSettings) setInstantFeedback(session.instantFeedback);
    setResumed(session);
    setRun(questions);
    setRunNonce((n) => n + 1);
  });

  if (run && run.length > 0) {
    const custom = !!practice || resumed?.examId === PRACTICE_ID;
    const runGrade = resumed?.grade ?? practice?.grade ?? (grade === "all" ? run[0].grade : grade);
    const instant = resumed?.instantFeedback ?? practice?.instantFeedback ?? instantFeedback;
    return (
      <>
        {dialog}
        <ExamRunner
          key={runNonce}
          sessionMode="quiz"
          initialSession={resumed}
          questions={run}
          grade={runGrade}
          timeLimitSec={null}
          title={
            resumed?.title ??
            (practice ? `${runGrade}級 短時間演習（${run.length}問）` : lesson
              ? `${lesson.title} 関連演習（${run.length}問）`
              : `${instant ? "一問一答クイズ" : "確認テスト"}（${run.length}問）`)
          }
          examId={custom ? PRACTICE_ID : "quiz"}
          isPracticeMode={custom}
          practiceSettings={practice ?? undefined}
          recordResult={false}
          showSubjectBreakdown={new Set(run.map((q) => q.category)).size > 1}
          instantFeedback={instant}
          onExit={() => {
            setRun(null);
            setResumed(null);
            window.scrollTo(0, 0);
          }}
          onRestart={custom && !practice ? undefined : start}
        />
      </>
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

      {!lesson && (
        <div role="group" aria-label="出題範囲の選び方" className="grid grid-cols-2 gap-2 mb-4">
          <button type="button" className={practiceChoice(!practice)} aria-pressed={!practice}
            onClick={() => setPractice(null)}>
            単一科目・全科目
          </button>
          <button type="button" className={practiceChoice(!!practice)} aria-pressed={!!practice}
            onClick={() => setPractice(practice ?? {
              grade: grade === "all" ? "2" : grade,
              categories: category === "all" ? [] : [category],
              difficulty: "all", priority: "balanced", count: 10, instantFeedback: true,
            })}>
            科目を組み合わせる
          </button>
        </div>
      )}
      {practice && !lesson ? (
        <QuizPracticeBuilder settings={practice} onChange={setPractice} onStart={start} />
      ) : (
      <div className="space-y-6 p-5 sm:p-6 bg-panel rounded-2xl border border-line">
        {lesson && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-info/50 bg-info/10 px-4 py-3">
            <p className="min-w-0 flex-1 basis-56 text-sm font-bold leading-relaxed text-ink [word-break:auto-phrase]">
              <span className="text-info">対象講義：</span>
              {lesson.title}（{lessonPool.length}問）
              <span className="block text-xs font-normal text-muted">
                {lesson.grade}級・第{lesson.order}講の関連問題だけを出題します
              </span>
            </p>
            <button
              type="button"
              onClick={clearLesson}
              aria-label="講義の絞り込みを解除"
              className="min-h-11 min-w-11 px-4 rounded-lg border border-line bg-panel text-sm font-semibold text-ink hover:bg-raised"
            >
              解除
            </button>
          </div>
        )}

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
                onClick={() => {
                  if (g !== grade) clearLesson();
                  setGrade(g);
                }}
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
              onClick={() => {
                if (category !== "all") clearLesson();
                setCategory("all");
              }}
              aria-pressed={category === "all"}
              className={`${chipClass(category === "all")}`}
            >
              全科目
            </button>
            {CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  if (category !== c.id) clearLesson();
                  setCategory(c.id);
                }}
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
              {countOptions.map((o) => (
                <button
                  key={o.label}
                  type="button"
                  onClick={() => setCount(o.value)}
                  aria-pressed={o.active}
                  className={chipClass(o.active)}
                >
                  {o.label}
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
      )}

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
