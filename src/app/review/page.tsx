"use client";

import { Suspense, useEffect, useEffectEvent, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { ExamRunner } from "@/components/exam-runner";
import { ResumeSessionCard } from "@/components/home-resume-banner";
import { useStartGuard } from "@/components/use-start-guard";
import { useResumeParam } from "@/components/use-resume-param";
import { CategoryIcon, TagIcon } from "@/components/icons";
import { RelatedLessonLink } from "@/components/related-lesson-link";
import type { ExamSession } from "@/lib/exam-session";
import { getDueQuestions } from "@/lib/exam-runtime";
import { FLASHCARD_GRADE_MAP, filterDueByCategory, flashcardDueHref } from "@/lib/flashcard-data";
import { reviewParams } from "@/lib/study-roadmap";
import { chipClass } from "@/lib/ui";
import { useOnTargetGradeChange } from "@/lib/client-state";
import {
  getAnswerStat,
  getDailyReviewLimit,
  getDueFlashcards,
  getTargetGrade,
  getWrongQuestionIds,
  type AnswerStat,
} from "@/lib/progress";
import { getQuestionsByIds, shuffle, shuffleQuestionOptions } from "@/lib/question-bank";
import type { BankQuestion } from "@/lib/exam-types";
import { CATEGORIES, type CategoryId, type Grade } from "@/lib/lessons-data";

const CAT_NAME: Record<string, string> = Object.fromEntries(
  CATEGORIES.map((c) => [c.id, c.name])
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

function ReviewCard({ q, stat }: { q: BankQuestion; stat: AnswerStat | null }) {
  const [open, setOpen] = useState(false);
  const panelId = `review-answer-${q.id}`;
  return (
    <div className="rounded-xl border border-line bg-panel p-4">
      <div className="flex flex-wrap items-center gap-2 mb-2 text-xs">
        <span className="px-2 py-0.5 rounded border border-line font-bold text-ink">
          {q.grade}級
        </span>
        <span className="px-2 py-0.5 rounded bg-raised text-ink">{CAT_NAME[q.category]}</span>
        {stat && (
          <span className="text-muted tabular-nums">
            正 {stat.correct} / 誤 {stat.wrong}
          </span>
        )}
      </div>
      <p className="text-base text-ink leading-relaxed mb-3 whitespace-pre-wrap">{q.question}</p>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={panelId}
        className="min-h-11 px-3 rounded-lg text-sm font-semibold border border-line text-ink hover:bg-raised"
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
                  className={`text-sm ${oi === q.answer ? "text-success font-semibold" : "text-muted"}`}
                >
                  <span className="font-mono mr-1.5">{String.fromCharCode(65 + oi)}.</span>
                  {opt}
                  {oi === q.answer && <span className="ml-2">✓ 正解</span>}
                </p>
              ))}
            </div>
            <p className="text-sm text-ink leading-relaxed rounded-lg p-3 border border-info/40 bg-info/10">
              <span className="font-semibold text-info">解説：</span>
              {q.explanation}
            </p>
            <RelatedLessonLink q={q} />
          </div>
        )}
      </div>
    </div>
  );
}

interface Run {
  questions: BankQuestion[];
  title: string;
  restart: () => void;
  initialSession?: ExamSession;
}

