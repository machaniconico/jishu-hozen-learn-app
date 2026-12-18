"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ResumeSessionCard } from "@/components/home-resume-banner";
import {
  BoltIcon,
  BookIcon,
  CalculatorIcon,
  CardsIcon,
  ClockIcon,
  DocumentIcon,
  PencilIcon,
  TagIcon,
  WrenchIcon,
} from "@/components/icons";
import { notifyProgressChange, subscribeProgress } from "@/lib/client-state";
import { getDueQuestions, loadResumableSession } from "@/lib/exam-runtime";
import { FLASHCARD_GRADE_MAP, flashcardDueHref } from "@/lib/flashcard-data";
import { ALL_LESSONS, CATEGORIES, getCategoryStorageId, type Grade, type Lesson } from "@/lib/lessons-data";
import {
  getProgressSnapshot,
  jstDateKey,
  getBookmarks,
  getDailyReviewLimit,
  getDaysUntilExam,
  getDueFlashcards,
  getExamResults,
  getLastLesson,
  getStreak,
  getStudyDays,
  setTargetGrade,
} from "@/lib/progress";
import { buildStudyRoadmap, prioritySubject } from "@/lib/study-roadmap";

function gradeLessons(grade: Grade): Lesson[] {
  const order = CATEGORIES.map((c) => c.id);
  return ALL_LESSONS.filter((l) => l.grade === grade).sort(
    (a, b) => order.indexOf(a.category) - order.indexOf(b.category) || a.order - b.order
  );
}

/** 画面に必要な学習状態を localStorage からまとめて読む */
function readSnapshot() {
  const snapshot = getProgressSnapshot();
  const target = snapshot.progress?.targetGrade ?? null;
  const lastLesson = getLastLesson();
  const grade: Grade = target ?? lastLesson?.grade ?? "2";
  const lessons = gradeLessons(grade);
  const done = new Set(lessons.filter((l) =>
    snapshot.progress?.categories[getCategoryStorageId(grade, l.category)]?.lessons[l.id]
  ).map((l) => l.id));
  const last = lessons.find((l) => l.id === lastLesson?.lessonId);
  const resume = last && !done.has(last.id) ? last : undefined;
  const hasHistory =
    getStudyDays().length > 0
    || lastLesson !== null
    || done.size > 0
    || getExamResults().length > 0
    || Object.keys(snapshot.progress?.answerLog ?? {}).length > 0
    || getBookmarks().length > 0
    || loadResumableSession() !== null;
  return {
    priority: prioritySubject(buildStudyRoadmap(grade, snapshot, jstDateKey())),
    target,
    grade,
    hasHistory,
    total: lessons.length,
    completed: done.size,
    nextLesson: resume ?? lessons.find((l) => !done.has(l.id)) ?? null,
    isResume: resume !== undefined,
    dueCount: getDueQuestions(target ?? undefined).length,
    dueFlashcardCount: getDueFlashcards({
      grade: target ?? undefined,
      cardGradeMap: FLASHCARD_GRADE_MAP,
    }).total,
    dailyLimit: getDailyReviewLimit(),
    daysLeft: getDaysUntilExam(),
    streak: getStreak(),
  };
}

function pickGrade(grade: Grade) {
  if (!setTargetGrade(grade).ok) {
    window.alert("受験級を保存できませんでした。ブラウザの保存設定を確認してください。");
    return;
  }
  notifyProgressChange();
}

