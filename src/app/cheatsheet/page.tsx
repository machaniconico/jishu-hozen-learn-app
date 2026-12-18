import { CheatsheetStudy } from "@/components/cheatsheet-study";
import Link from "next/link";

export const metadata = {
  title: "直前チートシート | 自主保全士 学習アプリ",
  description: "自主保全士検定の公式・重要数値・用語の対比を1ページに凝縮した直前まとめ。",
};

export default function CheatSheetPage() {
  return (
    <div className="cheatsheet max-w-5xl mx-auto px-4 py-7 text-ink tabular-nums print:p-0">
      <h1 className="text-2xl sm:text-3xl font-extrabold">直前チートシート</h1>
      <p className="mt-2 mb-5 text-muted text-sm leading-relaxed print:hidden">
        級を選ぶと共通項目も表示します。分類は非公式の学習用の目安です。
      </p>
      <CheatsheetStudy />

      <div className="mt-8 flex flex-wrap gap-x-4 gap-y-2 text-sm print:hidden">
        <Link href="/exam" className="inline-flex min-h-11 items-center text-info hover:underline">→ 本番モードで力試し</Link>
        <Link href="/calc-drill" className="inline-flex min-h-11 items-center text-info hover:underline">→ 計算ドリルで反復</Link>
        <Link href="/practical" className="inline-flex min-h-11 items-center text-info hover:underline">→ 実技（記述）対策</Link>
        <Link href="/glossary" className="inline-flex min-h-11 items-center text-info hover:underline">→ 用語集（全件）</Link>
      </div>
      <p className="mt-6 text-xs leading-relaxed text-muted print:mt-2">
        ※ 本サイトは非公式の学習補助です。試験範囲・配点・合格基準は年度により変わります。受験前に JIPM の公式情報・公式問題集で必ず確認してください。
      </p>
    </div>
  );
}
