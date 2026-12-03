import Link from "next/link";
import { notFound } from "next/navigation";
import { LessonStudyShell } from "@/components/lesson-study-shell";
import { LessonNav } from "@/components/lesson-nav";
import { LessonCompleteButton } from "@/components/lesson-complete-button";
import { Quiz } from "@/components/quiz";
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

  return (
    <div className="max-w-4xl mx-auto px-4 py-10">
      <nav className="mb-6 text-xs text-gray-500 print:hidden">
        <Link href="/" className="hover:text-amber-400">ホーム</Link>
        <span className="mx-1.5">/</span>
        <Link href={basePath} className="hover:text-amber-400">
          {grade}級 {categoryInfo.name}
        </Link>
        <span className="mx-1.5">/</span>
        <span className="text-gray-400">{lesson.title}</span>
      </nav>

      <div className="mb-8 pb-6 border-b border-gray-800">
        <div className="flex items-center gap-2 mb-3 flex-wrap">
          <GradeBadge grade={`${grade}級` as "2級" | "1級"} />
          <span className="text-amber-400 text-sm font-semibold">
            {categoryInfo.name} 第{lesson.order}講
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-[11px] font-bold text-amber-400">
            重要度 {"★".repeat(importance)}{"☆".repeat(3 - importance)}
          </span>
          <span className="text-xs text-gray-500">
            目安 約{estMin}分
          </span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-gray-100 mb-3 tracking-tight">
          {lesson.title}
        </h1>
        <p className="text-gray-400 leading-relaxed">{lesson.description}</p>
        {getLessonSyllabusHint(lesson.id) && (
          <p className="mt-3 inline-flex items-center gap-1.5 text-xs text-amber-300 bg-amber-500/10 border border-amber-500/20 rounded-full px-3 py-1">
            <span className="text-amber-500/70">出題範囲</span>
            <span className="text-gray-300">{getLessonSyllabusHint(lesson.id)}</span>
            <Link href="/syllabus" className="ml-1 text-amber-400/80 hover:text-amber-300 underline print:hidden">詳細</Link>
          </p>
        )}
      </div>

      <LessonStudyShell
        lessonId={lesson.id}
        title={lesson.title}
        grade={grade}
        category={category}
        keyPoints={lesson.keyPoints}
        sections={lesson.sections}
      />

      {lesson.quiz && lesson.quiz.length > 0 && (
        <section className="mt-12 print:hidden">
          <h2 className="text-xl font-bold text-gray-100 mb-3">章末 理解度チェック</h2>
          <Quiz questions={lesson.quiz} color="amber" />
        </section>
      )}

      <div className="mt-8 p-4 rounded-xl bg-gray-900 border border-gray-800 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <p className="text-xs text-gray-400">
          この分野を問題バンクでさらに演習しよう
        </p>
        <div className="flex gap-2">
          <Link
            href={`/quiz?grade=${grade}&category=${category}`}
            className="px-3.5 py-2 rounded-lg bg-amber-500/20 border border-amber-500/40 text-amber-300 text-xs font-bold hover:bg-amber-500/30 transition-colors"
          >
            この科目のクイズに挑戦 →
          </Link>
          <Link
            href="/exam"
            className="px-3.5 py-2 rounded-lg bg-gray-800 border border-gray-700 text-gray-300 text-xs font-semibold hover:bg-gray-700 transition-colors"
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
  );
}
