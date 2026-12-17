"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type Ref } from "react";
import Link from "next/link";
import {
  CALC_TOPICS,
  checkNumericAnswer,
  generateDrill,
  generateSimilarProblem,
  parseNumericInput,
  type CalcProblem,
  type CalcTopicId,
} from "@/lib/calc-generator";
import { recordCalcAttempt } from "@/lib/progress";
import { isNativeActivationTarget, useStudyShortcuts } from "@/components/use-study-shortcuts";
import { chipClass } from "@/lib/ui";

const COUNT_OPTIONS = [5, 10, 20] as const;
const ALL_TOPIC_IDS = CALC_TOPICS.map((t) => t.id);
const HINT_LABELS = ["公式ヒント", "数値代入ヒント", "全ステップ解法"] as const;

type AnswerFormat = "choice" | "numeric";
type DrillStyle = "single" | "batch";

const FORMAT_OPTIONS: { id: AnswerFormat; label: string }[] = [
  { id: "choice", label: "4択" },
  { id: "numeric", label: "数値入力" },
];
const STYLE_OPTIONS: { id: DrillStyle; label: string }[] = [
  { id: "single", label: "1問集中（即時解説・ヒント付き）" },
  { id: "batch", label: "まとめて演習" },
];

interface DrillItem {
  problem: CalcProblem;
  choice: number | null;
  input: string;
  hintLevel: number;
  /** 1問集中モードで解答を確定したか */
  done: boolean;
}

const newItem = (problem: CalcProblem): DrillItem => ({
  problem,
  choice: null,
  input: "",
  hintLevel: 0,
  done: false,
});

const isAnswered = (item: DrillItem, format: AnswerFormat) =>
  format === "numeric" ? parseNumericInput(item.input) !== null : item.choice !== null;

const isCorrect = (item: DrillItem, format: AnswerFormat) =>
  format === "numeric"
    ? checkNumericAnswer(item.input, item.problem.numericAnswer)
    : item.choice === item.problem.answer;

const optionLetter = (i: number) => String.fromCharCode(65 + i);

const PRIMARY_BUTTON =
  "min-h-11 rounded-xl bg-primary hover:bg-primary-hover text-on-primary font-bold transition-colors disabled:bg-raised disabled:text-muted disabled:cursor-not-allowed";
const SECONDARY_BUTTON =
  "min-h-11 rounded-xl border border-line bg-raised text-ink font-semibold transition-colors hover:border-muted";
const LINK_BUTTON = "min-h-11 text-xs text-muted hover:text-ink underline";

