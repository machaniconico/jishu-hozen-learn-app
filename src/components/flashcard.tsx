"use client";

import { useRef, useState } from "react";
import { isNativeActivationTarget, useStudyShortcuts } from "@/components/use-study-shortcuts";

export interface FlashcardItem {
  /** 進捗（カード別習熟）のキー。一度付けたら変えない */
  id: string;
  term: string;
  reading?: string;
  definition: string;
  category?: string;
  grade?: "2" | "1" | "共通";
}

interface FlashcardDeckProps {
  cards: FlashcardItem[];
  onFinish?: (knew: number, didnt: number) => void;
  /** 「わかった / 復習が必要」を押した直後に 1 枚ごと呼ぶ */
  onRate?: (card: FlashcardItem, knew: boolean) => void;
}

const primaryButton =
  "min-h-12 px-6 rounded-xl bg-primary hover:bg-primary-hover text-on-primary font-bold text-sm transition-colors";
const quietButton =
  "min-h-12 px-6 rounded-xl border border-line bg-panel hover:bg-raised text-ink font-semibold text-sm transition-colors";

export function FlashcardDeck({ cards, onFinish, onRate }: FlashcardDeckProps) {
  const [idx, setIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [knew, setKnew] = useState(0);
  const [didnt, setDidnt] = useState(0);
  const [finished, setFinished] = useState(false);
  const [shuffled, setShuffled] = useState(() => cards);
  const [missed, setMissed] = useState<FlashcardItem[]>([]);
  // 「復習が必要だったカードだけ」の周回は一部のカードだけなので、デッキ全体の成績として保存しない
  const [partialRound, setPartialRound] = useState(false);

  const flipRef = useRef<HTMLButtonElement>(null);

  const card = shuffled[idx];

  const next = (knewThis: boolean) => {
    onRate?.(card, knewThis);
    if (knewThis) setKnew((k) => k + 1);
    else {
      setDidnt((d) => d + 1);
      setMissed((m) => [...m, card]);
    }
    if (idx + 1 >= shuffled.length) {
      setFinished(true);
      if (onFinish && !partialRound) onFinish(knewThis ? knew + 1 : knew, knewThis ? didnt : didnt + 1);
    } else {
      setIdx((i) => i + 1);
      setFlipped(false);
      // 押したボタンにフォーカスが残ると、次の Enter / Space で次のカードを見ずに評価してしまう
      flipRef.current?.focus({ preventScroll: true });
    }
  };

  const restart = (mode: "shuffle" | "same" | "missed") => {
    const base = mode === "missed" ? missed : cards;
    let list = base;
    if (mode === "shuffle") {
      list = [...base];
      for (let i = list.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [list[i], list[j]] = [list[j], list[i]];
      }
    }
    setIdx(0);
    setFlipped(false);
    setKnew(0);
    setDidnt(0);
    setMissed([]);
    setFinished(false);
    setPartialRound(mode === "missed");
    setShuffled(list);
  };

  useStudyShortcuts(
    (e) => {
      if (e.key === " " || e.key === "Enter") {
        // ボタン・リンク上ではブラウザ標準の押下に任せる（こちらでも処理すると二重発火する）
        if (isNativeActivationTarget(e)) return;
        e.preventDefault(); // Space によるスクロールも止める
        if (!e.repeat) setFlipped((f) => !f);
        return;
      }
      const knewThis =
        e.key === "2" || e.key === "ArrowRight" ? true : e.key === "1" || e.key === "ArrowLeft" ? false : null;
      if (knewThis === null) return;
      e.preventDefault();
      if (!e.repeat) next(knewThis);
    },
    !finished && cards.length > 0
  );

  if (cards.length === 0) {
    return <p className="text-muted text-sm">フラッシュカードがありません。</p>;
  }

  if (finished) {
    const total = knew + didnt;
    const percent = total > 0 ? Math.round((knew / total) * 100) : 0;
    return (
      <div className="bg-panel border border-line rounded-2xl p-6 sm:p-8 text-center space-y-6">
        <h2 className="text-2xl font-bold text-ink">学習完了</h2>
        <div className="grid grid-cols-2 gap-3 max-w-sm mx-auto">
          <div className="p-4 bg-raised border border-line rounded-xl">
            <div className="text-3xl font-bold text-success tabular-nums">{knew}</div>
            <div className="text-sm text-muted mt-1">わかった</div>
          </div>
          <div className="p-4 bg-raised border border-line rounded-xl">
            <div className="text-3xl font-bold text-danger tabular-nums">{didnt}</div>
            <div className="text-sm text-muted mt-1">復習が必要</div>
          </div>
        </div>
        <p className="text-ink font-semibold tabular-nums">正解率 {percent}%</p>
        {didnt > 0 && (
          <p className="text-sm text-muted leading-relaxed">
            「復習が必要」にしたカードは、明日以降の「今日の点検」に出ます。
          </p>
        )}
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          {didnt > 0 && (
            <button type="button" onClick={() => restart("missed")} className={primaryButton}>
              復習が必要だったカードだけもう一度（{didnt}枚）
            </button>
          )}
          <button
            type="button"
            onClick={() => restart("shuffle")}
            className={didnt > 0 ? quietButton : primaryButton}
          >
            シャッフルしてもう一度
          </button>
          <button type="button" onClick={() => restart("same")} className={quietButton}>
            同じ順序でもう一度
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-sm text-muted tabular-nums">
        <span>
          {idx + 1} / {shuffled.length} 枚{partialRound && "（復習が必要だったカード）"}
        </span>
        <span className="flex gap-3" aria-label={`わかった ${knew} 枚、復習が必要 ${didnt} 枚`}>
          <span className="text-success">○ {knew}</span>
          <span className="text-danger">× {didnt}</span>
        </span>
      </div>

      <button
        ref={flipRef}
        type="button"
        onClick={() => setFlipped((f) => !f)}
        aria-pressed={flipped}
        className="w-full min-h-[280px] bg-panel border-2 border-line hover:border-primary rounded-2xl p-6 sm:p-8 flex flex-col items-center justify-center text-center transition-colors"
      >
        {!flipped ? (
          <>
            {card.grade && (
              <span className="inline-block mb-3 px-2.5 py-0.5 rounded-full bg-raised border border-line text-ink text-xs font-semibold">
                {card.grade === "共通" ? "共通" : `${card.grade}級`}
              </span>
            )}
            <p className="text-3xl sm:text-4xl font-bold text-ink mb-2 leading-snug">{card.term}</p>
            {card.reading && <p className="text-sm text-muted mb-3">（{card.reading}）</p>}
            <p className="text-sm text-muted mt-6">タップで意味を表示</p>
          </>
        ) : (
          <>
            <p className="text-sm text-muted mb-3 font-semibold">{card.term}</p>
            <p className="text-base sm:text-lg text-ink leading-8 whitespace-pre-wrap">{card.definition}</p>
            <p className="text-sm text-muted mt-6">タップで戻る</p>
          </>
        )}
      </button>

      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => next(false)}
          className="min-h-12 rounded-xl border border-danger bg-panel text-danger hover:bg-raised font-semibold text-sm transition-colors"
        >
          ✕ 復習が必要
        </button>
        <button
          type="button"
          onClick={() => next(true)}
          className="min-h-12 rounded-xl border border-success bg-panel text-success hover:bg-raised font-semibold text-sm transition-colors"
        >
          ○ わかった
        </button>
      </div>

      <p className="hidden sm:flex justify-center text-xs text-muted">
        Space: めくる / 1・←: 復習が必要 / 2・→: わかった
      </p>
    </div>
  );
}
