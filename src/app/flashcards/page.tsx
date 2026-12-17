"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { FlashcardDeck, type FlashcardItem } from "@/components/flashcard";
import { notifyProgressChange, useOnTargetGradeChange } from "@/lib/client-state";
import { CATEGORIES, type CategoryId, type Grade } from "@/lib/lessons-data";
import {
  FLASHCARDS,
  FLASHCARD_GRADE_MAP,
  filterDueByCategory,
  getFlashcardById,
} from "@/lib/flashcard-data";
import {
  getDueFlashcards,
  getFlashcardMasterySummary,
  getFlashcardState,
  getTargetGrade,
  recordFlashcardOutcome,
  saveFlashcardStats,
  type SaveResult,
} from "@/lib/progress";
import { chipClass } from "@/lib/ui";

type Mode = "all" | "due" | "unmastered";

const MODES: { id: Mode; label: string }[] = [
  { id: "all", label: "すべて" },
  { id: "due", label: "要復習のみ" },
  { id: "unmastered", label: "未習＋復習中のみ" },
];

const FAILURE_MESSAGE: Record<string, string> = {
  quota: "ブラウザの保存容量がいっぱいです。",
  unavailable: "ブラウザの保存機能が使えません。",
  corrupt: "保存データが読み取れません。",
  "unsupported-version": "保存データの形式が新しすぎて扱えません。",
};

function ErrorBanner({ message, onClose }: { message: string; onClose: () => void }) {
  return (
    <div
      role="alert"
      className="mb-6 flex items-start gap-3 rounded-xl border border-danger bg-panel p-4 text-sm"
    >
      <p className="flex-1 text-ink leading-relaxed">
        <span className="font-bold text-danger">保存できませんでした。</span>
        {message}このまま続けても、暗記カードの習熟は記録されません。
      </p>
      <button
        type="button"
        onClick={onClose}
        className="min-h-11 shrink-0 px-3 rounded-lg border border-line text-ink hover:bg-raised font-semibold"
      >
        閉じる
      </button>
    </div>
  );
}

function SummaryItem({ label, value, tone }: { label: string; value: number; tone?: string }) {
  return (
    <div className="rounded-lg border border-line bg-raised px-2 py-3 text-center">
      <div className={`text-2xl font-extrabold tabular-nums ${tone ?? "text-ink"}`}>{value}</div>
      <div className="text-xs text-muted mt-0.5">{label}</div>
    </div>
  );
}