function Segmented<T extends string>({
  legend,
  value,
  options,
  onChange,
}: {
  legend: string;
  value: T;
  options: { id: T; label: string }[];
  onChange: (id: T) => void;
}) {
  return (
    <fieldset>
      <legend className="text-sm font-semibold text-ink mb-3">{legend}</legend>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            aria-pressed={value === o.id}
            onClick={() => onChange(o.id)}
            className={chipClass(value === o.id)}
          >
            {o.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

function ChoiceList({
  item,
  revealed,
  onSelect,
}: {
  item: DrillItem;
  revealed: boolean;
  onSelect: (optIdx: number) => void;
}) {
  const { problem, choice } = item;
  return (
    <div className="space-y-2">
      {problem.options.map((opt, optIdx) => {
        let cls = "bg-raised border-line text-ink hover:border-muted";
        let mark = "";
        if (revealed) {
          if (optIdx === problem.answer) {
            cls = "bg-success/15 border-success text-success";
            mark = "○ 正解";
          } else if (optIdx === choice) {
            cls = "bg-danger/15 border-danger text-danger";
            mark = "× あなたの解答";
          } else {
            cls = "bg-raised border-line text-muted";
          }
        } else if (choice === optIdx) {
          cls = "bg-primary/15 border-primary text-ink";
        }
        return (
          <button
            key={optIdx}
            type="button"
            onClick={() => onSelect(optIdx)}
            disabled={revealed}
            aria-pressed={choice === optIdx}
            className={`w-full min-h-11 flex items-center justify-between gap-3 text-left px-4 py-2.5 rounded-lg border text-sm tabular-nums transition-colors ${cls}`}
          >
            <span>
              <span className="font-mono mr-2">{optionLetter(optIdx)}.</span>
              {opt}
            </span>
            {mark && <span className="text-xs font-semibold shrink-0">{mark}</span>}
          </button>
        );
      })}
    </div>
  );
}

function NumericField({
  id,
  item,
  disabled,
  inputRef,
  onChange,
  onEnter,
}: {
  id: string;
  item: DrillItem;
  disabled: boolean;
  inputRef?: Ref<HTMLInputElement>;
  onChange: (value: string) => void;
  onEnter: () => void;
}) {
  const { unit, decimalPlaces } = item.problem.numericAnswer;
  const invalid = item.input.trim() !== "" && parseNumericInput(item.input) === null;

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    // IME の変換確定 Enter は解答確定にしない（keyCode 229 は Safari 向け）
    if (e.key !== "Enter" || e.nativeEvent.isComposing || e.keyCode === 229) return;
    // 確定後にフォーカスが移るボタンが、同じ Enter で押されないようにする
    e.preventDefault();
    if (!e.repeat) onEnter();
  };

  return (
    <div>
      <label htmlFor={id} className="block text-xs font-semibold text-muted mb-1.5">
        解答（単位: {unit}）
      </label>
      <div className="flex items-center gap-3">
        <input
          id={id}
          ref={inputRef}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          enterKeyHint="done"
          value={item.input}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          aria-invalid={invalid}
          aria-describedby={`${id}-help`}
          className="w-full min-w-0 max-w-xs rounded-lg border border-line bg-surface px-4 py-2.5 text-base text-ink tabular-nums focus:border-primary disabled:text-muted"
        />
        <span className="text-base font-semibold text-ink shrink-0" aria-hidden="true">
          {unit}
        </span>
      </div>
      <p id={`${id}-help`} className={`mt-1.5 text-xs ${invalid ? "text-danger" : "text-muted"}`}>
        {invalid
          ? "数値だけを入力してください（単位は不要です）。"
          : `割り切れないときは四捨五入して小数第${decimalPlaces}位まで。全角数字も使えます。`}
      </p>
    </div>
  );
}

function Explanation({ item, format }: { item: DrillItem; format: AnswerFormat }) {
  const correct = isCorrect(item, format);
  return (
    <div className="mt-3 p-3 bg-surface rounded-lg border border-line tabular-nums">
      <p className="text-sm text-ink mb-1">
        <span className="font-semibold text-muted mr-1">正解:</span>
        {item.problem.answerText}
        <span className={`ml-2 font-semibold ${correct ? "text-success" : "text-danger"}`}>
          {correct ? "○ 正解" : "× 不正解"}
        </span>
      </p>
      <p className="text-xs text-muted leading-relaxed whitespace-pre-line">
        <span className="font-semibold text-ink">解き方:</span>
        {"\n"}
        {item.problem.solution}
      </p>
    </div>
  );
}

function SaveWarning() {
  return (
    <div role="alert" className="p-3 rounded-lg border border-danger bg-danger/10 text-sm text-ink">
      <p className="font-semibold text-danger">学習記録を保存できませんでした。</p>
      <Link href="/dashboard" className="inline-flex min-h-11 items-center underline">
        ダッシュボードで保存状態を確認する →
      </Link>
    </div>
  );
}

function QuestionHeading({ problem, number }: { problem: CalcProblem; number: number }) {
  return (
    <>
      <div className="mb-3">
        <span className="inline-flex items-center px-2 py-0.5 rounded-full border border-line bg-raised text-ink text-xs font-semibold">
          {problem.topicLabel}
        </span>
      </div>
      <p className="text-ink font-medium mb-4 leading-relaxed tabular-nums">
        <span className="text-muted mr-2">Q{number}.</span>
        {problem.question}
      </p>
    </>
  );
}

export default function CalcDrillPage() {
  const [selectedTopics, setSelectedTopics] = useState<CalcTopicId[]>(ALL_TOPIC_IDS);
  const [count, setCount] = useState<number>(10);
  const [format, setFormat] = useState<AnswerFormat>("choice");
  const [style, setStyle] = useState<DrillStyle>("batch");

  const [items, setItems] = useState<DrillItem[] | null>(null);
  const [index, setIndex] = useState(0);
  /** まとめて演習は採点後、1問集中は全問終了後に true */
  const [finished, setFinished] = useState(false);
  /** この回で1件でも保存に失敗したら、次の回を始めるまで警告を出し続ける */
  const [saveFailed, setSaveFailed] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);

  const current = style === "single" && !finished ? items?.[index] : undefined;
  const currentDone = current?.done;

  // 1問集中: 出題時は入力欄へ、解答後は「次へ」へフォーカスを移す
  useEffect(() => {
    if (currentDone === undefined) return;
    if (currentDone) nextRef.current?.focus({ preventScroll: true });
    else inputRef.current?.focus({ preventScroll: true });
  }, [index, currentDone]);

  const toggleTopic = (id: CalcTopicId) => {
    setSelectedTopics((prev) =>
      prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id]
    );
  };

  const begin = useCallback(
    (length: number) => {
      const topics = selectedTopics.length > 0 ? selectedTopics : ALL_TOPIC_IDS;
      setItems(generateDrill(length, topics).map(newItem));
      setIndex(0);
      setFinished(false);
      setSaveFailed(false);
      window.scrollTo(0, 0);
    },
    [selectedTopics]
  );

  const backToConfig = () => {
    setItems(null);
    setFinished(false);
  };

  const patchItem = (i: number, patch: Partial<DrillItem>) => {
    setItems((prev) => prev && prev.map((it, j) => (j === i ? { ...it, ...patch } : it)));
  };

  const confirmSingle = (patch: Partial<DrillItem> = {}) => {
    const item = items?.[index];
    if (!item) return;
    const answered = { ...item, ...patch };
    if (item.done || !isAnswered(answered, format)) return;
    patchItem(index, { ...patch, done: true });
    if (!recordCalcAttempt(answered.problem.topic, isCorrect(answered, format)).ok) setSaveFailed(true);
  };

  const goNext = () => {
    if (!items) return;
    if (index + 1 < items.length) setIndex(index + 1);
    else setFinished(true);
    window.scrollTo(0, 0);
  };

  // 1問集中のキー操作。数値入力欄にフォーカスがある間は useStudyShortcuts が止めるので、数字入力や Enter 確定に干渉しない
  useStudyShortcuts(
    (e) => {
      if (!current) return;
      if (!currentDone) {
        const choiceIndex = /^[1-4]$/.test(e.key) ? Number(e.key) - 1 : -1;
        if (format !== "choice" || choiceIndex < 0 || choiceIndex >= current.problem.options.length) return;
        e.preventDefault();
        if (!e.repeat) confirmSingle({ choice: choiceIndex });
        return;
      }
      if (e.key === "Enter") {
        // ボタン上の Enter はブラウザ標準の click に任せる（こちらでも進むと 2 問飛ぶ）
        if (isNativeActivationTarget(e)) return;
      } else if (e.key !== "ArrowRight") {
        return;
      }
      e.preventDefault();
      if (!e.repeat) goNext();
    },
    current !== undefined
  );

  // -------------------------------------------------------------------------
  // Config screen
  // -------------------------------------------------------------------------
  if (items === null) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-10">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-ink mb-3">計算ドリル</h1>
        <p className="text-muted mb-8">
          毎回ランダムで数値が変わる計算問題。設備総合効率・稼働率・タクトタイム・MTBF/MTTR・
          オームの法則・電力・信頼度・不良率など、本番の計算問題対策を無限に繰り返せます。
        </p>

        <div className="space-y-6 p-6 bg-panel rounded-2xl border border-line">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-ink">出題する単元</h2>
              <div className="flex gap-3">
                <button type="button" onClick={() => setSelectedTopics(ALL_TOPIC_IDS)} className={LINK_BUTTON}>
                  すべて選択
                </button>
                <button type="button" onClick={() => setSelectedTopics([])} className={LINK_BUTTON}>
                  クリア
                </button>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {CALC_TOPICS.map((t) => {
                const active = selectedTopics.includes(t.id);
                return (
                  <button
                    key={t.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleTopic(t.id)}
                    title={t.desc}
                    className={chipClass(active)}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>
            {selectedTopics.length === 0 && (
              <p className="mt-2 text-xs text-muted">未選択のときは全単元から出題します。</p>
            )}
          </div>

          <Segmented legend="解答形式" value={format} options={FORMAT_OPTIONS} onChange={setFormat} />
          <Segmented legend="出題形式" value={style} options={STYLE_OPTIONS} onChange={setStyle} />

          <fieldset>
            <legend className="text-sm font-semibold text-ink mb-3">問題数</legend>
            <div className="grid grid-cols-3 gap-2">
              {COUNT_OPTIONS.map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-pressed={count === n}
                  onClick={() => setCount(n)}
                  className={`tabular-nums ${chipClass(count === n)}`}
                >
                  {n}問
                </button>
              ))}
            </div>
          </fieldset>

          <button type="button" onClick={() => begin(count)} className={`w-full py-3.5 text-base ${PRIMARY_BUTTON}`}>
            {count}問でスタート →
          </button>
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // Quiz screen
  // -------------------------------------------------------------------------
  const total = items.length;
  const score = items.filter((it) => isCorrect(it, format)).length;
  const passed = score >= Math.ceil(total * 0.6);
  const unanswered = items.filter((it) => !isAnswered(it, format)).length;

  const handleScore = () => {
    if (finished || unanswered > 0) return;
    setFinished(true);
    // 単元別の正答率（学習日の記録も含む）
    const results = items.map((it) => recordCalcAttempt(it.problem.topic, isCorrect(it, format)));
    if (results.some((r) => !r.ok)) setSaveFailed(true);
  };

  /** まとめて演習の Enter: 次の未解答へ移動し、すべて埋まっていれば採点する */
  const enterInBatch = (i: number) => {
    if (!isAnswered(items[i], format)) return;
    const open = items.map((_, j) => j).filter((j) => !isAnswered(items[j], format));
    const next = open.find((j) => j > i) ?? open[0];
    if (next === undefined) handleScore();
    else document.getElementById(`calc-input-${next}`)?.focus();
  };

  const retrySameFormula = () => {
    const similar = newItem(generateSimilarProblem(items[index].problem));
    setItems([...items.slice(0, index + 1), similar, ...items.slice(index + 1)]);
    setIndex(index + 1);
    window.scrollTo(0, 0);
  };

  const scoreCard = (
    <div className="space-y-4">
      <div
        role="status"
        className={`p-5 rounded-2xl border text-center ${
          score === total
            ? "bg-success/10 border-success"
            : passed
              ? "bg-caution/10 border-caution"
              : "bg-danger/10 border-danger"
        }`}
      >
        <p className="text-3xl font-bold text-ink tabular-nums">
          {score} / {total}
        </p>
        <p
          className={`text-sm mt-1 ${
            score === total ? "text-success" : passed ? "text-caution" : "text-danger"
          }`}
        >
          {score === total
            ? "全問正解！この調子で本番も計算問題を確実に取りましょう。"
            : passed
              ? "合格ライン（約6割）クリア。間違えた問題の解き方を確認しましょう。"
              : "もう少し。解き方をおさらいして再挑戦しましょう。"}
        </p>
      </div>
      {saveFailed && <SaveWarning />}
      <div className="flex flex-col sm:flex-row gap-3">
        <button
          type="button"
          onClick={() => begin(count)}
          className={`flex-1 py-3 text-sm ${PRIMARY_BUTTON}`}
        >
          もう一度（新しい問題）
        </button>
        <button type="button" onClick={backToConfig} className={`flex-1 py-3 text-sm ${SECONDARY_BUTTON}`}>
          条件を変更
        </button>
      </div>
    </div>
  );

  const header = (
    <div className="mb-6 flex items-center justify-between gap-3">
      <h1 className="text-2xl font-bold text-ink">
        計算ドリル
        <span className="ml-3 text-sm text-muted font-normal tabular-nums">
          {current ? `${index + 1} / ${total}問` : `${total}問`}
        </span>
      </h1>
      <button type="button" onClick={backToConfig} className={LINK_BUTTON}>
        条件を変更
      </button>
    </div>
  );

  if (current) {
    const { problem, hintLevel, done } = current;
    const correct = done && isCorrect(current, format);
    const hints = [problem.formulaHint, problem.substitutionHint, problem.solution];
    return (
      <div className="max-w-3xl mx-auto px-4 py-10">
        {header}
        <div key={index} className="bg-panel rounded-2xl p-5 border border-line">
          <QuestionHeading problem={problem} number={index + 1} />

          {format === "choice" ? (
            <ChoiceList item={current} revealed={done} onSelect={(choice) => confirmSingle({ choice })} />
          ) : (
            <div className="space-y-3">
              <NumericField
                id="calc-input-single"
                item={current}
                disabled={done}
                inputRef={inputRef}
                onChange={(input) => patchItem(index, { input })}
                onEnter={() => confirmSingle()}
              />
              {!done && (
                <button
                  type="button"
                  onClick={() => confirmSingle()}
                  disabled={!isAnswered(current, format)}
                  className={`w-full py-3 text-sm ${PRIMARY_BUTTON}`}
                >
                  解答する
                </button>
              )}
            </div>
          )}

          {!done && (
            <div className="mt-4 space-y-2">
              {hints.slice(0, hintLevel).map((hint, i) => (
                <div key={HINT_LABELS[i]} className="p-3 rounded-lg border border-info/40 bg-info/10">
                  <p className="text-xs font-semibold text-info mb-1">{HINT_LABELS[i]}</p>
                  <p className="text-sm text-ink leading-relaxed whitespace-pre-line tabular-nums">{hint}</p>
                </div>
              ))}
              {hintLevel < HINT_LABELS.length && (
                <button
                  type="button"
                  onClick={() => patchItem(index, { hintLevel: hintLevel + 1 })}
                  className={`px-4 py-2 text-sm ${SECONDARY_BUTTON}`}
                >
                  {HINT_LABELS[hintLevel]}を見る（{hintLevel + 1}/{HINT_LABELS.length}）
                </button>
              )}
            </div>
          )}

          <p role="status" className="sr-only">
            {done ? (correct ? "正解です" : `不正解です。正解は ${problem.answerText}`) : ""}
          </p>

          {saveFailed && (
            <div className="mt-3">
              <SaveWarning />
            </div>
          )}

          {done && (
            <>
              <Explanation item={current} format={format} />
              <div className="mt-4 flex flex-col sm:flex-row gap-3">
                {!correct && (
                  <button type="button" onClick={retrySameFormula} className={`flex-1 py-3 text-sm ${SECONDARY_BUTTON}`}>
                    同じ公式でもう1問
                  </button>
                )}
                <button ref={nextRef} type="button" onClick={goNext} className={`flex-1 py-3 text-sm ${PRIMARY_BUTTON}`}>
                  {index + 1 < total ? "次の問題 →" : "結果を見る"}
                </button>
              </div>
            </>
          )}
        </div>

        {(done || format === "choice") && (
          <p className="hidden sm:flex justify-center mt-3 text-xs text-muted">
            {done ? "Enter・→: 次の問題へ" : "1〜4: 選択肢 A〜D を選ぶ"}
          </p>
        )}
      </div>
    );
  }

  // まとめて演習、または 1問集中の結果画面
  return (
    <div className="max-w-3xl mx-auto px-4 py-10">
      {header}

      {style === "single" && <div className="mb-6">{scoreCard}</div>}

      <div className="space-y-6">
        {items.map((item, qIdx) => (
          <div key={qIdx} className="bg-panel rounded-2xl p-5 border border-line">
            <QuestionHeading problem={item.problem} number={qIdx + 1} />
            {format === "choice" ? (
              <ChoiceList
                item={item}
                revealed={finished}
                onSelect={(choice) => patchItem(qIdx, { choice })}
              />
            ) : (
              <NumericField
                id={`calc-input-${qIdx}`}
                item={item}
                disabled={finished}
                onChange={(input) => patchItem(qIdx, { input })}
                onEnter={() => enterInBatch(qIdx)}
              />
            )}
            {finished && <Explanation item={item} format={format} />}
          </div>
        ))}
      </div>

      {style === "batch" && (
        <div className="mt-6">
          {finished ? (
            scoreCard
          ) : (
            <button
              type="button"
              onClick={handleScore}
              disabled={unanswered > 0}
              className={`w-full py-3.5 text-base ${PRIMARY_BUTTON}`}
            >
              {unanswered === 0 ? "採点する" : `あと${unanswered}問 回答してください`}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
