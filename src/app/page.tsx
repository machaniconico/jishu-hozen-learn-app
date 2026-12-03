import Link from "next/link";
import { ALL_LESSONS, CATEGORIES } from "@/lib/lessons-data";
import { getBankStats } from "@/lib/question-bank";
import { FLASHCARDS } from "@/lib/flashcard-data";
import { PRACTICAL_CASES } from "@/lib/practical-data";
import { HomeResumeBanner } from "@/components/home-resume-banner";

const features = [
  {
    icon: "📖",
    title: "図解テキスト全62講",
    description: "18種の専用SVG図解・実戦例題・現場ケーススタディ・試験のツボ・赤シート暗記・付箋＆メモ機能を完備。",
    href: "/learn/2/seisan-kihon",
  },
  {
    icon: "⚡",
    title: "一問一答・ランダムクイズ",
    description: "級・科目・難易度（★〜★★★）・未出題/苦手優先で自在に演習。1問ごとの即時解説＆連続正解コンボ付き。",
    href: "/quiz",
  },
  {
    icon: "📝",
    title: "本番モード（ランダム模試）",
    description: "20〜100問・最大120分タイマー・見直しフラグ・科目別足切り判定（50%）・難易度分析で合格力を測定。",
    href: "/exam",
  },
  {
    icon: "📘",
    title: "予想模擬試験（全6回）",
    description: "書籍巻末と同等の固定セット。2級・1級それぞれ第1〜3回（各50問・5科目×10問・重複ゼロ計300問）。",
    href: "/past-exam",
  },
  {
    icon: "🧮",
    title: "無限 計算ドリル",
    description: "OEE・MTBF/MTTR・タクトタイム・オームの法則など、数値が毎回変わる計算問題をステップ解法付きで演習。",
    href: "/calc-drill",
  },
  {
    icon: "✍️",
    title: "実技（記述）対策",
    description: "現場の異常発見・原因究明・処置回復を問う記述式ケース37題。模範解答と採点キーワードで実技も網羅。",
    href: "/practical",
  },
  {
    icon: "🔁",
    title: "弱点復習リスト",
    description: "間違えた問題を自動記録。正解を重ねて定着するまで集中的に潰し込めます。",
    href: "/review",
  },
  {
    icon: "🃏",
    title: "用語集＆フラッシュカード",
    description: "重要用語150語を収録。検索・科目別絞り込み・フラッシュカード暗記でスキマ時間に定着。",
    href: "/flashcards",
  },
  {
    icon: "📋",
    title: "直前チートシート（印刷対応）",
    description: "全公式・重要数値・7ステップ・保全方式の対比を1枚に凝縮。PDF印刷して試験会場に持ち込めます。",
    href: "/cheatsheet",
  },
];

const roadmap = [
  {
    step: "STEP 1",
    title: "図解テキストで体系理解",
    desc: "SVG図解・現場事例・試験のツボを読み、赤シートと章末クイズで基礎を固める。",
    href: "/learn/2/seisan-kihon",
    cta: "テキストを開く",
  },
  {
    step: "STEP 2",
    title: "一問一答＆計算ドリル",
    desc: "未出題優先の一問一答で知識を定着させ、OEE・MTBF等の計算を確実に得点源へ。",
    href: "/quiz",
    cta: "クイズを解く",
  },
  {
    step: "STEP 3",
    title: "弱点復習＆実技記述",
    desc: "復習リストで苦手問題をゼロにし、実技（記述）37事例で現場対応力を仕上げる。",
    href: "/practical",
    cta: "実技対策へ",
  },
  {
    step: "STEP 4",
    title: "予想模試6回＆本番模試",
    desc: "50問予想模試・100問120分模試で時間配分と各科目50%足切り突破を確認して合格！",
    href: "/exam",
    cta: "本番模試を受ける",
  },
];

