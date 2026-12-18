import Link from "next/link";
import { CategoryIcon } from "@/components/icons";
import { statusLabels, type StudyRoadmap } from "@/lib/study-roadmap";

const tones = {
  focus: "text-caution",
  steady: "text-success",
  insufficient: "text-muted",
  unstarted: "text-muted",
};

function formatPercent(percent: number | null) {
  if (percent === null) return "未回答";
  if (percent < 70 && percent >= 69.95) return "70%未満";
  return `${Math.round(percent * 10) / 10}%`;
}

export function StudyRoadmapPanel({ roadmap }: { roadmap: StudyRoadmap }) {
  const grade = roadmap.status === "available" ? roadmap.grade : null;
  return (
    <section className="mb-8 rounded-2xl border border-line bg-panel px-4 pt-5 sm:px-6 text-ink">
      <h2 className="text-lg font-bold">{grade && `${grade}級 `}科目別ロードマップ</h2>
      {roadmap.status === "unavailable" ? (
        <p className="py-4 text-sm text-muted">保存データを読み取れないため、弱点を診断できません。</p>
      ) : (
        <>
          <p className="mt-1 mb-4 text-sm leading-relaxed text-muted">
            異なる5問以上に答えると、設問ごとの正答率の平均が70%未満の科目を「重点復習」と表示します。
          </p>
          <ul className="text-sm tabular-nums">
            {roadmap.subjects.map((s) => (
              <li key={s.category} className="grid items-center gap-3 border-t border-line py-4 md:grid-cols-[11rem_1fr_auto]">
                <div className="flex flex-wrap items-center justify-between gap-1 md:block">
                  <h3 className="flex items-center gap-2 font-bold">
                    <CategoryIcon id={s.category} className="size-4" />{s.name}
                  </h3>
                  <span className={`md:ml-6 ${tones[s.status]}`}>{statusLabels[s.status]}</span>
                </div>
                <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {[
                    ["回答済み / 収録", `${s.answered} / ${s.questionCount} 問`],
                    ["平均正答率", formatPercent(s.percent)],
                    ["講義完了", `${s.completed} / ${s.total} 講`],
                    ["期限到来", `${s.due} 問`],
                  ].map(([label, value]) => (
                    <div key={label}>
                      <dt className="text-xs text-muted">{label}</dt>
                      <dd className="mt-1 font-semibold">{value}</dd>
                    </div>
                  ))}
                </dl>
                <Link href={s.action.href} className="inline-flex min-h-11 items-center justify-center rounded-lg border border-line px-3 font-semibold text-info hover:bg-raised hover:underline">
                  <span className="sr-only">{grade}級 {s.name}の</span>{s.action.label} →
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
