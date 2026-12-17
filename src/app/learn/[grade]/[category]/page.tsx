import Link from "next/link";
import { notFound } from "next/navigation";
import { LessonList } from "@/components/lesson-list";
import { ProgressBar } from "@/components/progress-bar";
import { GradeBadge } from "@/components/difficulty-badge";
import { CategoryIcon } from "@/components/icons";
import { chipClass } from "@/lib/ui";
import {
  CATEGORIES,
  getLessons,
  getCategoryInfo,
  getCategoryStorageId,
  getAllCategoryParams,
  type Grade,
  type CategoryId,
} from "@/lib/lessons-data";
import { getSyllabusForCategory } from "@/lib/exam-syllabus";

export function generateStaticParams() {
  return getAllCategoryParams();
}

interface PageProps {
  params: Promise<{ grade: string; category: string }>;
}

export default async function CategoryPage({ params }: PageProps) {
  const { grade: gradeParam, category: categoryParam } = await params;
  const grade = gradeParam as Grade;
  const category = categoryParam as CategoryId;

  const categoryInfo = getCategoryInfo(category);
  const lessons = getLessons(grade, category);

  if (!categoryInfo || lessons.length === 0) notFound();

  const storageId = getCategoryStorageId(grade, category);
  const otherGrade: Grade = grade === "2" ? "1" : "2";
  const hasOtherGrade = getLessons(otherGrade, category).length > 0;
  const syllabus = getSyllabusForCategory(category);

  return (
    <div className="max-w-6xl mx-auto px-4 py-10">
      <nav className="mb-6 text-sm text-muted">
        <Link href="/" className="hover:text-ink">ホーム</Link>
        <span className="mx-2">/</span>
        <span className="text-muted">{grade}級</span>
        <span className="mx-2">/</span>
        <span className="text-ink">{categoryInfo.name}</span>
      </nav>

      {hasOtherGrade && (
        <div className="mb-6 flex flex-wrap items-center gap-3">
          <div className="flex gap-2" role="group" aria-label="級を切り替える">
            {(["2", "1"] as Grade[]).map((g) => (
              <Link
                key={g}
                href={`/learn/${g}/${category}`}
                aria-current={g === grade ? "page" : undefined}
                className={`inline-flex items-center ${chipClass(g === grade)}`}
              >
                {g}級
              </Link>
            ))}
          </div>
          {grade === "1" && (
            <Link href={`/learn/2/${category}`} className="inline-flex min-h-11 items-center text-sm font-semibold text-info hover:underline">
              前提：2級の同科目で基礎を確認 →
            </Link>
          )}
        </div>
      )}

      <div className="mb-8">
        <div className="flex items-center gap-3 mb-3">
          <CategoryIcon id={category} className="w-9 h-9 text-primary" />
          <div>
            <div className="flex items-center gap-2 mb-1">
              <GradeBadge grade={`${grade}級` as "2級" | "1級"} />
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-ink">
              {categoryInfo.name}
            </h1>
          </div>
        </div>
        <p className="text-muted leading-relaxed max-w-3xl">
          {categoryInfo.description}
        </p>
      </div>

      {syllabus && (
        <div className="mb-8 rounded-2xl border border-info/40 bg-info/10 p-5">
          <div className="flex items-center justify-between gap-3 flex-wrap mb-2">
            <p className="text-sm font-semibold text-info">
              JIPM 出題範囲: <span className="text-ink">{syllabus.officialArea}</span>
            </p>
            <Link href="/syllabus" className="text-xs text-info hover:underline shrink-0">出題範囲の全体を見る →</Link>
          </div>
          <p className="text-xs text-muted leading-relaxed mb-3">{syllabus.note}</p>
          <p className="text-xs text-muted mb-1.5">この科目の主な出題項目</p>
          <ul className="grid sm:grid-cols-2 gap-x-4 gap-y-1">
            {syllabus.subItems.map((it, i) => (
              <li key={i} className="text-xs text-ink flex items-start gap-1.5">
                <span className="text-info mt-0.5">▸</span>{it}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mb-8">
        <ProgressBar
          categoryId={storageId}
          totalLessons={lessons.length}
        />
      </div>

      <section className="mb-12">
        <h2 className="text-xl font-bold text-ink mb-4">
          全{lessons.length}レッスン
        </h2>
        <LessonList
          lessons={lessons}
          basePath={`/learn/${grade}/${category}`}
          categoryId={storageId}
        />
      </section>

      <section className="mb-8 p-6 rounded-2xl bg-panel border border-line">
        <h2 className="text-lg font-bold text-ink mb-3">学習のヒント</h2>
        <ul className="space-y-2 text-sm text-ink">
          <li className="flex items-start gap-2">
            <span className="text-muted mt-1">●</span>
            <span>各レッスンには確認クイズが付いています。まずテキストを読んでからクイズを解いてみましょう。</span>
          </li>
          <li className="flex items-start gap-2">
            <span className="text-muted mt-1">●</span>
            <span>「完了」ボタンを押すと進捗が保存されます。同じブラウザで継続学習できます。</span>
          </li>
          <li className="flex items-start gap-2">
            <span className="text-muted mt-1">●</span>
            <span>
              用語の暗記は
              <Link href="/flashcards" className="text-info hover:underline mx-1">フラッシュカード</Link>
              、模擬問題は
              <Link href="/past-exam" className="text-info hover:underline mx-1">模擬試験</Link>
              で。
            </span>
          </li>
        </ul>
      </section>

      <section className="border-t border-line pt-8">
        <h2 className="text-lg font-bold text-ink mb-4">他のカテゴリ</h2>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          {CATEGORIES.filter((c) => c.id !== category).map((c) => (
            <Link
              key={c.id}
              href={`/learn/${grade}/${c.id}`}
              className="p-4 rounded-xl bg-panel border border-line hover:border-primary transition-colors"
            >
              <div className="flex items-center gap-2 mb-1">
                <CategoryIcon id={c.id} className="w-5 h-5 text-muted" />
                <span className="font-semibold text-ink text-sm">{c.name}</span>
              </div>
              <p className="text-xs text-muted line-clamp-2">{c.description}</p>
            </Link>
          ))}
        </div>
        <div className="mt-6 text-center">
          <Link
            href={`/learn/${otherGrade}/${category}`}
            className="inline-flex items-center gap-2 text-sm text-info hover:underline"
          >
            {otherGrade}級の{categoryInfo.name}を見る →
          </Link>
        </div>
      </section>
    </div>
  );
}
