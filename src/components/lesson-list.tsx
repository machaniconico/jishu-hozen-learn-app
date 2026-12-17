"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import { isLessonComplete } from "@/lib/progress";
import type { Lesson } from "@/lib/lessons-data";

interface LessonListProps {
  lessons: Lesson[];
  basePath: string;
  categoryId: string;
}

export function LessonList({ lessons, basePath, categoryId }: LessonListProps) {
  const [completed, setCompleted] = useState<Set<string>>(new Set());

  useEffect(() => {
    const refresh = () => {
      const done = new Set<string>();
      for (const lesson of lessons) {
        if (isLessonComplete(categoryId, lesson.id)) {
          done.add(lesson.id);
        }
      }
      setCompleted(done);
    };
    refresh();
    const onStorage = (e: StorageEvent) => {
      if (e.key === "jishu-hozen-progress") refresh();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [categoryId, lessons]);

  const sorted = [...lessons].sort((a, b) => a.order - b.order);

  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      {sorted.map((lesson) => {
        const done = completed.has(lesson.id);
        return (
          <Link
            key={lesson.id}
            href={`${basePath}/${lesson.id}`}
            className={`group flex items-start gap-3 px-4 py-3 rounded-xl border transition-colors ${
              done
                ? "bg-success/5 border-success/50 hover:bg-success/10"
                : "bg-raised border-line hover:bg-raised hover:border-line"
            }`}
          >
            <span
              className={`flex-shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold mt-0.5 tabular-nums ${done ? "bg-success/15 text-success" : "bg-panel text-ink border border-line"}`}
            >
              {lesson.order}
            </span>
            <div className="min-w-0 flex-1">
              <p
                className={`text-sm font-medium truncate transition-colors ${
                  done ? "text-success" : "text-ink"
                }`}
              >
                {lesson.title}
              </p>
              <p className="text-xs text-muted mt-0.5 line-clamp-1">
                {lesson.description}
              </p>
            </div>
            {done && (
              <svg
                className="w-4 h-4 text-success shrink-0 mt-1"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2.5}
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
              </svg>
            )}
          </Link>
        );
      })}
    </div>
  );
}