export default function HomePage() {
  const bankStats = getBankStats();
  const lessonCount = ALL_LESSONS.length;
  const g2Lessons = ALL_LESSONS.filter((l) => l.grade === "2").length;
  const g1Lessons = ALL_LESSONS.filter((l) => l.grade === "1").length;

  const specs = [
    { value: `${lessonCount}講`, label: "図解テキスト" },
    { value: `${bankStats.total}問`, label: "解説付き問題バンク" },
    { value: "6回分", label: "50問 予想模試" },
    { value: "18種", label: "専用SVG図解" },
    { value: `${PRACTICAL_CASES.length}事例`, label: "実技記述対策" },
    { value: `${FLASHCARDS.length}語`, label: "重要用語・暗記カード" },
  ];

  return (
    <div className="min-h-screen bg-gray-950">
      {/* Hero — Book Cover & Obi aesthetic */}
      <section className="relative overflow-hidden py-16 sm:py-20 px-4 sm:px-6 lg:px-8">
        <div className="absolute inset-0 bg-gradient-to-br from-amber-950/30 via-gray-950 to-orange-950/20 pointer-events-none" />
        <div className="relative max-w-5xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 bg-amber-500/10 border border-amber-500/35 rounded-full px-4 py-1.5 text-xs sm:text-sm text-amber-400 font-semibold mb-6">
            <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
            JIPM 自主保全士検定 1級・2級 完全対応 · 無料・登録不要
          </div>
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight mb-5 leading-tight">
            <span className="bg-gradient-to-r from-amber-400 to-orange-400 bg-clip-text text-transparent">
              自主保全士 1級・2級
            </span>
            <br />
            <span className="text-gray-100 text-3xl sm:text-4xl lg:text-5xl">
              完全合格テキスト＆問題集
            </span>
          </h1>
          <p className="text-base sm:text-lg text-gray-400 max-w-2xl mx-auto mb-8 leading-relaxed">
            図解テキスト・赤シート暗記・{bankStats.total}問の解説付き問題バンク・予想模試6回分・
            <br className="hidden sm:block" />
            計算ドリル・実技記述対策まで、合格に必要なすべてを1冊のデジタル書籍に凝縮。
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center mb-10">
            <Link
              href="/exam"
              className="inline-flex items-center justify-center gap-2 bg-amber-500 hover:bg-amber-400 text-gray-950 font-bold px-8 py-3.5 rounded-xl transition-colors"
            >
              本番モード（模試）を受ける
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </Link>
            <Link
              href="/learn/2/seisan-kihon"
              className="inline-flex items-center justify-center gap-2 bg-gray-800 hover:bg-gray-700 text-gray-100 font-semibold px-8 py-3.5 rounded-xl transition-colors border border-gray-700"
            >
              2級テキストから学ぶ
            </Link>
            <Link
              href="/quiz"
              className="inline-flex items-center justify-center gap-2 bg-gray-900 hover:bg-gray-800 text-amber-400 font-semibold px-6 py-3.5 rounded-xl transition-colors border border-amber-500/35"
            >
              ⚡ 一問一答クイズ
            </Link>
          </div>

          {/* Book Obi Spec Strip */}
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5 max-w-4xl mx-auto">
            {specs.map((sp) => (
              <div
                key={sp.label}
                className="rounded-xl bg-gray-900/90 border border-gray-800 py-3 px-2 text-center"
              >
                <p className="text-lg sm:text-xl font-extrabold text-amber-400 tabular-nums">
                  {sp.value}
                </p>
                <p className="text-[11px] text-gray-400 mt-0.5">{sp.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Dynamic Resume Bookmark Banner */}
      <HomeResumeBanner />

      {/* Grade selection */}
      <section className="py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-10">
            <h2 className="text-3xl font-bold text-gray-100 mb-3">級別 テキスト＆問題コース</h2>
            <p className="text-gray-400 text-sm">受験する級を選んで、体系的な学習を始めましょう</p>
          </div>

          <div className="grid lg:grid-cols-2 gap-6">
            <div className="relative flex flex-col rounded-2xl border border-green-500/30 bg-gradient-to-br from-green-500/15 to-emerald-600/5 overflow-hidden">
              <div className="p-6 pb-4">
                <div className="flex items-center justify-between gap-3 mb-3">
                  <div className="flex items-center gap-3">
                    <span className="text-4xl font-extrabold text-green-400">2</span>
                    <div>
                      <h3 className="text-xl font-bold text-gray-100">自主保全士 2級</h3>
                      <p className="text-sm text-green-400 font-medium">現場オペレーター向け基礎</p>
                    </div>
                  </div>
                  <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-green-500/20 text-green-300 border border-green-500/30">
                    全{g2Lessons}講 · {bankStats.byGrade["2"]}問
                  </span>
                </div>
                <p className="text-gray-400 text-sm leading-relaxed">
                  設備の日常点検、5S、安全衛生、7大ロス・OEE計算、計測器・図面、基本的な機械要素・油空圧まで完全網羅。
                </p>
              </div>
              <div className="px-6 pb-4 flex-1">
                <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">主な学習トピック</h4>
                <ul className="space-y-1.5">
                  {[
                    "TPM・5S・安全衛生（ハインリッヒ・KYT）・QCD",
                    "設備7大ロス・時間構造・設備総合効率（OEE）計算",
                    "自主保全7ステップ・基本条件・目で見る管理・給油5適",
                    "なぜなぜ分析・QC七つ道具・ポカヨケ・ECRS",
                    "機械要素・潤滑・油圧・空気圧FRL・電気・計測＆図面",
                  ].map((t) => (
                    <li key={t} className="flex items-center gap-2 text-sm text-gray-300">
                      <svg className="w-3.5 h-3.5 text-green-500 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                      </svg>
                      {t}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="p-6 pt-2 flex gap-2">
                <Link
                  href="/grade/2"
                  className="flex-1 flex items-center justify-center gap-2 bg-green-600 hover:bg-green-500 text-white font-semibold py-3 px-4 rounded-xl transition-colors text-sm"
                >
                  2級専用ページを開く →
                </Link>
                <Link
                  href="/quiz?grade=2"
                  className="px-4 py-3 rounded-xl bg-gray-800 hover:bg-gray-700 text-gray-200 font-semibold text-sm border border-gray-700 transition-colors"
                >
                  2級クイズ
                </Link>
              </div>
            </div>

            <div className="relative flex flex-col rounded-2xl border border-red-500/30 bg-gradient-to-br from-red-500/15 to-orange-600/5 overflow-hidden">
              <div className="p-6 pb-4">
                <div className="flex items-center justify-between gap-3 mb-3">
                  <div className="flex items-center gap-3">
                    <span className="text-4xl font-extrabold text-red-400">1</span>
                    <div>
                      <h3 className="text-xl font-bold text-gray-100">自主保全士 1級</h3>
                      <p className="text-sm text-red-400 font-medium">リーダー・指導者向け応用</p>
                    </div>
                  </div>
                  <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-red-500/20 text-red-300 border border-red-500/30">
                    全{g1Lessons}講 · {bankStats.byGrade["1"]}問
                  </span>
                </div>
                <p className="text-gray-400 text-sm leading-relaxed">
                  TPM8本柱・リスクアセスメント・16大ロス・MTBF/MTTR・PM分析・新QC七つ道具・設備診断・PLC制御まで徹底解説。
                </p>
              </div>
              <div className="px-6 pb-4 flex-1">
                <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">主な学習トピック</h4>
                <ul className="space-y-1.5">
                  {[
                    "TPM8本柱・12ステップ・リスクアセスメント・OSHMS",
                    "16大ロス・TEEP・MTBF/MTTR・LCC・ライン編成効率",
                    "自主保全ステップ展開（2〜7）・診断認定・役割分担",
                    "PM分析・IE手法・FMEA/FTA・信頼性ブロック図・新QC7",
                    "保全方式5分類・振動/温度/油診断・PLC・電動機/LOTO",
                  ].map((t) => (
                    <li key={t} className="flex items-center gap-2 text-sm text-gray-300">
                      <svg className="w-3.5 h-3.5 text-red-500 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                      </svg>
                      {t}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="p-6 pt-2 flex gap-2">
                <Link
                  href="/grade/1"
                  className="flex-1 flex items-center justify-center gap-2 bg-red-600 hover:bg-red-500 text-white font-semibold py-3 px-4 rounded-xl transition-colors text-sm"
                >
                  1級専用ページを開く →
                </Link>
                <Link
                  href="/quiz?grade=1"
                  className="px-4 py-3 rounded-xl bg-gray-800 hover:bg-gray-700 text-gray-200 font-semibold text-sm border border-gray-700 transition-colors"
                >
                  1級クイズ
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4-Step Study Roadmap */}
      <section className="py-12 px-4 sm:px-6 lg:px-8 border-t border-gray-900">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-10">
            <h2 className="text-3xl font-bold text-gray-100 mb-3">合格までの4ステップ学習法</h2>
            <p className="text-gray-400 text-sm">この順番で進めるだけで、学科も実技も一発合格レベルへ</p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {roadmap.map((r) => (
              <div key={r.step} className="p-5 rounded-2xl bg-gray-900 border border-gray-800 flex flex-col justify-between">
                <div>
                  <span className="inline-block px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-400 text-[11px] font-extrabold mb-3">
                    {r.step}
                  </span>
                  <h3 className="text-base font-bold text-gray-100 mb-2">{r.title}</h3>
                  <p className="text-xs text-gray-400 leading-relaxed mb-4">{r.desc}</p>
                </div>
                <Link href={r.href} className="text-xs font-bold text-amber-400 hover:text-amber-300">
                  {r.cta} →
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Subjects — clickable */}
      <section className="py-12 px-4 sm:px-6 lg:px-8 border-t border-gray-900">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-10">
            <h2 className="text-3xl font-bold text-gray-100 mb-3">試験範囲 5科目を完全網羅</h2>
            <p className="text-gray-400 text-sm">各科目から2級・1級のテキストへ直接ジャンプできます</p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {CATEGORIES.map((s) => (
              <div
                key={s.id}
                className="p-5 rounded-2xl bg-gray-900 border border-gray-800 text-center hover:border-amber-500/40 transition-colors flex flex-col justify-between"
              >
                <div>
                  <div className="text-3xl mb-2">{s.icon}</div>
                  <h3 className="text-sm font-bold text-gray-100 mb-1">{s.name}</h3>
                  <p className="text-xs text-gray-500 leading-relaxed mb-4">{s.description}</p>
                </div>
                <div className="flex gap-1.5 justify-center">
                  <Link
                    href={`/learn/2/${s.id}`}
                    className="flex-1 py-1.5 rounded-lg bg-green-500/15 text-green-400 hover:bg-green-500/25 text-xs font-bold transition-colors"
                  >
                    2級
                  </Link>
                  <Link
                    href={`/learn/1/${s.id}`}
                    className="flex-1 py-1.5 rounded-lg bg-red-500/15 text-red-400 hover:bg-red-500/25 text-xs font-bold transition-colors"
                  >
                    1級
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="py-12 px-4 sm:px-6 lg:px-8 border-t border-gray-900">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-10">
            <h2 className="text-3xl font-bold text-gray-100 mb-3">合格を狙う9つの学習ツール</h2>
            <p className="text-gray-400 text-sm">紙の参考書を超えるインタラクティブ機能で、効率よく実力アップ</p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {features.map((f) => (
              <Link
                key={f.title}
                href={f.href}
                className="block p-5 rounded-2xl bg-gray-900 border border-gray-800 hover:border-amber-500/50 transition-colors"
              >
                <div className="text-3xl mb-3">{f.icon}</div>
                <h3 className="text-base font-bold text-amber-400 mb-2">{f.title}</h3>
                <p className="text-xs text-gray-400 leading-relaxed">{f.description}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-16 px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mx-auto text-center">
          <div className="bg-gradient-to-br from-amber-500/10 to-orange-600/10 border border-amber-500/30 rounded-2xl p-8">
            <h2 className="text-2xl font-bold text-gray-100 mb-3">さあ、合格へ一歩踏み出そう</h2>
            <p className="text-gray-400 mb-6 text-sm">
              学習進捗・付箋・メモ・模試履歴はすべて自動保存。いつでも「続きから」再開できます。
            </p>
            <div className="flex flex-wrap gap-3 justify-center">
              <Link
                href="/learn/2/seisan-kihon"
                className="inline-flex items-center gap-2 bg-amber-500 hover:bg-amber-400 text-gray-950 font-bold px-7 py-3 rounded-xl text-base transition-colors"
              >
                2級テキストから始める →
              </Link>
              <Link
                href="/past-exam"
                className="inline-flex items-center gap-2 bg-gray-800 hover:bg-gray-700 text-gray-100 font-semibold px-6 py-3 rounded-xl text-base border border-gray-700 transition-colors"
              >
                予想模試（全6回）に挑戦
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
