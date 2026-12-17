import Link from "next/link";
import { notFound } from "next/navigation";
import { LessonStudyShell } from "@/components/lesson-study-shell";
import { LessonNav } from "@/components/lesson-nav";
import { LessonCompleteButton } from "@/components/lesson-complete-button";
import { LessonQuiz } from "@/components/lesson-quiz";
import { GradeBadge } from "@/components/difficulty-badge";
import {
  getLesson,
  getLessons,
  getCategoryInfo,
  getCategoryStorageId,
  getAllStaticParams,
  type Grade,
  type CategoryId,
} from "@/lib/lessons-data";
import { getLessonSyllabusHint } from "@/lib/exam-syllabus";
import { getQuestionCountForLesson } from "@/lib/lesson-question-map";

export function generateStaticParams() {
  return getAllStaticParams();
}

interface PageProps {
  params: Promise<{ grade: string; category: string; lesson: string }>;
}

export default async function LessonPage({ params }: PageProps) {
  const { grade: gradeParam, category: categoryParam, lesson: lessonParam } = await params;
  const grade = gradeParam as Grade;
  const category = categoryParam as CategoryId;

  const lesson = getLesson(grade, category, lessonParam);
  const categoryInfo = getCategoryInfo(category);
  const allLessons = getLessons(grade, category);

  if (!lesson || !categoryInfo) notFound();

  const storageId = getCategoryStorageId(grade, category);
  const basePath = `/learn/${grade}/${category}`;
  const importance = lesson.importance ?? 2;
  const estMin = lesson.estimatedMinutes ?? Math.max(4, Math.ceil(lesson.sections.length * 1.2));
  const relatedCount = getQuestionCountForLesson(lesson.id);

  return (
    <div className="max-w-3xl mx-auto px-4 py-10">
      {/* 本文は 1 行あたり全角約40字 */}
      <div className="mx-auto max-w-[40rem]">
      <nav className="mb-6 text-xs text-muted print:hidden">
        <Link href="/" className="hover:text-ink">ホーム</Link>
        <span className="mx-1.5">/</span>
        <Link href={basePath} className="hover:text-ink">
          {grade}級 {categoryInfo.name}
        </Link>
        <span className="mx-1.5">/</span>
        <span className="text-muted">{lesson.title}</span>
      </nav>

      <div className="mb-8 pb-6 border-b border-line">
        <div className="flex items-center gap-2 mb-3 flex-wrap">
          <GradeBadge grade={`${grade}級` as "2級" | "1級"} />
          <span className="text-muted text-sm font-semibold">
            {categoryInfo.name} 第{lesson.order}講
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border border-line text-xs font-bold text-ink">
            重要度 {"★".repeat(importance)}{"☆".repeat(3 - importance)}
          </span>
          <span className="text-xs text-muted">
            目安 約{estMin}分
          </span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-ink mb-3">
          {lesson.title}
        </h1>
        <p className="text-muted leading-relaxed">{lesson.description}</p>
        {getLessonSyllabusHint(lesson.id) && (
          <p className="mt-3 inline-flex items-center gap-1.5 text-xs rounded-full border border-info/40 bg-info/10 px-3 py-1">
            <span className="text-info">出題範囲</span>
            <span className="text-ink">{getLessonSyllabusHint(lesson.id)}</span>
            <Link href="/syllabus" className="ml-1 text-info underline print:hidden">詳細</Link>
          </p>
        )}
      </div>

      <LessonStudyShell
        key={lesson.id}
        lessonId={lesson.id}
        title={lesson.title}
        grade={grade}
        category={category}
        keyPoints={lesson.keyPoints}
        sections={lesson.sections}
      />

      {lesson.quiz && lesson.quiz.length > 0 && (
        <section className="mt-12 print:hidden">
          <h2 className="text-xl font-bold text-ink mb-3">章末 理解度チェック</h2>
          <LessonQuiz key={lesson.id} storageId={storageId} lessonId={lesson.id} questions={lesson.quiz} />
        </section>
      )}

      <div className="mt-8 p-4 rounded-xl bg-panel border border-line print:hidden">
        <p className="mb-3 text-xs text-muted">
          この分野を問題バンクでさらに演習しよう
        </p>
        <div className="flex flex-wrap gap-2">
          {relatedCount > 0 && (
            <Link
              href={`/quiz?lesson=${lesson.id}`}
              className="inline-flex min-h-11 w-full items-center justify-center px-4 py-2 rounded-lg bg-primary text-on-primary text-sm font-bold hover:bg-primary-hover"
            >
              この講の関連問題を解く（{relatedCount}問） →
            </Link>
          )}
          <Link
            href={`/quiz?grade=${grade}&category=${category}`}
            className="inline-flex min-h-11 flex-1 items-center justify-center px-3.5 py-2 rounded-lg border border-line text-ink text-sm font-semibold hover:bg-raised"
          >
            この科目のクイズに挑戦
          </Link>
          <Link
            href="/exam"
            className="inline-flex min-h-11 items-center justify-center px-3.5 py-2 rounded-lg border border-line text-ink text-sm font-semibold hover:bg-raised"
          >
            本番模試へ
          </Link>
        </div>
      </div>

      <div className="mt-10 print:hidden">
        <LessonCompleteButton categoryId={storageId} lessonId={lesson.id} />
      </div>

      <div className="print:hidden">
        <LessonNav lessons={allLessons} currentId={lesson.id} basePath={basePath} />
      </div>
      </div>
    </div>
  );
}
