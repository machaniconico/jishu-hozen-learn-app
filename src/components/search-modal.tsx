"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ALL_LESSONS, CATEGORIES } from "@/lib/lessons-data";
import { FLASHCARDS } from "@/lib/flashcard-data";
import { getBookmarks } from "@/lib/progress";

const CAT_MAP = Object.fromEntries(CATEGORIES.map((c) => [c.id, c]));

export function SearchModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const [bookmarks, setBookmarks] = useState<string[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    setBookmarks(getBookmarks());
    setTimeout(() => inputRef.current?.focus(), 40);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
        return;
      }
      const panel = panelRef.current;
      // ネイティブの確認ダイアログが上に出ている間は、そちらのフォーカス拘束に任せる
      if (e.key !== "Tab" || !panel || document.querySelector("dialog[open]")) return;
      const items = panel.querySelectorAll<HTMLElement>("a[href], button:not([disabled]), input");
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (!panel.contains(active) || active === (e.shiftKey ? first : last)) {
        e.preventDefault();
        (e.shiftKey ? last : first)?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const q = query.trim().toLowerCase();

  const matchedLessons = useMemo(() => {
    if (!q) return [];
    return ALL_LESSONS.filter((l) => {
      if (l.title.toLowerCase().includes(q) || l.description.toLowerCase().includes(q)) return true;
      if (l.keyPoints?.some((kp) => kp.toLowerCase().includes(q))) return true;
      return l.sections.some(
        (s) =>
          s.heading?.toLowerCase().includes(q) ||
          s.text?.toLowerCase().includes(q) ||
          s.items?.some((it) => it.toLowerCase().includes(q))
      );
    }).slice(0, 8);
  }, [q]);

  const matchedTerms = useMemo(() => {
    if (!q) return [];
    return FLASHCARDS.filter(
      (f) =>
        f.term.toLowerCase().includes(q) ||
        f.reading?.toLowerCase().includes(q) ||
        f.definition.toLowerCase().includes(q)
    ).slice(0, 8);
  }, [q]);

  const bookmarkedLessons = useMemo(
    () => ALL_LESSONS.filter((l) => bookmarks.includes(l.id)),
    [bookmarks]
  );

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[100] bg-black/70 backdrop-blur-sm flex items-start justify-center p-4 pt-16 sm:pt-24"
      onClick={onClose}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="サイト内検索"
        className="w-full max-w-2xl rounded-2xl bg-panel border border-line shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search input */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-line">
          <svg className="w-5 h-5 text-primary shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="テキスト全62講・用語150語を横断検索（例: OEE、7ステップ、FRL、MTBF、第三角法）"
            aria-label="検索キーワード"
            className="flex-1 min-w-0 bg-transparent text-base text-ink placeholder:text-muted focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="px-2 py-0.5 rounded bg-raised text-xs text-muted hover:text-ink"
          >
            ESC
          </button>
        </div>

        {/* Body */}
        <div className="max-h-[65vh] overflow-y-auto p-4 space-y-5">
          {!q ? (
            <>
              {bookmarkedLessons.length > 0 && (
                <div>
                  <p className="text-xs font-bold text-ink mb-2">付箋をつけたレッスン（{bookmarkedLessons.length}）</p>
                  <div className="space-y-1">
                    {bookmarkedLessons.map((l) => (
                      <Link
                        key={l.id}
                        href={`/learn/${l.grade}/${l.category}/${l.id}`}
                        onClick={onClose}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg hover:bg-raised transition-colors"
                      >
                        <span className="text-sm text-ink font-medium">{l.title}</span>
                        <span className="text-xs text-muted shrink-0">
                          {l.grade}級 · {CAT_MAP[l.category]?.name}
                        </span>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
              <div>
                <p className="text-xs font-bold text-muted mb-2">よく検索されるキーワード</p>
                <div className="flex flex-wrap gap-1.5">
                  {["OEE", "7ステップ", "ハインリッヒ", "MTBF", "PM分析", "FRL", "パスカル", "第三角法", "バスタブ曲線", "ラダー図", "LOTO", "CBM"].map(
                    (kw) => (
                      <button
                        key={kw}
                        type="button"
                        onClick={() => setQuery(kw)}
                        className="px-2.5 py-1 rounded-full bg-raised border border-line text-xs text-ink hover:border-primary hover:text-ink"
                      >
                        {kw}
                      </button>
                    )
                  )}
                </div>
              </div>
            </>
          ) : matchedLessons.length === 0 && matchedTerms.length === 0 ? (
            <p className="text-sm text-muted text-center py-8">
              「{query}」に一致するテキストや用語が見つかりませんでした。
            </p>
          ) : (
            <>
              {matchedLessons.length > 0 && (
                <div>
                  <p className="text-xs font-bold text-ink mb-2">テキスト（{matchedLessons.length}件）</p>
                  <div className="space-y-1">
                    {matchedLessons.map((l) => (
                      <Link
                        key={l.id}
                        href={`/learn/${l.grade}/${l.category}/${l.id}`}
                        onClick={onClose}
                        className="block px-3 py-2.5 rounded-xl hover:bg-raised transition-colors"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-bold text-ink">{l.title}</span>
                          <span className="text-xs text-muted shrink-0">
                            {l.grade}級 · {CAT_MAP[l.category]?.name}
                          </span>
                        </div>
                        <p className="text-xs text-muted mt-0.5 line-clamp-1">{l.description}</p>
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              {matchedTerms.length > 0 && (
                <div>
                  <p className="text-xs font-bold text-ink mb-2">用語集（{matchedTerms.length}件）</p>
                  <div className="space-y-1.5">
                    {matchedTerms.map((t, idx) => (
                      <Link
                        key={idx}
                        href="/glossary"
                        onClick={onClose}
                        className="block px-3 py-2 rounded-xl bg-surface border border-line hover:border-primary transition-colors"
                      >
                        <p className="text-xs font-bold text-info">{t.term}</p>
                        <p className="text-xs text-muted mt-0.5 line-clamp-2">{t.definition}</p>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
