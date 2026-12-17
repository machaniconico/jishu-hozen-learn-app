"use client";

import { useEffect, useState } from "react";
import { getCategoryCompletionCount } from "@/lib/progress";

interface ProgressBarProps {
  categoryId: string;
  totalLessons: number;
}

export function ProgressBar({ categoryId, totalLessons }: ProgressBarProps) {
  const [stats, setStats] = useState({ completed: 0, total: totalLessons, percent: 0 });

  useEffect(() => {
    const refresh = () =>
      setStats(getCategoryCompletionCount(categoryId, totalLessons));
    refresh();
    const onStorage = (e: StorageEvent) => {
      if (e.key === "jishu-hozen-progress") refresh();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [categoryId, totalLessons]);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-sm">
        <span className="text-muted">学習進捗</span>
        <span className="text-ink font-semibold tabular-nums">
          {stats.completed} / {stats.total} レッスン（{stats.percent}%）
        </span>
      </div>
      <div className="h-2 rounded-full bg-raised overflow-hidden">
        <div
          className="h-full bg-success transition-all duration-300"
          style={{ width: `${stats.percent}%` }}
        />
      </div>
    </div>
  );
}
