"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  getBookmarks,
  getDaysUntilExam,
  getLastLesson,
  getStreak,
  getWrongQuestionIds,
  type LastLessonRecord,
} from "@/lib/progress";

export function HomeResumeBanner() {
  const [lastLesson, setLastLesson] = useState<LastLessonRecord | null>(null);
  const [wrongCount, setWrongCount] = useState(0);
  const [bookmarkCount, setBookmarkCount] = useState(0);
  const [streak, setStreak] = useState(0);
  const [daysLeft, setDaysLeft] = useState<number | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setLastLesson(getLastLesson());
    setWrongCount(getWrongQuestionIds().length);
    setBookmarkCount(getBookmarks().length);
    setStreak(getStreak());
    setDaysLeft(getDaysUntilExam());
    setReady(true);
  }, []);

  if (!ready) return null;
  if (!lastLesson && wrongCount === 0 && bookmarkCount === 0 && streak === 0) return null;

  return (
    <section className="px-4 sm:px-6 lg:px-8 -mt-4 mb-6">
      <div className="max-w-5xl mx-auto rounded-2xl border border-amber-500/35 bg-gray-900 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-extrabold text-amber-400">🔖 学習しおり</span>
            {streak > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 text-[11px] font-bold">
                🔥 {streak}日連続学習中
              </span>
            )}
            {daysLeft !== null && daysLeft >= 0 && (
              <span className="px-2 py-0.5 rounded-full bg-orange-500/15 text-orange-300 text-[11px] font-bold">
                試験まであと {daysLeft} 日
              </span>
            )}
          </div>
          {lastLesson && (
            <p className="text-sm text-gray-200 truncate">
              前回の続き：<strong className="text-gray-100">{lastLesson.grade}級「{lastLesson.title}」</strong>
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {lastLesson && (
            <Link
              href={`/learn/${lastLesson.grade}/${lastLesson.category}/${lastLesson.lessonId}`}
              className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-gray-950 font-bold text-xs transition-colors"
            >
              続きから読む →
            </Link>
          )}
          {wrongCount > 0 && (
            <Link
              href="/review"
              className="px-3.5 py-2 rounded-xl bg-red-500/15 border border-red-500/40 text-red-300 hover:bg-red-500/25 font-bold text-xs transition-colors"
            >
              復習待ち {wrongCount}問
            </Link>
          )}
          <Link
            href="/dashboard"
            className="px-3.5 py-2 rounded-xl bg-gray-800 border border-gray-700 text-gray-300 hover:bg-gray-700 font-semibold text-xs transition-colors"
          >
            進捗ボード
          </Link>
        </div>
      </div>
    </section>
  );
}
