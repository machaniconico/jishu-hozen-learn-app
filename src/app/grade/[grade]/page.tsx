import Link from "next/link";
import { notFound } from "next/navigation";
import {
  CATEGORIES,
  getCategoryStorageId,
  getLessons,
  type Grade,
} from "@/lib/lessons-data";
import { getBankStats } from "@/lib/question-bank";
import { getFlashcardsByGrade } from "@/lib/flashcard-data";
import { ProgressBar } from "@/components/progress-bar";
import { CategoryIcon } from "@/components/icons";

export function generateStaticParams() {
  return [{ grade: "2" }, { grade: "1" }];
}

interface PageProps {
  params: Promise<{ grade: string }>;
}

export default async function GradeHubPage({ params }: PageProps) {
  const { grade: raw } = await params;
  if (raw !== "2" && raw !== "1") notFound();
  const grade: Grade = raw;
  const isG2 = grade === "2";
  const otherGrade: Grade = isG2 ? "1" : "2";
  const actionClass =
    "inline-flex min-h-11 items-center px-4 rounded-xl text-sm font-semibold border border-line text-ink hover:bg-raised";

  const stats = getBankStats();
  const terms = getFlashcardsByGrade(grade);
  const categoryBlocks = CATEGORIES.map((cat) => ({
    cat,
    lessons: getLessons(grade, cat.id),
    storageId: getCategoryStorageId(grade, cat.id),
    qCount: stats.byCategory[cat.id]?.[grade] ?? 0,
  }));
  const totalLessons = categoryBlocks.reduce((a, b) => a + b.lessons.length, 0);

  return (
    <div className="max-w-6xl mx-auto px-4 py-10">
      {/* Breadcrumb */}
      <nav className="mb-6 text-xs text-muted flex items-center justify-between flex-wrap gap-2">
        <div>
          <Link href="/" className="hover:text-ink">ホーム</Link>
          <span className="mx-1.5">/</span>
          <span className="text-ink">自主保全士 {grade}級 コース</span>
        </div>
        <Link
          href={`/grade/${otherGrade}`}
          className="inline-flex min-h-11 items-center text-info hover:underline font-semibold"
        >
          {otherGrade}級コースへ切り替え →
        </Link>
      </nav>

      {/* Hero Header */}
      <section className="rounded-2xl border border-line bg-panel p-6 sm:p-8 mb-10">
        <div className="flex flex-wrap items-center gap-3 mb-3">
          <span className="px-3 py-1 rounded-full text-xs font-extrabold border border-line text-ink">
            自主保全士 {grade}級 専用コース
          </span>
          <span className="text-xs text-muted">
            {isG2 ? "現場オペレーター向け基礎〜実戦" : "リーダー・指導者向け応用〜管理"}
          </span>
        </div>

        <h1 className="text-2xl sm:text-3xl font-extrabold text-ink mb-3">
          自主保全士 {grade}級 検定対策テキスト＆問題集
        </h1>
        <p className="text-sm text-ink leading-relaxed max-w-3xl mb-6">
          {isG2
            ? "TPM・5S・安全衛生・7大ロス・OEE計算・自主保全7ステップ・なぜなぜ分析・QC七つ道具・機械要素・油空圧・電気・計測＆図面まで、2級の試験範囲を体系的に学べます。"
            : "TPM8本柱・リスクアセスメント・16大ロス・TEEP・MTBF/MTTR・ライン編成効率・ステップ展開と診断・PM分析・新QC七つ道具・FMEA/FTA・設備診断・PLC・電動機とLOTOまで学べます。"}
        </p>

        {/* Stats strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
          <div className="rounded-xl bg-surface border border-line p-3 text-center">
            <p className="text-xl font-extrabold text-ink tabular-nums">{totalLessons}講</p>
            <p className="text-xs text-muted">{grade}級 図解テキスト</p>
          </div>
          <div className="rounded-xl bg-surface border border-line p-3 text-center">
            <p className="text-xl font-extrabold text-ink tabular-nums">{stats.byGrade[grade]}問</p>
            <p className="text-xs text-muted">{grade}級 解説付き問題</p>
          </div>
          <div className="rounded-xl bg-surface border border-line p-3 text-center">
            <p className="text-xl font-extrabold text-ink tabular-nums">3回分</p>
            <p className="text-xs text-muted">50問 オリジナル模試（非公式）</p>
          </div>
          <div className="rounded-xl bg-surface border border-line p-3 text-center">
            <p className="text-xl font-extrabold text-ink tabular-nums">{terms.length}語</p>
            <p className="text-xs text-muted">対応 重要用語</p>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="flex flex-wrap gap-2.5">
          <Link href={`/exam?grade=${grade}`} className="inline-flex min-h-11 items-center px-5 rounded-xl font-bold text-sm bg-primary hover:bg-primary-hover text-on-primary">
            {grade}級 本番模試を受ける →
          </Link>
          <Link href={`/exam?grade=${grade}&tab=official`} className={actionClass}>
            {grade}級 オリジナル予想模試（第1〜3回）
          </Link>
          <Link href={`/quiz?grade=${grade}`} className={actionClass}>
            {grade}級 一問一答クイズ
          </Link>
          <Link href="/calc-drill" className={actionClass}>
            計算ドリル
          </Link>
          <Link href="/practical" className={actionClass}>
            実技（記述）対策
          </Link>
        </div>
      </section>

      {/* 5-Subject Textbook Table of Contents */}
      <section className="space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h2 className="text-2xl font-bold text-ink">
            {grade}級 テキスト全目次（5科目・全{totalLessons}講）
          </h2>
          <Link href="/cheatsheet" className="text-xs text-info hover:underline">
            直前チートシート（印刷用） →
          </Link>
        </div>

        <div className="grid gap-6">
          {categoryBlocks.map(({ cat, lessons, storageId, qCount }, idx) => (
            <div
              key={cat.id}
              className="rounded-2xl border border-line bg-panel p-5 sm:p-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div className="flex items-center gap-3">
                  <CategoryIcon id={cat.id} className="w-8 h-8 text-primary" />
                  <div>
                    <p className="text-xs text-muted font-bold">
                      第{idx + 1}章 · 全{lessons.length}講 · 問題バンク {qCount}問
                    </p>
                    <h3 className="text-xl font-bold text-ink">{cat.name}</h3>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Link
                    href={`/learn/${grade}/${cat.id}`}
                    className="inline-flex min-h-11 items-center px-3.5 rounded-lg bg-raised hover:bg-raised text-xs font-semibold text-ink border border-line"
                  >
                    章トップ
                  </Link>
                  <Link
                    href={`/quiz?grade=${grade}&category=${cat.id}`}
                    className="inline-flex min-h-11 items-center px-3.5 rounded-lg hover:bg-raised text-xs font-bold text-info border border-info/50"
                  >
                    この章のクイズ →
                  </Link>
                </div>
              </div>

              <div className="mb-4">
                <ProgressBar
                  categoryId={storageId}
                  totalLessons={lessons.length}
                />
              </div>

              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {lessons.map((l) => (
                  <Link
                    key={l.id}
                    href={`/learn/${grade}/${cat.id}/${l.id}`}
                    className="group p-3.5 rounded-xl bg-surface border border-line hover:border-primary transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-xs font-bold text-muted">
                        第{l.order}講
                      </span>
                      <span className="text-xs text-muted">
                        {"★".repeat(l.importance ?? 2)}
                      </span>
                    </div>
                    <p className="text-sm font-bold text-ink group-hover:underline">
                      {l.title}
                    </p>
                    <p className="text-xs text-muted mt-0.5 line-clamp-1">
                      {l.description}
                    </p>
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
