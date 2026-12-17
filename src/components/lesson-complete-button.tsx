"use client";

import { useEffect, useState } from "react";
import {
  isLessonComplete,
  markLessonComplete,
  unmarkLessonComplete,
} from "@/lib/progress";
import { notifyProgressChange, subscribeProgress } from "@/lib/client-state";

interface Props {
  categoryId: string;
  lessonId: string;
}

export function LessonCompleteButton({ categoryId, lessonId }: Props) {
  const [done, setDone] = useState(false);

  useEffect(() => {
    const refresh = () => setDone(isLessonComplete(categoryId, lessonId));
    refresh();
    return subscribeProgress(refresh);
  }, [categoryId, lessonId]);

  const toggle = () => {
    if (done) {
      unmarkLessonComplete(categoryId, lessonId);
      setDone(false);
    } else {
      markLessonComplete(categoryId, lessonId);
      setDone(true);
    }
    notifyProgressChange();
  };

  return (
    <button
      onClick={toggle}
      className={`w-full py-3 rounded-xl font-semibold text-sm transition-colors ${
        done
          ? "bg-success/15 border border-success text-success"
          : "bg-primary hover:bg-primary-hover text-on-primary"
      }`}
    >
      {done ? "✓ 完了済み（クリックで取り消し）" : "このレッスンを完了にする"}
    </button>
  );
}