function FlashcardsInner() {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const [ready, setReady] = useState(false);
  const [grade, setGrade] = useState<Grade | "all">("all");
  const [category, setCategory] = useState<CategoryId | "all">("all");
  const [mode, setMode] = useState<Mode>("all");
  const [deck, setDeck] = useState<{ cards: FlashcardItem[]; id: string } | null>(null);
  const [sessionKey, setSessionKey] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const handledMode = useRef(false);
  useOnTargetGradeChange((g) => setGrade(g ?? "all"));

  const reportFailure = (result: SaveResult) => {
    if (result.ok) {
      notifyProgressChange();
      return;
    }
    setError(FAILURE_MESSAGE[result.reason] ?? "ブラウザの保存設定を確認してください。");
  };

  const begin = (cards: FlashcardItem[], id: string) => {
    setDeck({ cards, id });
    setSessionKey((k) => k + 1);
    window.scrollTo(0, 0);
  };

  useEffect(() => {
    // URL の級・科目は目標級より優先する（/review の絞り込みとリンク先の抽出を一致させるため）
    const gradeParam = searchParams.get("grade");
    const categoryParam = searchParams.get("category");
    const urlGrade: Grade | "all" | null = gradeParam === "1" || gradeParam === "2" || gradeParam === "all" ? gradeParam : null;
    const urlCategory = CATEGORIES.find((c) => c.id === categoryParam)?.id ?? null;
    const target = getTargetGrade();
    const initialGrade: Grade | "all" = urlGrade ?? target ?? "all";
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 静的書き出しの HTML と一致させるため localStorage はマウント後に読む
    setGrade(initialGrade);
    if (urlCategory) setCategory(urlCategory);
    setReady(true);
    if (handledMode.current) return;
    handledMode.current = true;
    const isDue = searchParams.get("mode") === "due";
    if (isDue) {
      const { queue } = getDueFlashcards({
        grade: initialGrade === "all" ? undefined : initialGrade,
        cardGradeMap: FLASHCARD_GRADE_MAP,
      });
      const cards = filterDueByCategory(queue, urlCategory ?? "all").flatMap((q) => getFlashcardById(q.id) ?? []);
      if (cards.length > 0) begin(cards, `${initialGrade}-${urlCategory ?? "all"}-due`);
      else setNotice("いま期限が来ている暗記カードはありません。下の条件から選んで学習できます。");
    }
    // 消費したパラメータだけ消し、無関係なクエリ・ハッシュは残す
    const next = new URLSearchParams(window.location.search);
    const had = ["mode", "grade", "category"].filter((k) => next.has(k));
    if (had.length > 0) {
      had.forEach((k) => next.delete(k));
      const qs = next.toString();
      window.history.replaceState(null, "", `${pathname}${qs ? `?${qs}` : ""}${window.location.hash}`);
    }
    // マウント時に 1 回だけ実行する
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const scoped = useMemo(
    () => FLASHCARDS.filter((c) => (
      (grade === "all" || c.grade === grade || c.grade === "共通")
      && (category === "all" || c.category === category)
    )),
    [grade, category]
  );

  if (deck) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-10">
        <div className="mb-6 flex items-center justify-between gap-3">
          <h1 className="text-2xl font-bold text-ink">
            フラッシュカード
            <span className="ml-3 text-sm text-muted font-normal tabular-nums">{deck.cards.length}枚</span>
          </h1>
          <button
            type="button"
            onClick={() => setDeck(null)}
            className="inline-flex min-h-11 items-center px-3 text-sm text-info underline hover:text-ink"
          >
            条件を変更
          </button>
        </div>
        {error && <ErrorBanner message={error} onClose={() => setError(null)} />}
        <FlashcardDeck
          key={sessionKey}
          cards={deck.cards}
          onRate={(card, knew) => reportFailure(recordFlashcardOutcome(card.id, knew))}
          onFinish={(knew, didnt) => reportFailure(saveFlashcardStats(deck.id, knew, didnt))}
        />
      </div>
    );
  }

  if (!ready) {
    return <div className="max-w-3xl mx-auto px-4 py-10 text-muted">読み込み中…</div>;
  }

  // 習熟状態は localStorage から読む（マウント後のみ描画されるので水和と衝突しない）
  const summary = getFlashcardMasterySummary(scoped.map((c) => c.id));
  const state = getFlashcardState();
  const dueIds = new Set(
    getDueFlashcards({ grade: grade === "all" ? undefined : grade, cardGradeMap: FLASHCARD_GRADE_MAP })
      .queue.map((q) => q.id)
  );
  const cards = scoped.filter((c) => {
    if (mode === "due") return dueIds.has(c.id);
    if (mode === "unmastered") return !Object.hasOwn(state, c.id) || !state[c.id].graduated;
    return true;
  });
  const deckId = `${grade}-${category}${mode === "all" ? "" : `-${mode}`}`;
  const modeCount: Record<Mode, number> = {
    all: scoped.length,
    due: summary.due,
    unmastered: summary.unseen + summary.learning,
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-10">
      <h1 className="text-3xl font-extrabold text-ink mb-3">フラッシュカード</h1>
      <p className="text-muted leading-relaxed mb-8">
        重要用語を暗記。カードをめくって「わかった」「復習が必要」を選ぶと、カードごとに習熟が記録され、
        復習が必要なカードは「今日の点検」に出ます。
      </p>

      {error && <ErrorBanner message={error} onClose={() => setError(null)} />}
      {notice && (
        <p role="status" className="mb-6 rounded-xl border border-line bg-panel p-4 text-sm text-ink leading-relaxed">
          {notice}
        </p>
      )}

      <div className="space-y-6 p-6 bg-panel rounded-2xl border border-line">
        <div role="group" aria-label="級で絞り込む">
          <h2 className="text-sm font-semibold text-ink mb-3">級</h2>
          <div className="grid grid-cols-3 gap-2">
            {(["all", "2", "1"] as const).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGrade(g)}
                aria-pressed={grade === g}
                className={chipClass(grade === g)}
              >
                {g === "all" ? "両方" : `${g}級`}
              </button>
            ))}
          </div>
        </div>

        <div role="group" aria-label="科目で絞り込む">
          <h2 className="text-sm font-semibold text-ink mb-3">科目</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {[{ id: "all" as const, name: "全科目", icon: "" }, ...CATEGORIES].map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCategory(c.id)}
                aria-pressed={category === c.id}
                className={chipClass(category === c.id)}
              >
                {c.icon} {c.name}
              </button>
            ))}
          </div>
        </div>

        <div role="group" aria-label="抽出モード">
          <h2 className="text-sm font-semibold text-ink mb-3">抽出モード</h2>
          <div className="grid sm:grid-cols-3 gap-2">
            {MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMode(m.id)}
                aria-pressed={mode === m.id}
                className={`${chipClass(mode === m.id)} tabular-nums`}
              >
                {m.id === "due" ? `${m.label}（期限到来 ${modeCount.due}枚）` : m.label}
              </button>
            ))}
          </div>
        </div>

        <section aria-label="選択中の暗記カードの習熟" className="rounded-xl border border-line p-4">
          <h2 className="text-sm font-semibold text-ink mb-3 tabular-nums">
            習熟状況（{summary.total}枚中）
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <SummaryItem label="習得済み" value={summary.mastered} tone="text-success" />
            <SummaryItem label="復習中" value={summary.learning} />
            <SummaryItem label="未習" value={summary.unseen} />
            <SummaryItem label="期限到来" value={summary.due} tone={summary.due > 0 ? "text-danger" : undefined} />
          </div>
        </section>

        <p className="text-sm text-muted tabular-nums">
          抽出される枚数: <span className="text-ink font-bold">{cards.length}</span> 枚
        </p>

        <button
          type="button"
          onClick={() => {
            setNotice(null);
            begin(cards, deckId);
          }}
          disabled={cards.length === 0}
          className="w-full min-h-12 rounded-xl bg-primary hover:bg-primary-hover disabled:bg-raised disabled:text-muted text-on-primary font-bold text-base transition-colors tabular-nums"
        >
          {cards.length === 0 ? "該当カードなし" : `${cards.length}枚でスタート →`}
        </button>
        {cards.length === 0 && mode === "due" && (
          <p className="text-sm text-muted">
            期限が来ているカードはありません。「すべて」か「未習＋復習中のみ」に切り替えてください。
          </p>
        )}
      </div>

      <div className="mt-6">
        <Link href="/review" className="inline-flex min-h-11 items-center text-sm text-info hover:underline">
          問題の「今日の点検」へ →
        </Link>
      </div>
    </div>
  );
}

export default function FlashcardsPage() {
  return (
    <Suspense fallback={<div className="max-w-3xl mx-auto px-4 py-10 text-muted">読み込み中…</div>}>
      <FlashcardsInner />
    </Suspense>
  );
}
