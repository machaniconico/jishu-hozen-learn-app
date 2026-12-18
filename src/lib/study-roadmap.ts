import { CATEGORIES, getCategoryStorageId, getLessons, type CategoryId, type Grade } from "@/lib/lessons-data";
import { getLessonForQuestion, getLessonHref } from "@/lib/lesson-question-map";
import { getBankQuestions } from "@/lib/question-bank";
import { buildDueReviewSummary, validAnswerCounts, type getProgressSnapshot } from "@/lib/progress";

export const statusLabels = {
  unstarted: "未着手",
  insufficient: "判断材料が少ない",
  focus: "重点復習",
  steady: "順調",
};

type Status = keyof typeof statusLabels;

function diagnose(answered: number, percent: number | null): Status {
  if (percent === null) return "unstarted";
  if (answered < 5) return "insufficient";
  return percent < 70 ? "focus" : "steady";
}

export function quizHref(grade: Grade, category: CategoryId) {
  return `/quiz?grade=${grade}&category=${category}`;
}

export function buildStudyRoadmap(
  grade: Grade, snapshot: ReturnType<typeof getProgressSnapshot>, today: string
) {
  const { progress, status } = snapshot;
  if (!progress || status === "corrupt" || status === "unsupported-version" || status === "unavailable") {
    return { status: "unavailable" as const, subjects: [] };
  }

  const dueIds = new Set(buildDueReviewSummary(progress, today).queue.map(({ id }) => id));
  const subjects = CATEGORIES.map(({ id: category, name }) => {
    const questions = getBankQuestions({ grade, category });
    const lessons = getLessons(grade, category);
    const completed = progress.categories[getCategoryStorageId(grade, category)]?.lessons;
    const remaining = lessons.filter((lesson) => !completed?.[lesson.id]);
    let answered = 0;
    let sum = 0;
    let due = 0;
    let firstWrong;
    // 現在のバンクを起点にし、回答回数にかかわらず各設問を一度だけ数える。
    for (const q of questions) {
      if (dueIds.has(q.id)) due++;
      const stat = progress.answerLog?.[q.id];
      if (!stat || !validAnswerCounts(stat)) continue;
      const attempts = stat.correct + stat.wrong;
      if (!attempts) continue;
      answered++;
      sum += stat.correct / attempts;
      if (stat.wrong && !firstWrong) firstWrong = q;
    }
    // 加算の浮動小数点誤差だけを除き、表示用の整数には丸めず判定する。
    const percent = answered ? Number((sum * 100 / answered).toFixed(12)) : null;
    const status = diagnose(answered, percent);
    const lesson = status === "focus" && firstWrong ? getLessonForQuestion(firstWrong)
      : status === "steady" ? remaining[0] : null;
    const action = due
      ? { href: `/review?grade=${grade}&category=${category}`, label: "期限の問題を復習" }
      : lesson
        ? { href: getLessonHref(lesson), label: status === "focus" ? "関連講義を復習" : "次の講義を読む" }
        : { href: quizHref(grade, category), label: "一問一答を解く" };
    return {
      grade, category, name, status, answered, questionCount: questions.length, percent, due,
      completed: lessons.length - remaining.length, total: lessons.length, action,
    };
  });
  return { status: "available" as const, grade, subjects };
}

export type StudyRoadmap = ReturnType<typeof buildStudyRoadmap>;
export type Subject = StudyRoadmap["subjects"][number];

/** 期限件数、重点復習、正答率の順。同率なら出題範囲の掲載順を保つ。 */
export function prioritySubject({ subjects }: StudyRoadmap) {
  return subjects.filter((s) => s.due || s.status === "focus").sort((a, b) =>
    b.due - a.due || Number(b.status === "focus") - Number(a.status === "focus")
    || (a.percent ?? 100) - (b.percent ?? 100)
  )[0];
}

export function examPlan(daysLeft: number | null, remaining: number) {
  return {
    perDay: daysLeft !== null && daysLeft > 0 ? Math.ceil(Math.max(0, remaining) / daysLeft) : null,
    href: daysLeft === 0 ? "/cheatsheet" : null,
  };
}

export function reviewParams(params: Pick<URLSearchParams, "get">, target: Grade | null, dailyLimit: number) {
  const grade = params.get("grade");
  const category = CATEGORIES.find((c) => c.id === params.get("category"));
  const start = params.get("start");
  return {
    grade: grade === "1" || grade === "2" ? grade : target ?? "all",
    category: category?.id ?? "all",
    limit: start === "5" ? 5 : start === "daily" ? dailyLimit : null,
  } as const;
}