function GradePicker() {
  return (
    <section aria-labelledby="pick-grade">
      <h2 id="pick-grade" className="text-lg font-bold text-ink mb-3">受験する級を選ぶ</h2>
      <div className="grid sm:grid-cols-2 gap-3">
        {([
          { g: "2", note: "現場オペレーター向けの基礎" },
          { g: "1", note: "リーダー・指導者向けの応用" },
        ] as const).map(({ g, note }) => (
          <button
            key={g}
            type="button"
            onClick={() => pickGrade(g)}
            className="min-h-28 rounded-2xl border-2 border-line bg-panel px-5 py-4 text-left hover:border-primary hover:bg-raised"
          >
            <span className="block text-4xl font-extrabold text-ink tabular-nums">{g}級</span>
            <span className="block text-sm text-muted mt-1">{note}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

interface Stats {
  lessonCount: number;
  questionCount: number;
}

function FirstVisit({ lessonCount, questionCount, prerender }: Stats & { prerender: boolean }) {
  return (
    <div className={`max-w-2xl mx-auto px-4 py-10 ${prerender ? "first-visit-prerender" : ""}`}>
      <h1 className="text-2xl sm:text-3xl font-extrabold text-ink mb-4">自主保全士 1級・2級 検定対策</h1>
      <ul className="space-y-1 text-base text-muted mb-8 tabular-nums">
        <li>図解テキスト{lessonCount}講と解説付き問題{questionCount}問（非公式・無料・登録不要）</li>
        <li>間違えた問題は「今日の点検」に自動でたまり、期限順に解き直せます</li>
        <li>学習記録はこのブラウザにだけ保存されます</li>
      </ul>
      <GradePicker />
      <div className="mt-6 flex flex-wrap gap-x-6 text-sm">
        <Link href="/grade/2" className="inline-flex min-h-11 items-center text-info hover:underline">2級の目次を見る →</Link>
        <Link href="/grade/1" className="inline-flex min-h-11 items-center text-info hover:underline">1級の目次を見る →</Link>
      </div>
    </div>
  );
}

export function HomeToday(stats: Stats) {
  const [snap, setSnap] = useState<ReturnType<typeof readSnapshot> | null>(null);

  useEffect(() => {
    const refresh = () => setSnap(readSnapshot());
    refresh();
    return subscribeProgress(refresh);
  }, []);

  if (!snap) return <FirstVisit {...stats} prerender />;
  if (!snap.target && !snap.hasHistory) return <FirstVisit {...stats} prerender={false} />;

  const { grade, target, nextLesson } = snap;
  const percent = snap.total > 0 ? Math.round((snap.completed / snap.total) * 100) : 0;
  const today = new Date().toLocaleDateString("ja-JP", {
    timeZone: "Asia/Tokyo",
    month: "long",
    day: "numeric",
    weekday: "short",
  });
  const links = [
    { href: `/grade/${grade}`, label: "テキスト", Icon: BookIcon },
    { href: `/quiz?grade=${grade}`, label: "一問一答", Icon: BoltIcon },
    { href: `/exam?grade=${grade}`, label: "模試", Icon: ClockIcon },
    { href: "/past-exam", label: "予想模試", Icon: DocumentIcon },
    { href: "/calc-drill", label: "計算ドリル", Icon: CalculatorIcon },
    { href: "/practical", label: "実技（記述）", Icon: WrenchIcon },
    { href: "/glossary", label: "用語集", Icon: PencilIcon },
    { href: "/flashcards", label: "暗記カード", Icon: CardsIcon },
  ];
  const primaryLink =
    "inline-flex min-h-12 items-center justify-center px-5 rounded-xl bg-primary hover:bg-primary-hover text-on-primary text-sm font-bold";

  return (
    <div className="max-w-2xl mx-auto px-4 py-8 space-y-4">
      <div>
        <h1 className="text-2xl font-extrabold text-ink">今日</h1>
        <p className="text-sm text-muted tabular-nums">
          {today}
          {target && ` · ${target}級`}
          {snap.daysLeft !== null && snap.daysLeft >= 0 && ` · 試験まであと${snap.daysLeft}日`}
          {snap.streak > 0 && ` · ${snap.streak}日連続`}
        </p>
      </div>

      {!target && <GradePicker />}

      {/* (a) 再開 */}
      <ResumeSessionCard />

      {/* (b) 今日の点検 */}
      <section className="rounded-2xl border border-line bg-panel p-5">
        <h2 className="flex items-center gap-2 text-base font-bold text-ink mb-1">
          <TagIcon className="w-5 h-5 text-primary" />今日の点検（要復習・エフ取り）
        </h2>
        {snap.dueCount === 0 ? (
          <>
            <p className="text-sm text-muted mb-3">
              {snap.dueFlashcardCount > 0
                ? "問題の期限が来ている項目はありません。"
                : "いま期限が来ている項目はありません。"}
            </p>
            {snap.dueFlashcardCount === 0 && (
              <Link href={`/quiz?grade=${grade}`} className="inline-flex min-h-11 items-center text-sm text-info hover:underline">
                一問一答で新しい問題に取り組む →
              </Link>
            )}
          </>
        ) : (
          <>
            <p className="text-sm text-muted mb-3">
              {target ? `${target}級の` : ""}期限が来た項目{" "}
              <span className="text-3xl font-extrabold text-ink tabular-nums">{snap.dueCount}</span> 件
            </p>
            <div className="flex flex-wrap gap-2">
              <Link href="/review?start=daily" className={`flex-1 min-w-[14rem] tabular-nums ${primaryLink}`}>
                今日の点検を始める（最大{snap.dailyLimit}問）
              </Link>
              <Link
                href="/review?start=5"
                className="inline-flex min-h-12 items-center justify-center px-5 rounded-xl border border-line text-ink hover:bg-raised text-sm font-semibold"
              >
                3分だけ（5問）
              </Link>
            </div>
          </>
        )}
        {snap.dueFlashcardCount > 0 && (
          <Link
            href={flashcardDueHref(target ?? "all")}
            className="mt-3 flex min-h-12 items-center justify-between gap-2 rounded-xl border border-line px-4 text-sm font-semibold text-ink hover:border-primary hover:bg-raised tabular-nums"
          >
            <span>暗記カードの点検（{snap.dueFlashcardCount}枚）</span>
            <span aria-hidden="true">→</span>
          </Link>
        )}
      </section>

      {/* (c) 続きの講義 */}
      <section className="rounded-2xl border border-line bg-panel p-5">
        <h2 className="flex items-center gap-2 text-base font-bold text-ink mb-2">
          <BookIcon className="w-5 h-5 text-primary" />続きの講義
        </h2>
        {nextLesson ? (
          <>
            <p className="text-xs text-muted">
              {snap.isResume ? "前回の続き" : "次の未完了講義"} · {nextLesson.grade}級{" "}
              {CATEGORIES.find((c) => c.id === nextLesson.category)?.name}
            </p>
            <p className="text-base font-bold text-ink mb-3">{nextLesson.title}</p>
            <Link href={`/learn/${nextLesson.grade}/${nextLesson.category}/${nextLesson.id}`} className={primaryLink}>
              講義を開く →
            </Link>
          </>
        ) : (
          <p className="text-sm text-success font-bold">{grade}級の講義はすべて完了しています。</p>
        )}
      </section>

      {snap.priority && (
        <Link href={snap.priority.action.href} className="flex min-h-11 flex-wrap items-center justify-between gap-x-3 rounded-lg px-2 py-2 text-sm text-ink hover:bg-raised hover:underline">
          <span className="tabular-nums">{grade}級 {snap.priority.name} · {snap.priority.due ? `期限到来 ${snap.priority.due}問` : "重点復習"}</span>
          <span className="font-semibold text-info">{snap.priority.action.label} →</span>
        </Link>
      )}

      <section className="pt-4" aria-label={`${grade}級の進捗と演習`}>
        <div className="flex items-center justify-between text-sm mb-1.5">
          <h2 className="font-bold text-ink">{grade}級テキストの進捗</h2>
          <span className="text-muted tabular-nums">{snap.completed} / {snap.total} 講（{percent}%）</span>
        </div>
        <div className="h-2.5 rounded-full bg-raised overflow-hidden mb-5">
          <div className="h-full bg-success" style={{ width: `${percent}%` }} />
        </div>
        <ul className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {links.map(({ href, label, Icon }) => (
            <li key={href}>
              <Link
                href={href}
                className="flex min-h-16 flex-col items-center justify-center gap-1 rounded-xl border border-line bg-panel px-2 py-3 text-sm font-semibold text-ink hover:border-primary hover:bg-raised"
              >
                <Icon className="w-5 h-5 text-muted" />
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
