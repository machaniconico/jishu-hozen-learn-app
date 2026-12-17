"use client";

import { useState } from "react";
import { Quiz, type QuizQuestion } from "@/components/quiz";
import { isLessonComplete, markLessonComplete } from "@/lib/progress";
import { notifyProgressChange } from "@/lib/client-state";

/**
 * 章末クイズの結果を講義の完了に連動させる。
 * 全問正解で完了。完了済みの講義は、解き直すたびに点数を更新する。
 */
export function LessonQuiz({
  storageId,
  lessonId,
  questions,
}: {
  storageId: string;
  lessonId: string;
  questions: QuizQuestion[];
}) {
  const [notice, setNotice] = useState<"completed" | "failed" | null>(null);

  const onComplete = (score: number) => {
    if (score < questions.length && !isLessonComplete(storageId, lessonId)) {
      setNotice(null);
      return;
    }
    const saved = markLessonComplete(storageId, lessonId, score);
    setNotice(saved.ok ? "completed" : "failed");
    notifyProgressChange();
  };

  return (
    <>
      <Quiz questions={questions} onComplete={onComplete} />
      <p role="status" className="mt-3 text-sm font-bold">
        {notice === "completed" && <span className="text-success">この講義を完了として記録しました。</span>}
        {notice === "failed" && <span className="text-danger">完了を保存できませんでした。</span>}
      </p>
    </>
  );
}
