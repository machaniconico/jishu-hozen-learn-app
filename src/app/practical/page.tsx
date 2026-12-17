"use client";

import { Suspense, useEffect, useEffectEvent, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { CATEGORIES, type Grade, type CategoryId } from "@/lib/lessons-data";
import {
  PRACTICAL_CASES,
  getPracticalCases,
  ABILITIES,
  type PracticalCase,
} from "@/lib/practical-data";
import {
  getAllPracticalAttempts,
  getPracticalAttempts,
  recordStudyToday,
  savePracticalAttempt,
  type PracticalAttempt,
  type SaveFailureReason,
} from "@/lib/progress";
import { chipClass } from "@/lib/ui";
import { ConfirmDialog } from "@/components/confirm-dialog";

const CAT_NAME: Record<string, string> = Object.fromEntries(CATEGORIES.map((c) => [c.id, `${c.icon} ${c.name}`]));
const ABILITY_NAME: Record<string, string> = Object.fromEntries(ABILITIES.map((a) => [a.id, a.label]));

const SAVE_ERRORS: Record<SaveFailureReason, string> = {
  unavailable: "ブラウザの保存領域を利用できません。サイトの保存設定を確認してください。",
  corrupt: "保存データが破損しています。上書きを防ぐため進捗の保存を停止しています。",
  "unsupported-version": "このバージョンでは扱えない形式の保存データがあるため、保存できません。",
  quota: "保存容量が不足しています。空き容量を確保してから再度お試しください。",
  "write-failed": "保存領域を更新できませんでした。ブラウザの設定を確認してください。",
  "invalid-argument": "保存内容が正しくありません。この問題を開き直してください。",
};

const PRIMARY_BUTTON =
  "min-h-11 rounded-xl bg-primary hover:bg-primary-hover text-on-primary font-bold text-sm transition-colors disabled:bg-raised disabled:text-muted disabled:cursor-not-allowed";
const SECONDARY_BUTTON =
  "min-h-11 rounded-xl border border-line bg-raised text-ink font-semibold text-sm transition-colors hover:border-muted";
const CARD = "rounded-2xl border border-line bg-panel p-5";
const CARD_TITLE = "text-xs font-semibold text-muted mb-2";

const formatDate = (iso: string) => {
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleDateString("ja-JP", { timeZone: "Asia/Tokyo" });
};

/** 能力ごとの演習済み件数と、各事例の直近の自己採点から出した平均達成率。 */
function AbilitySummary({ attempts }: { attempts: Record<string, PracticalAttempt[]> }) {
  const rows = ABILITIES.map((ability) => {
    const cases = PRACTICAL_CASES.filter((c) => c.ability === ability.id);
    const rates = cases.flatMap((c) => {
      const latest = attempts[c.id]?.at(-1);
      return latest && latest.total > 0 ? [latest.score / latest.total] : [];
    });
    const average = rates.length
      ? Math.round((rates.reduce((a, b) => a + b, 0) / rates.length) * 100)
      : null;
    return { ...ability, practiced: rates.length, total: cases.length, average };
  });

  return (
    <section aria-labelledby="ability-summary" className={`${CARD} mb-8`}>
      <h2 id="ability-summary" className="text-sm font-bold text-ink">4能力の達成状況</h2>
      <p className="text-xs text-muted mt-1 mb-4">保存した自己採点の集計です（事例ごとに直近の回）。</p>
      <ul className="space-y-3">
        {rows.map((r) => (
          <li key={r.id}>
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-xs tabular-nums">
              <span className="text-sm text-ink font-medium">{r.label}</span>
              <span className="text-muted">
                演習済み {r.practiced}/{r.total}件 · 平均達成率 {r.average === null ? "—" : `${r.average}%`}
              </span>
            </div>
            <div className="mt-1.5 h-2 rounded-full bg-raised overflow-hidden" aria-hidden="true">
              <div className="h-full bg-primary" style={{ width: `${r.average ?? 0}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function PracticalContent() {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const caseParam = searchParams.get("case");
  const [grade, setGrade] = useState<Grade | "all">("all");
  const [category, setCategory] = useState<CategoryId | "all">("all");
  const [active, setActive] = useState<PracticalCase | null>(null);
  const [answer, setAnswer] = useState("");
  const [revealed, setRevealed] = useState(false);
  const [checked, setChecked] = useState<boolean[]>([]);
  const [attempts, setAttempts] = useState<Record<string, PracticalAttempt[]>>({});
  /** この事例を開いた時点の直近の回（今回の保存では変わらない） */
  const [previous, setPrevious] = useState<PracticalAttempt | null>(null);
  const [showPrevious, setShowPrevious] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState("");
  /** 模範解答を開いたときの学習日の記録に失敗した理由 */
  const [studyDayError, setStudyDayError] = useState("");
  /** 未保存の解答・自己採点があるときに URL から別事例を開こうとした場合の、確認待ちの事例 */
  const [pendingCase, setPendingCase] = useState<PracticalCase | null>(null);

  // localStorage は描画後に読む（静的書き出しの HTML と初回描画を一致させる）
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 静的書き出しの HTML と一致させるため localStorage はマウント後に読む
    setAttempts(getAllPracticalAttempts());
  }, []);

  const list = useMemo(() => {
    const f: { grade?: Grade; category?: CategoryId } = {};
    if (grade !== "all") f.grade = grade;
    if (category !== "all") f.category = category;
    return getPracticalCases(f);
  }, [grade, category]);

  const open = (c: PracticalCase) => {
    setActive(c);
    setAnswer("");
    setRevealed(false);
    setChecked(Array(c.rubric.length).fill(false));
    setPrevious(getPracticalAttempts(c.id).at(-1) ?? null);
    setShowPrevious(false);
    setSaved(false);
    setSaveError("");
    setStudyDayError("");
    window.scrollTo(0, 0);
  };

  // `?case=<id>` で開いたら、その事例を級フィルタごと合わせて開く（検索モーダルからの直リンク）
  const openFromUrl = useEffectEvent((id: string) => {
    const target = PRACTICAL_CASES.find((c) => c.id === id);
    if (target && active?.id === target.id) {
      // すでに開いている事例なら、入力中の解答・採点状態をそのまま維持する
    } else if (target && active && !saved && (answer.trim().length > 0 || checked.some(Boolean))) {
      // 未保存の解答・自己採点がある状態で別事例へ切り替えるときは、確認してから開く
      setPendingCase(target);
    } else if (target) {
      setGrade(target.grade);
      setCategory("all");
      open(target);
    }
    // 一覧へ戻ったあとに同じリンクをもう一度開けるよう、パラメータを外す。
    // 直接読み込み直後の router.replace は反映されないため history API を使う（useSearchParams と同期する）
    const rest = new URLSearchParams(searchParams.toString());
    rest.delete("case");
    const qs = rest.toString();
    window.history.replaceState(null, "", qs ? `${pathname}?${qs}` : pathname);
  });

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- URL（外部状態）の変化に合わせて事例を開く。静的書き出しの HTML と一致させるためマウント後に行う
    if (caseParam) openFromUrl(caseParam);
  }, [caseParam]);

  const openRandom = () => {
    if (list.length === 0) return;
    open(list[Math.floor(Math.random() * list.length)]);
  };

  const reveal = () => {
    setRevealed(true);
    const result = recordStudyToday();
    if (!result.ok) setStudyDayError(SAVE_ERRORS[result.reason]);
    window.scrollTo(0, 0);
  };

  const save = () => {
    if (!active || saved) return;
    const checkedIndices = checked.flatMap((v, i) => (v ? [i] : []));
    const result = savePracticalAttempt(active.id, {
      answerText: answer,
      checkedIndices,
      score: checkedIndices.length,
      total: active.rubric.length,
    });
    if (!result.ok) {
      setSaveError(SAVE_ERRORS[result.reason]);
      return;
    }
    setSaveError("");
    setStudyDayError(""); // 自己採点の保存は学習日も記録する
    setSaved(true);
    setAttempts(getAllPracticalAttempts());
  };

  const confirmDialog = pendingCase && (
    <ConfirmDialog
      title="入力中の解答・自己採点を破棄しますか？"
      message={`未保存の解答・自己採点があります。「${pendingCase.title}」を開くと、今の解答と自己採点は消えます。`}
      onClose={() => setPendingCase(null)}
      actions={[
        {
          label: "破棄して開く",
          variant: "danger",
          onClick: () => {
            setGrade(pendingCase.grade);
            setCategory("all");
            open(pendingCase);
            setPendingCase(null);
          },
        },
        { label: "今の解答に戻る", variant: "neutral", onClick: () => setPendingCase(null) },
      ]}
    />
  );

  if (active) {
    const score = checked.filter(Boolean).length;
    const pct = active.rubric.length ? Math.round((score / active.rubric.length) * 100) : 0;
    // 採点項目が改訂されて数が変わった回は、番号の対応が取れないので未達表示をしない
    const comparable = previous !== null && previous.total === active.rubric.length;
    return (
      <div className="max-w-3xl mx-auto px-4 py-8">
        {confirmDialog}
        <div className="flex items-center justify-between gap-3 mb-5 flex-wrap">
          <button type="button" onClick={() => setActive(null)} className="min-h-11 text-xs text-muted hover:text-ink underline">← 一覧に戻る</button>
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
            <span>{CAT_NAME[active.category]}</span>
            <span>·</span>
            <span className="tabular-nums">{active.grade}級</span>
            <span>·</span>
            <span>{ABILITY_NAME[active.ability]}</span>
          </div>
        </div>

        {studyDayError && (
          <div role="alert" className="mb-4 rounded-xl border border-danger bg-danger/10 p-3 text-sm text-ink">
            <p className="font-semibold text-danger">学習日を保存できませんでした。{studyDayError}</p>
            <Link href="/dashboard" className="inline-flex min-h-11 items-center underline">
              ダッシュボードで保存状態を確認する →
            </Link>
          </div>
        )}

        <h1 className="text-xl font-bold text-ink mb-4">{active.title}</h1>

        <div className={`${CARD} mb-4`}>
          <p className={CARD_TITLE}>状況</p>
          <p className="text-sm text-ink leading-relaxed whitespace-pre-wrap">{active.scenario}</p>
        </div>
        <div className="rounded-2xl border border-primary bg-primary/10 p-5 mb-5">
          <p className="text-xs font-semibold text-ink mb-2">設問</p>
          <p className="text-sm text-ink leading-relaxed whitespace-pre-wrap">{active.prompt}</p>
        </div>

        {!revealed ? (
          <>
            {previous && (
              <p className="text-xs text-muted mb-2">
                前回（{formatDate(previous.date)}）の記録があります。模範解答を開くと比較できます。
              </p>
            )}
            <textarea
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              rows={10}
              maxLength={5000}
              aria-label="あなたの解答"
              placeholder="ここに記述で解答してみましょう。要点を箇条書きで整理してから書くのがコツです。"
              className="w-full bg-panel border border-line rounded-xl p-4 text-base sm:text-sm text-ink placeholder:text-muted leading-relaxed resize-y focus:border-primary"
            />
            <div className="flex items-center justify-between mt-2 mb-5">
              <span className="text-xs text-muted tabular-nums">{answer.trim().length} 文字</span>
            </div>
            <button type="button" onClick={reveal} className={`w-full py-3 ${PRIMARY_BUTTON}`}>
              模範解答と採点ポイントを見る
            </button>
            <p className="text-xs text-muted mt-3 text-center">※ 本番は記述式。要点（採点ポイント）をどれだけ押さえられたかが評価基準です。</p>
          </>
        ) : (
          <div className="space-y-5">
            {answer.trim() && (
              <div className={CARD}>
                <p className={CARD_TITLE}>あなたの解答</p>
                <p className="text-sm text-ink leading-relaxed whitespace-pre-wrap">{answer}</p>
              </div>
            )}

            {previous && (
              <div className={CARD}>
                <button
                  type="button"
                  onClick={() => setShowPrevious((v) => !v)}
                  aria-expanded={showPrevious}
                  aria-controls="previous-attempt"
                  className="w-full min-h-11 flex items-center justify-between gap-3 text-left text-sm font-semibold text-ink"
                >
                  <span>前回の答案と比較</span>
                  <span className="text-xs text-muted shrink-0">{showPrevious ? "閉じる" : "開く"}</span>
                </button>
                <div id="previous-attempt" hidden={!showPrevious} className="mt-3 border-t border-line pt-3">
                  <p className="text-xs text-muted mb-2 tabular-nums">
                    {formatDate(previous.date)} · 自己採点 {previous.score} / {previous.total}
                  </p>
                  <p className="text-sm text-ink leading-relaxed whitespace-pre-wrap">
                    {previous.answerText.trim() ? previous.answerText : "（前回は解答の入力がありません）"}
                  </p>
                </div>
              </div>
            )}

            <div className={CARD}>
              <p className={CARD_TITLE}>模範解答</p>
              <p className="text-sm text-ink leading-relaxed whitespace-pre-wrap">{active.modelAnswer}</p>
            </div>

            <div className={CARD}>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                <p className="text-sm font-bold text-ink">採点ポイント（自己採点）</p>
                <span className="text-sm font-bold text-ink tabular-nums">{score} / {active.rubric.length}（{pct}%）</span>
              </div>
              <p className="text-xs text-muted mb-3">模範解答と見比べて、自分の解答に書けていた項目にチェックを入れてください。</p>
              <div className="space-y-2.5">
                {active.rubric.map((r, i) => (
                  <label key={i} className="flex items-start gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={checked[i] ?? false}
                      disabled={saved}
                      onChange={() => {
                        setChecked((prev) => prev.map((v, j) => (j === i ? !v : v)));
                        setSaveError("");
                      }}
                      className="mt-1 accent-primary w-4 h-4 shrink-0"
                    />
                    <span>
                      <span className="text-sm font-medium text-ink">{r.point}</span>
                      {comparable && !previous.checkedIndices.includes(i) && (
                        <span className="ml-2 inline-block rounded-full border border-caution px-2 text-xs font-semibold text-caution">
                          前回未達
                        </span>
                      )}
                      <span className="block text-xs text-muted leading-relaxed mt-0.5">{r.detail}</span>
                    </span>
                  </label>
                ))}
              </div>
              <p className="text-xs text-muted mt-4">
                {pct >= 80
                  ? "多くの要点にチェックが付きました。本番でも漏らさず書けるよう構成を覚えましょう。"
                  : pct >= 50
                    ? "あと一歩。漏れた要点を模範解答で確認しましょう。"
                    : "要点の取りこぼしが多めです。模範解答の構成をまねて書き直してみましょう。"}
              </p>
              <button type="button" onClick={save} disabled={saved} className={`mt-4 w-full py-3 ${PRIMARY_BUTTON}`}>
                {saved ? "保存しました" : "採点結果を保存"}
              </button>
              <p role="status" className={saved ? "mt-2 text-xs text-success" : "sr-only"}>
                {saved ? "自己採点を保存しました（事例ごとに直近3回分）。" : ""}
              </p>
              {saveError && (
                <p role="alert" className="mt-2 text-xs text-danger">保存できませんでした。{saveError}</p>
              )}
            </div>

            <div className="flex flex-wrap gap-3">
              <button type="button" onClick={() => open(active)} className={`flex-1 min-w-[120px] py-3 ${SECONDARY_BUTTON}`}>この問題をもう一度</button>
              <button type="button" onClick={openRandom} className={`flex-1 min-w-[120px] py-3 ${SECONDARY_BUTTON}`}>別の問題（ランダム）</button>
              <button type="button" onClick={() => setActive(null)} className={`py-3 px-4 ${SECONDARY_BUTTON}`}>一覧へ</button>
            </div>
          </div>
        )}
      </div>
    );
  }

  const byCat: Record<string, PracticalCase[]> = {};
  for (const c of list) (byCat[c.category] ??= []).push(c);

  return (
    <div className="max-w-3xl mx-auto px-4 py-10">
      {confirmDialog}
      <h1 className="text-3xl font-extrabold text-ink mb-2">実技（記述）対策</h1>
      <p className="text-muted text-sm mb-1">
        現場の状況に対して「どう考え、どう対処するか」を記述で答える練習。模範解答と採点ポイントで自己採点できます。
      </p>
      <p className="text-muted text-xs mb-8 tabular-nums">収録ケース: {PRACTICAL_CASES.length}件 — 自主保全士の4能力（異常発見・処置回復・条件設定・維持管理）を網羅</p>

      {PRACTICAL_CASES.length === 0 ? (
        <div className={`${CARD} text-center text-muted`}>実技ケースを準備中です。</div>
      ) : (
        <>
          <AbilitySummary attempts={attempts} />

          <div className={`${CARD} space-y-4 mb-8`}>
            <div>
              <h3 className="text-xs font-semibold text-muted mb-2">級</h3>
              <div className="grid grid-cols-3 gap-2">
                {(["all", "2", "1"] as const).map((g) => (
                  <button key={g} type="button" aria-pressed={grade === g} onClick={() => setGrade(g)} className={chipClass(grade === g)}>
                    {g === "all" ? "両方" : `${g}級`}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <h3 className="text-xs font-semibold text-muted mb-2">科目</h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                <button type="button" aria-pressed={category === "all"} onClick={() => setCategory("all")} className={chipClass(category === "all")}>全科目</button>
                {CATEGORIES.map((c) => (
                  <button key={c.id} type="button" aria-pressed={category === c.id} onClick={() => setCategory(c.id)} className={chipClass(category === c.id)}>
                    {c.icon} {c.name}
                  </button>
                ))}
              </div>
            </div>
            <button type="button" onClick={openRandom} disabled={list.length === 0} className={`w-full py-3 ${PRIMARY_BUTTON}`}>
              {list.length === 0 ? "該当ケースなし" : "ランダムで1問やる →"}
            </button>
          </div>

          {CATEGORIES.filter((c) => byCat[c.id]?.length).map((c) => (
            <section key={c.id} className="mb-8">
              <h2 className="text-sm font-bold text-ink mb-3">{c.icon} {c.name} <span className="text-muted font-normal tabular-nums">（{byCat[c.id].length}）</span></h2>
              <div className="space-y-2">
                {byCat[c.id].map((cs) => {
                  const latest = attempts[cs.id]?.at(-1);
                  return (
                    <button key={cs.id} type="button" onClick={() => open(cs)} className="w-full text-left p-4 rounded-xl bg-panel border border-line hover:border-primary transition-colors">
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-sm text-ink font-medium">{cs.title}</span>
                        <span className="text-xs text-muted shrink-0 tabular-nums">{cs.grade}級 · {ABILITY_NAME[cs.ability]}</span>
                      </div>
                      <p className="text-xs text-muted mt-1 line-clamp-2">{cs.scenario}</p>
                      {latest && (
                        <p className="text-xs text-info mt-1 tabular-nums">前回の自己採点 {latest.score}/{latest.total}</p>
                      )}
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
        </>
      )}

      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2 text-sm">
        <Link href="/exam" className="text-primary underline">→ 学科の本番モード</Link>
        <Link href="/cheatsheet" className="text-primary underline">→ 直前チートシート</Link>
      </div>
    </div>
  );
}

export default function PracticalPage() {
  return (
    <Suspense fallback={<div className="max-w-3xl mx-auto px-4 py-10 text-muted">読み込み中…</div>}>
      <PracticalContent />
    </Suspense>
  );
}
