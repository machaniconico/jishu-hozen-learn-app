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
      <nav className="mb-6 text-xs text-gray-500 flex items-center justify-between flex-wrap gap-2">
        <div>
          <Link href="/" className="hover:text-amber-400">ホーム</Link>
          <span className="mx-1.5">/</span>
          <span className="text-gray-300">自主保全士 {grade}級 コース</span>
        </div>
        <Link
          href={`/grade/${otherGrade}`}
          className="text-amber-400 hover:text-amber-300 font-semibold"
        >
          {otherGrade}級コースへ切り替え →
        </Link>
      </nav>

      {/* Hero Header */}
      <section
        className={`rounded-3xl border p-6 sm:p-8 mb-10 ${
          isG2
            ? "border-green-500/35 bg-gradient-to-br from-green-500/15 via-gray-900 to-emerald-600/10"
            : "border-red-500/35 bg-gradient-to-br from-red-500/15 via-gray-900 to-orange-600/10"
        }`}
      >
        <div className="flex flex-wrap items-center gap-3 mb-3">
          <span
            className={`px-3 py-1 rounded-full text-xs font-extrabold border ${
              isG2
                ? "bg-green-500/20 border-green-500/40 text-green-300"
                : "bg-red-500/20 border-red-500/40 text-red-300"
            }`}
          >
            自主保全士 {grade}級 専用コース
          </span>
          <span className="text-xs text-gray-400">
            {isG2 ? "現場オペレーター向け基礎〜実戦" : "リーダー・指導者向け応用〜管理"}
          </span>
        </div>

        <h1 className="text-3xl sm:text-4xl font-extrabold text-gray-100 mb-3">
          自主保全士 {grade}級 検定対策テキスト＆問題集
        </h1>
        <p className="text-sm text-gray-300 leading-relaxed max-w-3xl mb-6">
          {isG2
            ? "TPM・5S・安全衛生・7大ロス・OEE計算・自主保全7ステップ・なぜなぜ分析・QC七つ道具・機械要素・油空圧・電気・計測＆図面まで、2級の試験範囲を体系的に学べます。"
            : "TPM8本柱・リスクアセスメント・16大ロス・TEEP・MTBF/MTTR・ライン編成効率・ステップ展開と診断・PM分析・新QC七つ道具・FMEA/FTA・設備診断・PLC・電動機とLOTOまで学べます。"}
        </p>

        {/* Stats strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
          <div className="rounded-xl bg-gray-950/60 border border-gray-800 p-3 text-center">
            <p className="text-xl font-extrabold text-amber-400">{totalLessons}講</p>
            <p className="text-[11px] text-gray-400">{grade}級 図解テキスト</p>
          </div>
          <div className="rounded-xl bg-gray-950/60 border border-gray-800 p-3 text-center">
            <p className="text-xl font-extrabold text-amber-400">{stats.byGrade[grade]}問</p>
            <p className="text-[11px] text-gray-400">{grade}級 解説付き問題</p>
          </div>
          <div className="rounded-xl bg-gray-950/60 border border-gray-800 p-3 text-center">
            <p className="text-xl font-extrabold text-amber-400">3回分</p>
            <p className="text-[11px] text-gray-400">50問 オリジナル模試（非公式）</p>
          </div>
          <div className="rounded-xl bg-gray-950/60 border border-gray-800 p-3 text-center">
            <p className="text-xl font-extrabold text-amber-400">{terms.length}語</p>
            <p className="text-[11px] text-gray-400">対応 重要用語</p>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="flex flex-wrap gap-2.5">
          <Link
            href={`/exam?grade=${grade}`}
            className={`px-5 py-3 rounded-xl font-bold text-sm transition-colors ${
              isG2
                ? "bg-green-600 hover:bg-green-500 text-white"
                : "bg-red-600 hover:bg-red-500 text-white"
            }`}
          >
            📝 {grade}級 本番模試を受ける →
          </Link>
          <Link
            href={`/exam?grade=${grade}&tab=official`}
            className="px-5 py-3 rounded-xl font-bold text-sm bg-amber-500 hover:bg-amber-400 text-gray-950 transition-colors"
          >
            📘 {grade}級 オリジナル予想模試（第1〜3回）
          </Link>
          <Link
            href={`/quiz?grade=${grade}`}
            className="px-4 py-3 rounded-xl font-semibold text-sm bg-gray-800 hover:bg-gray-700 text-gray-100 border border-gray-700 transition-colors"
          >
            ⚡ {grade}級 一問一答クイズ
          </Link>
          <Link
            href="/calc-drill"
            className="px-4 py-3 rounded-xl font-semibold text-sm bg-gray-800 hover:bg-gray-700 text-gray-200 border border-gray-700 transition-colors"
          >
            🧮 計算ドリル
          </Link>
          <Link
            href="/practical"
            className="px-4 py-3 rounded-xl font-semibold text-sm bg-gray-800 hover:bg-gray-700 text-gray-200 border border-gray-700 transition-colors"
          >
            ✍️ 実技（記述）対策
          </Link>
        </div>
      </section>

      {/* 5-Subject Textbook Table of Contents */}
      <section className="space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h2 className="text-2xl font-bold text-gray-100">
            {grade}級 テキスト全目次（5科目・全{totalLessons}講）
          </h2>
          <Link href="/cheatsheet" className="text-xs text-amber-400 hover:underline">
            直前チートシート（印刷用） →
          </Link>
        </div>

        <div className="grid gap-6">
          {categoryBlocks.map(({ cat, lessons, storageId, qCount }, idx) => (
            <div
              key={cat.id}
              className="rounded-2xl border border-gray-800 bg-gray-900 p-5 sm:p-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div className="flex items-center gap-3">
                  <span className="text-3xl">{cat.icon}</span>
                  <div>
                    <p className="text-xs text-amber-400 font-bold">
                      第{idx + 1}章 · 全{lessons.length}講 · 問題バンク {qCount}問
                    </p>
                    <h3 className="text-xl font-bold text-gray-100">{cat.name}</h3>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Link
                    href={`/learn/${grade}/${cat.id}`}
                    className="px-3.5 py-2 rounded-lg bg-gray-800 hover:bg-gray-700 text-xs font-semibold text-gray-200 border border-gray-700"
                  >
                    章トップ
                  </Link>
                  <Link
                    href={`/quiz?grade=${grade}&category=${cat.id}`}
                    className="px-3.5 py-2 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-xs font-bold text-amber-300 border border-amber-500/35"
                  >
                    この章のクイズ →
                  </Link>
                </div>
              </div>

              <div className="mb-4">
                <ProgressBar
                  categoryId={storageId}
                  totalLessons={lessons.length}
                  color={cat.color}
                />
              </div>

              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {lessons.map((l) => (
                  <Link
                    key={l.id}
                    href={`/learn/${grade}/${cat.id}/${l.id}`}
                    className="group p-3.5 rounded-xl bg-gray-950/60 border border-gray-800 hover:border-amber-500/50 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-[11px] font-bold text-amber-400">
                        第{l.order}講
                      </span>
                      <span className="text-[10px] text-amber-400/70">
                        {"★".repeat(l.importance ?? 2)}
                      </span>
                    </div>
                    <p className="text-sm font-bold text-gray-100 group-hover:text-amber-300 transition-colors">
                      {l.title}
                    </p>
                    <p className="text-xs text-gray-500 mt-0.5 line-clamp-1">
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
