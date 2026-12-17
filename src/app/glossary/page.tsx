"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { FLASHCARDS, type FlashcardEntry } from "@/lib/flashcard-data";
import { CATEGORIES, type CategoryId, type Grade } from "@/lib/lessons-data";
import { CategoryIcon } from "@/components/icons";
import { chipClass } from "@/lib/ui";

function GlossaryContent() {
  // 検索モーダルなどからの `?q=用語` を検索欄に反映する
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const urlQuery = searchParams.get("q") ?? "";
  const [query, setQuery] = useState(urlQuery);
  const [grade, setGrade] = useState<Grade | "all">("all");
  const [category, setCategory] = useState<CategoryId | "all">("all");

  // `?q=` を反映したら、すぐ URL から q だけ外す。同じ用語をもう一度選んでも URL が必ず変化し、
  // 手入力で書き換えた検索欄にも再び反映される。絞り込み中の級・科目で遷移先の用語が隠れないよう解除する。
  // 直接読み込み直後の router.replace は反映されないため history API を使う（useSearchParams と同期する）
  useEffect(() => {
    if (!urlQuery) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- URL（外部状態）の q を検索欄へ取り込む
    setQuery(urlQuery);
    setGrade("all");
    setCategory("all");
    const next = new URLSearchParams(window.location.search);
    next.delete("q");
    const qs = next.toString();
    window.history.replaceState(null, "", `${pathname}${qs ? `?${qs}` : ""}${window.location.hash}`);
  }, [urlQuery, pathname]);

  const filtered = useMemo(() => {
    const q = query.toLowerCase().trim();
    return FLASHCARDS.filter((f) => {
      if (grade !== "all" && f.grade !== grade && f.grade !== "共通") return false;
      if (category !== "all" && f.category !== category) return false;
      if (
        q &&
        !f.term.toLowerCase().includes(q) &&
        !f.reading?.toLowerCase().includes(q) &&
        !f.definition.toLowerCase().includes(q)
      )
        return false;
      return true;
    });
  }, [query, grade, category]);

  const grouped: Record<string, FlashcardEntry[]> = {};
  for (const f of filtered) {
    if (!grouped[f.category]) grouped[f.category] = [];
    grouped[f.category].push(f);
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-10">
      <h1 className="text-2xl sm:text-3xl font-extrabold text-ink mb-2">用語集</h1>
      <p className="text-sm text-muted leading-relaxed mb-8">
        自主保全士試験で押さえておくべき重要用語を一覧できます。検索・絞り込みが可能。
      </p>

      <div className="space-y-4 mb-8">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="用語を検索"
          placeholder="用語を検索（例: TPM、5S、OEE）"
          className="w-full px-4 py-3 rounded-xl bg-panel border border-line text-ink placeholder:text-muted focus:border-primary"
        />

        <div className="flex flex-wrap gap-2" role="group" aria-label="表示する級">
          {(["all", "2", "1"] as const).map((g) => (
            <button key={g} type="button" onClick={() => setGrade(g)} aria-pressed={grade === g} className={chipClass(grade === g)}>
              {g === "all" ? "全級" : `${g}級`}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-2" role="group" aria-label="表示する科目">
          <button type="button" onClick={() => setCategory("all")} aria-pressed={category === "all"} className={chipClass(category === "all")}>
            全科目
          </button>
          {CATEGORIES.map((c) => (
            <button key={c.id} type="button" onClick={() => setCategory(c.id)} aria-pressed={category === c.id} className={chipClass(category === c.id)}>
              <span className="inline-flex items-center gap-1.5">
                <CategoryIcon id={c.id} className="w-4 h-4" />
                {c.name}
              </span>
            </button>
          ))}
        </div>

        <p className="text-xs text-muted tabular-nums" aria-live="polite">
          {filtered.length} / {FLASHCARDS.length} 用語表示中
        </p>
      </div>

      {filtered.length === 0 ? (
        <p className="text-muted text-center py-12">該当する用語がありません。</p>
      ) : (
        <div className="space-y-8">
          {CATEGORIES.map((c) =>
            grouped[c.id] && grouped[c.id].length > 0 ? (
              <section key={c.id}>
                <h2 className="text-lg font-bold text-ink mb-3 flex items-center gap-2">
                  <CategoryIcon id={c.id} className="w-5 h-5 text-primary" />
                  <span>{c.name}</span>
                  <span className="text-xs text-muted font-normal tabular-nums">
                    （{grouped[c.id].length}語）
                  </span>
                </h2>
                <dl className="grid gap-3 sm:grid-cols-2">
                  {grouped[c.id].map((f, i) => (
                    <div key={i} className="p-4 rounded-xl bg-panel border border-line">
                      <dt className="font-bold text-primary mb-1 flex flex-wrap items-baseline gap-x-2">
                        <span>{f.term}</span>
                        {f.reading && (
                          <span className="text-xs text-muted font-normal">
                            （{f.reading}）
                          </span>
                        )}
                      </dt>
                      <dd className="text-sm text-ink leading-relaxed">{f.definition}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            ) : null
          )}
        </div>
      )}
    </div>
  );
}

export default function GlossaryPage() {
  return (
    <Suspense fallback={<div className="max-w-4xl mx-auto px-4 py-10 text-muted">読み込み中…</div>}>
      <GlossaryContent />
    </Suspense>
  );
}
