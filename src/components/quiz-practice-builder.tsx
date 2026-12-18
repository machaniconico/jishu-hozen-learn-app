"use client";

import { CATEGORIES } from "@/lib/lessons-data";
import { getPracticeCandidates, PRACTICE_COUNTS, type QuizPracticeSettings } from "@/lib/quiz-practice-settings";

export function practiceChoice(active: boolean) {
  return `min-h-11 min-w-11 rounded-lg border px-1.5 py-2 text-sm cursor-pointer active:bg-raised ${
    active ? "border-info bg-info/10 text-ink font-bold" : "border-line text-muted hover:bg-raised"
  }`;
}

function Choices<T extends string | number>({ label, options, value, onChange }: {
  label: string;
  options: readonly (readonly [T, string])[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-2 font-semibold">{label}</legend>
      <div className="grid grid-flow-col auto-cols-fr gap-2">
        {options.map(([id, name]) => (
          <button key={id} type="button" aria-pressed={value === id}
            className={practiceChoice(value === id)} onClick={() => onChange(id)}>
            {name}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export function QuizPracticeBuilder({ settings, onChange, onStart }: {
  settings: QuizPracticeSettings;
  onChange: (settings: QuizPracticeSettings) => void;
  onStart: () => void;
}) {
  const { grade, categories, difficulty, count, priority, instantFeedback } = settings;
  const { counts, total, actualCount } = getPracticeCandidates(settings);
  const error = categories.length === 0 ? "科目を1つ以上選んでください。"
    : total === 0 ? "候補が0問です。科目か難易度を変更してください。" : null;

  return (
    <div className="space-y-5 rounded-2xl border border-line bg-panel p-4 sm:p-6 text-sm text-ink leading-relaxed tabular-nums [word-break:auto-phrase]">
      <div className="grid sm:grid-cols-[1fr_2fr] gap-5">
        <Choices label="級" options={[["2", "2級"], ["1", "1級"]]} value={grade}
          onChange={grade => onChange({ ...settings, grade })} />
        <Choices label="難易度" value={difficulty}
          options={[["all", "すべて"], ["basic", "基礎"], ["standard", "標準"], ["hard", "応用"]]}
          onChange={difficulty => onChange({ ...settings, difficulty })} />
      </div>
      <fieldset aria-invalid={!!error} aria-describedby="practice-hint">
        <legend className="font-semibold">科目（{categories.length} / {CATEGORIES.length} 選択）</legend>
        <p id="practice-hint" role="status" className={error ? "text-danger" : "text-muted"}>
          {error ?? "選んだ科目からできるだけ均等に出題します。"}
        </p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {CATEGORIES.map(({ id, name }) => {
            const selected = categories.includes(id);
            return (
              <label key={id} className={`flex items-center gap-2 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-info ${practiceChoice(selected)}`}>
                <input type="checkbox" className="size-5 shrink-0 accent-info" checked={selected}
                  onChange={() => onChange({ ...settings, categories: selected
                    ? categories.filter(c => c !== id) : [...categories, id] })} />
                {name}
                <span className="ml-auto font-normal whitespace-nowrap">候補 {counts[id]}問</span>
              </label>
            );
          })}
        </div>
      </fieldset>
      <Choices label="希望する問題数" value={count} options={PRACTICE_COUNTS.map(n => [n, `${n}問`] as const)}
        onChange={count => onChange({ ...settings, count })} />
      <Choices label="科目内の出題優先" value={priority}
        options={[["balanced", "バランス"], ["unseen", "未出題優先"], ["weak", "苦手優先"]]}
        onChange={priority => onChange({ ...settings, priority })} />
      <label className="flex min-h-11 items-center gap-3 cursor-pointer">
        <input type="checkbox" className="size-5 shrink-0 accent-info" checked={instantFeedback}
          onChange={e => onChange({ ...settings, instantFeedback: e.target.checked })} />
        1問ごとに即時解説を表示する
      </label>
      <div role="status" className="border-t border-line pt-4">
        <div className="flex items-center justify-between gap-2">
          <span>候補合計 {total}問</span>
          <strong className="text-base">出題数 {actualCount}問</strong>
        </div>
        {total > 0 && total < count && <p className="text-muted">希望の{count}問に満たないため、候補をすべて出題します。</p>}
      </div>
      <button type="button" disabled={!actualCount} aria-describedby="practice-hint" onClick={onStart}
        className="w-full min-h-12 rounded-xl bg-primary hover:bg-primary-hover disabled:bg-raised disabled:text-muted text-on-primary font-bold text-base">
        短時間演習を始める（{actualCount}問）
      </button>
    </div>
  );
}