function ReviewPageInner() {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const [ready, setReady] = useState(false);
  const [questions, setQuestions] = useState<BankQuestion[]>([]);
  const [run, setRun] = useState<(Run & { seq: number }) | null>(null);
  const [gradeFilter, setGradeFilter] = useState<GradeFilter>("all");
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>("all");
  const { guard, dialog } = useStartGuard();
  useOnTargetGradeChange((g) => setGradeFilter(g ?? "all"));
  // 同じ並びになっても「もう一度」で ExamRunner を作り直すための通し番号
  const runSeq = useRef(0);

  const load = () => {
    const list = getQuestionsByIds(getWrongQuestionIds());
    setQuestions(list);
    return list;
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 静的書き出しの HTML と一致させるため localStorage はマウント後に読む
    load();
    setReady(true);
  }, []);

  const begin = (next: Run) => {
    runSeq.current += 1;
    setRun({ ...next, seq: runSeq.current });
    window.scrollTo(0, 0);
  };

  /** 期限が来た項目を優先順のまま出題する（今日の点検） */
  const runDue = (grade: GradeFilter, category: CategoryFilter, limit: number) => {
    const due = getDueQuestions(
      grade === "all" ? undefined : grade,
      category === "all" ? undefined : category
    ).slice(0, limit);
    if (due.length === 0) {
      setRun(null);
      return;
    }
    begin({
      questions: due.map(shuffleQuestionOptions),
      title: `今日の点検（${due.length}問）`,
      restart: () => runDue(grade, category, limit),
    });
  };

  /** 誤答リスト全体からのランダムな復習テスト */
  const runWrong = (grade: GradeFilter, category: CategoryFilter) => {
    const source = applyFilter(load(), grade, category);
    if (source.length === 0) {
      setRun(null);
      return;
    }
    const picked = shuffle(source).slice(0, MAX_PER_RUN);
    begin({
      questions: picked,
      title: `復習テスト（${picked.length}問）`,
      restart: () => runWrong(grade, category),
    });
  };

  useResumeParam("review", (session, restored) => {
    begin({
      questions: restored,
      title: session.title,
      restart: () => runDue(session.grade, "all", restored.length),
      initialSession: session,
    });
  });

  const startDueFromHome = useEffectEvent((grade: GradeFilter, category: CategoryFilter, limit: number) => {
    guard(() => runDue(grade, category, limit));
  });

  useEffect(() => {
    const { grade, category, limit } = reviewParams(searchParams, getTargetGrade(), getDailyReviewLimit());
    // eslint-disable-next-line react-hooks/set-state-in-effect -- URL と端末の受験級から初期フィルターを同期する
    setGradeFilter(grade);
    setCategoryFilter(category);
    if (limit === null) return;
    startDueFromHome(grade, category, limit);
    const next = new URLSearchParams(searchParams.toString());
    next.delete("start");
    window.history.replaceState(null, "", next.size ? `${pathname}?${next}` : pathname);
  }, [searchParams, pathname]);

  if (run) {
    return (
      <ExamRunner
        key={run.seq}
        sessionMode="review"
        initialSession={run.initialSession}
        questions={run.questions}
        grade={run.questions[0].grade}
        timeLimitSec={null}
        title={run.title}
        examId="review"
        recordResult={false}
        showSubjectBreakdown={false}
        onExit={() => {
          load();
          setRun(null);
          window.scrollTo(0, 0);
        }}
        onRestart={run.restart}
      />
    );
  }

  if (!ready) {
    return <div className="max-w-3xl mx-auto px-4 py-10 text-muted">読み込み中…</div>;
  }

  const filtered = applyFilter(questions, gradeFilter, categoryFilter);
  const dueCount = getDueQuestions(
    gradeFilter === "all" ? undefined : gradeFilter,
    categoryFilter === "all" ? undefined : categoryFilter
  ).length;
  const dailyLimit = getDailyReviewLimit();
  const dueFlashcards = filterDueByCategory(
    getDueFlashcards({
      grade: gradeFilter === "all" ? undefined : gradeFilter,
      cardGradeMap: FLASHCARD_GRADE_MAP,
    }).queue,
    categoryFilter
  ).length;

  const byCat: Record<string, BankQuestion[]> = {};
  for (const q of filtered) {
    (byCat[q.category] ??= []).push(q);
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-10">
      {dialog}
      <h1 className="text-2xl sm:text-3xl font-extrabold text-ink mb-2">今日の点検・復習</h1>
      <p className="text-muted text-sm mb-6">
        間違えた問題・迷った問題には自動で「エフ（荷札）」が付きます。期限が来たものから解き直して外していきましょう。
      </p>

      <ResumeSessionCard className="mb-6" />

      <div className="space-y-2.5 mb-5">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="級で絞り込む">
          <span className="text-xs text-muted w-10">級</span>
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
          <span className="text-xs text-muted w-10">科目</span>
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

      <section className="rounded-2xl border border-line bg-panel p-5 mb-8">
        <h2 className="flex items-center gap-2 text-sm font-bold text-ink mb-1">
          <TagIcon className="w-4 h-4 text-primary" />今日の点検（エフ取り）
        </h2>
        {dueCount === 0 ? (
          <p className="text-sm text-muted">
            {dueFlashcards > 0 ? "問題の期限が来ている項目はありません。" : "いま期限が来ている項目はありません。"}
          </p>
        ) : (
          <>
            <p className="text-sm text-muted mb-3">
              期限が来た項目 <span className="text-2xl font-extrabold text-ink tabular-nums">{dueCount}</span> 件
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => guard(() => runDue(gradeFilter, categoryFilter, dailyLimit))}
                className="min-h-12 flex-1 min-w-[14rem] px-5 rounded-xl bg-primary hover:bg-primary-hover text-on-primary font-bold text-sm tabular-nums"
              >
                エフ取り点検を始める（最大{dailyLimit}問）
              </button>
              <button
                type="button"
                onClick={() => guard(() => runDue(gradeFilter, categoryFilter, 5))}
                className="min-h-12 px-5 rounded-xl border border-line text-ink hover:bg-raised font-semibold text-sm"
              >
                3分だけ（5問）
              </button>
            </div>
          </>
        )}
        {dueFlashcards > 0 && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line px-4 py-2 text-sm">
            <p className="text-ink tabular-nums">
              暗記カードの期限到来：<span className="font-extrabold">{dueFlashcards}</span>枚
            </p>
            <Link
              href={flashcardDueHref(gradeFilter, categoryFilter)}
              className="inline-flex min-h-11 items-center font-semibold text-info hover:underline"
            >
              暗記カードで点検する →
            </Link>
          </div>
        )}
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="text-base font-bold text-ink">間違えた問題の一覧</h2>
          <p className="text-xs text-muted tabular-nums">
            {filtered.length} 問{filtered.length !== questions.length && `（全 ${questions.length} 問中）`}・正解を重ねると外れます
          </p>
        </div>
        {filtered.length > 0 && (
          <button
            type="button"
            onClick={() => guard(() => runWrong(gradeFilter, categoryFilter))}
            className="min-h-11 px-4 rounded-xl border border-line text-ink hover:bg-raised font-semibold text-sm"
          >
            一覧から復習テスト（最大{MAX_PER_RUN}問） →
          </button>
        )}
      </div>

      {questions.length === 0 ? (
        <div className="rounded-2xl border border-line bg-panel p-8 text-center">
          <p className="text-ink mb-1">間違えた問題はありません。</p>
          <p className="text-muted text-sm mb-5">
            模試やクイズで間違えるとここに記録されます。
          </p>
          <div className="flex flex-wrap gap-3 justify-center">
            <Link href="/exam" className="inline-flex min-h-11 items-center px-4 rounded-xl bg-primary text-on-primary font-bold text-sm">
              本番モードを受ける
            </Link>
            <Link href="/quiz" className="inline-flex min-h-11 items-center px-4 rounded-xl border border-line text-ink font-semibold text-sm">
              ランダムクイズ
            </Link>
          </div>
        </div>
      ) : (
        <>
          {filtered.length === 0 && (
            <p className="text-sm text-muted py-6 text-center">この条件に当てはまる問題はありません。</p>
          )}

          {CATEGORIES.filter((c) => byCat[c.id]?.length).map((c) => (
            <section key={c.id} className="mb-8">
              <h3 className="flex items-center gap-2 text-sm font-bold text-ink mb-3">
                <CategoryIcon id={c.id} className="w-4 h-4" />
                {CAT_NAME[c.id]} <span className="text-muted font-normal tabular-nums">（{byCat[c.id].length}）</span>
              </h3>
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

export default function ReviewPage() {
  return (
    <Suspense fallback={<div className="max-w-3xl mx-auto px-4 py-10 text-muted">読み込み中…</div>}>
      <ReviewPageInner />
    </Suspense>
  );
}
