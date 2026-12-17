import Link from "next/link";
import type { BankQuestion } from "@/lib/exam-types";
import { getLessonForQuestion, getLessonHref } from "@/lib/lesson-question-map";

/** 解説から該当講義へ戻る導線。演習の途中では newTab で開き、解答状態を失わないようにする。 */
export function RelatedLessonLink({ q, newTab = false }: { q: BankQuestion; newTab?: boolean }) {
  const lesson = getLessonForQuestion(q);
  if (!lesson) return null;
  return (
    <Link
      href={getLessonHref(lesson)}
      {...(newTab ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      className="mt-2 inline-flex min-h-11 items-center text-sm font-bold leading-relaxed text-info underline underline-offset-4 [word-break:auto-phrase]"
    >
      <span>
        関連テキスト：第{lesson.order}講 {lesson.title} を復習 →
        {newTab && <span className="ml-1 text-xs font-normal whitespace-nowrap">（別タブ）</span>}
      </span>
    </Link>
  );
}
