"use client";

import { useEffect, useRef, useState } from "react";
import type { CategoryId, Grade, LessonSection } from "@/lib/lessons-data";
import { LessonRenderer } from "@/components/lesson-renderer";
import { BookmarkIcon, DocumentIcon, EyeOffIcon, PencilIcon, PrinterIcon } from "@/components/icons";
import {
  getLessonNote,
  isBookmarked,
  recordLastLesson,
  saveLessonNote,
  toggleBookmark,
} from "@/lib/progress";

interface Props {
  lessonId: string;
  title: string;
  grade: Grade;
  category: CategoryId;
  keyPoints?: string[];
  sections: LessonSection[];
}

export function LessonStudyShell({
  lessonId,
  title,
  grade,
  category,
  keyPoints,
  sections,
}: Props) {
  const [redSheet, setRedSheet] = useState(false);
  const [bookmarked, setBookmarked] = useState(false);
  const [note, setNote] = useState("");
  const [saveNotice, setSaveNotice] = useState<"saved" | "failed" | null>(null);
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [showToc, setShowToc] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 静的書き出しの HTML と一致させるため localStorage はマウント後に読む
    setBookmarked(isBookmarked(lessonId));
    setNote(getLessonNote(lessonId));
    recordLastLesson({ grade, category, lessonId, title });
  }, [lessonId, grade, category, title]);

  // 章の移動・離脱時に表示タイマーを片付ける
  useEffect(() => {
    return () => {
      if (noticeTimer.current) clearTimeout(noticeTimer.current);
      setSaveNotice(null);
    };
  }, [lessonId]);

  const headings = sections
    .map((s, idx) => ({ idx, heading: s.heading, type: s.type }))
    .filter((x) => Boolean(x.heading));

  const handleBookmark = () => {
    setBookmarked(toggleBookmark(lessonId));
  };

  const handleNoteChange = (val: string) => {
    setNote(val);
    const result = saveLessonNote(lessonId, val);
    if (noticeTimer.current) clearTimeout(noticeTimer.current);
    setSaveNotice(result.ok ? "saved" : "failed");
    // 失敗表示は次に保存できるまで残す
    if (result.ok) noticeTimer.current = setTimeout(() => setSaveNotice(null), 1500);
  };

  return (
    <div className="lesson-study">
      {/* Sticky study toolbar */}
      <div className="sticky top-[var(--header-h)] z-30 mb-6 flex items-center justify-between gap-2 overflow-x-auto scrollbar-hide sm:flex-wrap p-3 rounded-xl bg-panel border border-line shadow-lg shadow-black/10 print:hidden">
        <div className="flex shrink-0 sm:shrink sm:flex-wrap items-center gap-2 whitespace-nowrap">
          <button
            type="button"
            aria-pressed={redSheet}
            onClick={() => setRedSheet((v) => !v)}
            className={`inline-flex items-center gap-1.5 min-h-11 px-3 rounded-lg text-sm font-bold border transition-colors ${
              redSheet
                ? "bg-primary/15 border-primary text-ink"
                : "bg-raised border-line text-ink hover:border-primary"
            }`}
          >
            <EyeOffIcon className="w-4 h-4" />
            {redSheet ? "赤シート ON" : "赤シート暗記"}
          </button>

          <button
            type="button"
            onClick={handleBookmark}
            className={`inline-flex items-center gap-1.5 min-h-11 px-3 rounded-lg text-sm font-bold border transition-colors ${
              bookmarked
                ? "bg-primary/15 border-primary text-ink"
                : "bg-raised border-line text-ink hover:border-primary"
            }`}
          >
            <BookmarkIcon className={`w-4 h-4 ${bookmarked ? "fill-current" : ""}`} />
            {bookmarked ? "付箋済み" : "付箋をつける"}
          </button>

          {headings.length >= 3 && (
            <button
              type="button"
              onClick={() => setShowToc((v) => !v)}
              className="inline-flex items-center gap-1.5 min-h-11 px-3 rounded-lg text-sm font-semibold bg-raised border border-line text-ink hover:bg-raised"
            >
              <DocumentIcon className="w-4 h-4" /> 目次（{headings.length}）
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap min-h-11 px-3 rounded-lg text-sm font-semibold bg-raised border border-line text-muted hover:text-ink hover:bg-raised"
        >
          <PrinterIcon className="w-4 h-4" /> 印刷 / PDF
        </button>
      </div>

      {/* Collapsible Table of Contents */}
      {showToc && headings.length > 0 && (
        <nav className="mb-8 p-4 rounded-xl bg-panel border border-line print:hidden">
          <p className="text-sm font-bold text-ink mb-2.5">この章の目次</p>
          <ol className="grid sm:grid-cols-2 gap-1.5 text-xs">
            {headings.map((h, i) => (
              <li key={h.idx}>
                <a
                  href={`#sec-${h.idx}`}
                  onClick={() => setShowToc(false)}
                  className="flex items-center gap-2 py-1 px-2 rounded hover:bg-raised text-ink hover:text-ink transition-colors"
                >
                  <span className="text-muted font-mono">{i + 1}.</span>
                  <span className="truncate">{h.heading}</span>
                </a>
              </li>
            ))}
          </ol>
        </nav>
      )}

      {/* Key Points Summary Box (Book Chapter Opener) */}
      {keyPoints && keyPoints.length > 0 && (
        <div className="mb-8 rounded-2xl border border-info/40 bg-info/10 p-5">
          <p className="text-sm font-extrabold text-info mb-2.5 flex items-center gap-1.5">
            この章の学習目標・3大ポイント
          </p>
          <ul className="space-y-1.5">
            {keyPoints.map((kp, i) => (
              <li key={i} className="flex items-start gap-2 text-base text-ink leading-relaxed">
                <span className="text-info font-bold shrink-0">{i + 1}.</span>
                <span>{kp}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Main textbook body */}
      <LessonRenderer sections={sections} redSheet={redSheet} />

      {/* Personal Study Note */}
      <section className="mt-10 p-5 rounded-2xl bg-panel border border-line print:hidden">
        <div className="flex items-center justify-between mb-2">
          <label htmlFor={`note-${lessonId}`} className="text-xs font-bold text-ink flex items-center gap-1.5">
            <PencilIcon className="w-4 h-4" /> マイ学習メモ（このブラウザに自動保存）
          </label>
          <span role="status" className="text-xs">
            {saveNotice === "saved" && <span className="text-success">保存しました ✓</span>}
            {saveNotice === "failed" && <span className="text-danger font-bold">⚠ 保存できませんでした</span>}
          </span>
        </div>
        <textarea
          id={`note-${lessonId}`}
          rows={3}
          value={note}
          onChange={(e) => handleNoteChange(e.target.value)}
          placeholder="自分の職場の設備に当てはめた気づき、覚えにくい語呂合わせなどをメモできます..."
          className="w-full rounded-xl bg-surface border border-line px-3.5 py-2.5 text-base text-ink placeholder:text-muted focus:border-primary focus:outline-none"
        />
      </section>
    </div>
  );
}
