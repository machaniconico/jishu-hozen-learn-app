"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  CATEGORIES,
  getLessons,
  getCategoryStorageId,
  type Grade,
  type CategoryId,
} from "@/lib/lessons-data";
import {
  getCategoryCompletionCount,
  getPastExamScore,
  resetAllProgress,
  getProgressStatus,
  getRawProgress,
  exportProgressJson,
  importProgressJson,
  type ProgressStatus,
  type ImportFailureReason,
  type SaveFailureReason,
  getExamResults,
  getBestExamPercent,
  getExamDate,
  setExamDate,
  getDaysUntilExam,
  getStreak,
  getTotalStudyDays,
  getCategoryAccuracy,
  getCalcStats,
  getTargetGrade,
  type AnswerStat,
} from "@/lib/progress";
import { OFFICIAL_EXAMS } from "@/lib/past-exam-data";
import { QUESTION_CATEGORY_MAP, QUESTION_GRADE_MAP, getBankStats } from "@/lib/question-bank";
import { CALC_TOPICS } from "@/lib/calc-generator";
import { CategoryIcon } from "@/components/icons";
import { ConfirmDialog, type DialogAction } from "@/components/confirm-dialog";
import { notifyProgressChange, useOnTargetGradeChange } from "@/lib/client-state";
import { chipClass } from "@/lib/ui";
import { PASS_LINE, type ExamResult } from "@/lib/exam-types";

const messages: Record<ImportFailureReason | SaveFailureReason, string> = {
  unavailable: "ブラウザの保存領域を利用できません。サイトの保存設定を確認してください。",
  corrupt: "保存データが破損しています。上書きを防ぐため進捗の保存を停止しています。",
  "unsupported-version": "このバージョンでは扱えない形式のデータです。",
  "invalid-argument": "実在する受験日を入力してください。",
  "too-large": "ファイルが上限の200万文字を超えています。",
  "invalid-json": "JSONを読み取れません。ファイルの内容を確認してください。",
  "invalid-shape": "学習進捗のデータ形式が正しくありません。",
  quota: "保存容量が不足しています。空き容量を確保してから再度お試しください。",
  "write-failed": "保存領域を更新できませんでした。ブラウザの設定を確認してください。",
};

function downloadJson(json: string, filename: string) {
  const url = URL.createObjectURL(new Blob([json], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** 実行前に確認が必要な操作 */
/** 復元はファイルを読み終えてから確認するので、読み込んだ JSON 文字列を持つ */
type PendingAction = { kind: "restore"; fileName: string; json: string } | { kind: "reset" };

type Notice = { tone: "success" | "error"; text: string };

interface CategoryStats {
  grade: Grade;
  category: CategoryId;
  completed: number;
  total: number;
  percent: number;
}

const CAT = (id: CategoryId) => CATEGORIES.find((c) => c.id === id);

export default function DashboardPage() {
  const [stats, setStats] = useState<CategoryStats[]>([]);
  const [examScores, setExamScores] = useState<Record<string, { score: number; total: number; date: string } | null>>({});
  const [results, setResults] = useState<ExamResult[]>([]);
  const [bestPct, setBestPct] = useState<{ "2": number | null; "1": number | null }>({ "2": null, "1": null });
  const [accuracy, setAccuracy] = useState<Array<{ category: CategoryId; correct: number; total: number; percent: number }>>([]);
  const [examDate, setExamDateState] = useState<string>("");
  const [daysLeft, setDaysLeft] = useState<number | null>(null);
  const [streak, setStreak] = useState(0);
  const [totalDays, setTotalDays] = useState(0);
  const [status, setStatus] = useState<ProgressStatus | null>(null);
  const protectedData = status === "corrupt" || status === "unsupported-version";
  const [refreshKey, setRefreshKey] = useState(0);
  const [scope, setScope] = useState<Grade | "all">("all");
  const [calcStats, setCalcStats] = useState<Record<string, AnswerStat>>({});
  const [pending, setPending] = useState<PendingAction | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [readingFile, setReadingFile] = useState(false);
  // ファイル読み込みの世代番号。読み込み中にリセット等が押されたら進め、古い読み込み結果を捨てる
  const fileReadGeneration = useRef(0);

  // 初期表示は受験級。以後はタブで自由に切り替える
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 静的書き出しの HTML と一致させるため localStorage はマウント後に読む
    setScope(getTargetGrade() ?? "all");
  }, []);
  useOnTargetGradeChange((g) => setScope(g ?? "all"));

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 静的書き出しの HTML と一致させるため localStorage はマウント後に読む
    setStatus(getProgressStatus());
    const newStats: CategoryStats[] = [];
    for (const grade of ["2", "1"] as Grade[]) {
      for (const c of CATEGORIES) {
        const lessons = getLessons(grade, c.id);
        if (lessons.length === 0) continue;
        const storageId = getCategoryStorageId(grade, c.id);
        const count = getCategoryCompletionCount(storageId, lessons.length);
        newStats.push({ grade, category: c.id, completed: count.completed, total: count.total, percent: count.percent });
      }
    }
    setStats(newStats);

    const es: Record<string, { score: number; total: number; date: string } | null> = {};
    for (const exam of OFFICIAL_EXAMS) es[exam.id] = getPastExamScore(exam.id);
    setExamScores(es);

    setResults(getExamResults());
    setBestPct({ "2": getBestExamPercent("2"), "1": getBestExamPercent("1") });
    setAccuracy(getCategoryAccuracy(
      scope === "all"
        ? QUESTION_CATEGORY_MAP
        : Object.fromEntries(
            Object.entries(QUESTION_CATEGORY_MAP).filter(([id]) => QUESTION_GRADE_MAP[id] === scope)
          )
    ));
    setCalcStats(getCalcStats());
    setExamDateState(getExamDate() ?? "");
    setDaysLeft(getDaysUntilExam());
    setStreak(getStreak());
    setTotalDays(getTotalStudyDays());
  }, [refreshKey, scope]);

  const refresh = () => {
    setRefreshKey((k) => k + 1);
    notifyProgressChange();
  };

  const showError = (text: string) => setNotice({ tone: "error", text });
  const showSuccess = (text: string) => setNotice({ tone: "success", text });

  const onSetDate = (v: string) => {
    setNotice(null);
    const result = setExamDate(v || null);
    if (!result.ok) {
      refresh();
      return showError(messages[result.reason]);
    }
    setExamDateState(v);
    setDaysLeft(getDaysUntilExam());
  };

  const total2 = stats.filter((s) => s.grade === "2");
  const total1 = stats.filter((s) => s.grade === "1");
  const totalCompleted2 = total2.reduce((s, x) => s + x.completed, 0);
  const totalLessons2 = total2.reduce((s, x) => s + x.total, 0);
  const totalCompleted1 = total1.reduce((s, x) => s + x.completed, 0);
  const totalLessons1 = total1.reduce((s, x) => s + x.total, 0);
  const allCompleted =
    scope === "2" ? totalCompleted2 : scope === "1" ? totalCompleted1 : totalCompleted2 + totalCompleted1;
  const allLessonsCount =
    scope === "2" ? totalLessons2 : scope === "1" ? totalLessons1 : totalLessons2 + totalLessons1;
  const scopeLabel = scope === "all" ? "全級" : `${scope}級`;
  const overallPercent = allLessonsCount > 0 ? Math.round((allCompleted / allLessonsCount) * 100) : 0;

  // 確認ダイアログを開く前にファイルを読み切る。確定後の処理に await を挟まないため
  const onPickFile = async (file: File) => {
    const generation = ++fileReadGeneration.current;
    setNotice(null);
    setPending(null);
    setReadingFile(true);
    let json: string;
    try {
      json = await file.text();
    } catch {
      if (generation !== fileReadGeneration.current) return;
      setReadingFile(false);
      return showError("ファイルを読み込めませんでした。");
    }
    // 読み込み中にリセットや別ファイル選択が起きていたら、この結果は使わない
    if (generation !== fileReadGeneration.current) return;
    setReadingFile(false);
    setPending({ kind: "restore", fileName: file.name, json });
  };

  const requestReset = () => {
    // 読み込み中の復元は破棄する
    fileReadGeneration.current++;
    setReadingFile(false);
    setPending({ kind: "reset" });
  };

  // 確定後は同期処理だけで完結させ、別の操作が割り込む隙を作らない
  const runPending = (action: PendingAction) => {
    setPending(null);
    setNotice(null);
    if (action.kind === "restore") {
      const result = importProgressJson(action.json);
      refresh();
      if (!result.ok) return showError(messages[result.reason]);
      showSuccess("学習進捗を復元しました。");
    } else {
      const result = resetAllProgress();
      refresh();
      if (!result.ok) return showError(messages[result.reason]);
      showSuccess("学習進捗を削除しました。");
    }
  };

  // 先頭のボタンが初期フォーカスになるので、安全な「キャンセル」を先に置く
  const dialogActions = (action: PendingAction, label: string): DialogAction[] => [
    { label: "キャンセル", onClick: () => setPending(null) },
    { label, variant: "danger", onClick: () => runPending(action) },
  ];

  const exportData = () => {
    setNotice(null);
    if (protectedData) {
      const raw = getRawProgress();
      if (raw === null) return showError("保存データを取得できませんでした。");
      return downloadJson(raw, "jishu-hozen-progress-raw.json");
    }
    const result = exportProgressJson();
    if (!result.ok) {
      refresh();
      return showError(messages[result.reason]);
    }
    downloadJson(result.json, result.filename);
  };

  const bankStats = getBankStats();
  const scopedResults = scope === "all" ? results : results.filter((r) => r.grade === scope);
  const recentResults = scopedResults.slice(-12);
  const weakest = accuracy[0];

  return (
    <div className="max-w-5xl mx-auto px-4 py-10">
      <div className="flex items-start justify-between mb-8 flex-wrap gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-ink mb-2">学習ダッシュボード</h1>
          <p className="text-muted text-sm">学習進捗の保存先はこのブラウザです。</p>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <button onClick={exportData} className="rounded-lg bg-panel border border-line min-h-11 inline-flex items-center px-3 text-info">
            {protectedData ? "生データを書き出す" : "進捗を書き出す"}
          </button>
          <label className="cursor-pointer rounded-lg bg-panel border border-line min-h-11 inline-flex items-center px-3 text-info focus-within:ring-2 has-disabled:cursor-not-allowed has-disabled:opacity-50">
            JSONから復元
            <input
              type="file"
              accept=".json"
              className="sr-only"
              disabled={readingFile}
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (file) void onPickFile(file);
              }}
            />
          </label>
          <button type="button" onClick={requestReset} className="min-h-11 text-sm text-danger underline">進捗をリセット</button>
        </div>
      </div>

      {/* 読み上げのため、成功通知の live region は常に置いておく */}
      <div role="status">
        {notice?.tone === "success" && <NoticeBanner notice={notice} onClose={() => setNotice(null)} />}
      </div>
      {notice?.tone === "error" && (
        <div role="alert">
          <NoticeBanner notice={notice} onClose={() => setNotice(null)} />
        </div>
      )}

      {pending?.kind === "restore" && (
        <ConfirmDialog
          title="学習進捗を復元しますか？"
          message={
            <>
              現在の学習進捗をすべて「<span className="break-all text-ink">{pending.fileName}</span>」の内容に置き換えます。
            </>
          }
          onClose={() => setPending(null)}
          actions={dialogActions(pending, "置き換えて復元する")}
        />
      )}
      {pending?.kind === "reset" && (
        <ConfirmDialog
          title="学習進捗をすべて削除しますか？"
          message="すべての学習進捗とブラウザ内のバックアップを削除します。この操作は取り消せません。"
          onClose={() => setPending(null)}
          actions={dialogActions(pending, "すべて削除する")}
        />
      )}

      <div className="flex flex-wrap gap-2 mb-6" role="group" aria-label="表示する級">
        {([["all", "全級"], ["2", "2級"], ["1", "1級"]] as const).map(([id, label]) => (
          <button key={id} type="button" onClick={() => setScope(id)} aria-pressed={scope === id} className={chipClass(scope === id)}>
            {label}
          </button>
        ))}
      </div>

      {(protectedData || status === "unavailable") && (
        <div role="alert" className="mb-6 rounded-xl border border-caution bg-panel p-4 text-sm text-caution">
          {messages[status]}
          {protectedData && " 現在の進捗は表示・更新できません。生データを書き出してから、復元またはリセットしてください。"}
        </div>
      )}

      {/* study plan + streak */}
      <section className="mb-8 grid sm:grid-cols-3 gap-4">
        <div className="sm:col-span-2 p-5 rounded-2xl bg-panel border border-line">
          <h2 className="text-sm font-semibold text-muted mb-3">受験日とカウントダウン</h2>
          <div className="flex items-center gap-4 flex-wrap">
            <input
              type="date"
              disabled={protectedData || status === "unavailable"}
              value={examDate}
              onChange={(e) => onSetDate(e.target.value)}
              className="bg-panel border border-line rounded-lg px-3 py-2 text-sm text-ink"
            />
            {daysLeft != null ? (
              daysLeft >= 0 ? (
                <p className="text-ink text-sm">
                  本番まで <span className="text-3xl font-extrabold text-ink tabular-nums">{daysLeft}</span> 日
                  {daysLeft <= 90 && allLessonsCount > 0 && (
                    <span className="block text-xs text-muted mt-1">
                      {scopeLabel}の残レッスン {allLessonsCount - allCompleted} 本 → 1日 約{Math.max(1, Math.ceil((allLessonsCount - allCompleted) / Math.max(1, daysLeft)))} 本ペース ／ 毎日 模試20〜30問を推奨
                    </span>
                  )}
                </p>
              ) : (
                <p className="text-muted text-sm">受験日が過ぎています。新しい日付を設定しましょう。</p>
              )
            ) : (
              <p className="text-muted text-sm">受験予定日を入れると学習計画の目安が出ます。</p>
            )}
          </div>
        </div>
        <div className="p-5 rounded-2xl bg-panel border border-line text-center">
          <p className="text-3xl font-extrabold text-ink tabular-nums">{streak}日</p>
          <p className="text-xs text-muted mt-1">連続学習日数</p>
          <p className="text-xs text-muted mt-2">通算 {totalDays} 日</p>
        </div>
      </section>

      {/* overall lessons */}
      <section className="mb-8 p-6 rounded-2xl bg-panel border border-line">
        <h2 className="text-sm font-semibold text-muted mb-3">テキスト学習の進捗（{scopeLabel}）</h2>
        <div className="flex items-baseline gap-2 mb-3">
          <span className="text-5xl font-extrabold text-ink">{overallPercent}</span>
          <span className="text-xl text-muted">%</span>
          <span className="text-sm text-muted ml-2">{allCompleted} / {allLessonsCount} レッスン完了</span>
        </div>
        <div className="h-3 rounded-full bg-raised overflow-hidden">
          <div className="h-full bg-success transition-all duration-500" style={{ width: `${overallPercent}%` }} />
        </div>
      </section>

      {/* mock exam history chart */}
      <section className="mb-8 p-6 rounded-2xl bg-panel border border-line">
        <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
          <h2 className="text-sm font-semibold text-muted">本番モード スコア推移</h2>
          <div className="flex gap-3 text-xs">
            <span className="text-muted">最高: 2級 <span className="text-ink font-semibold">{bestPct["2"] ?? "—"}{bestPct["2"] != null ? "%" : ""}</span></span>
            <span className="text-muted">1級 <span className="text-ink font-semibold">{bestPct["1"] ?? "—"}{bestPct["1"] != null ? "%" : ""}</span></span>
          </div>
        </div>
        {recentResults.length === 0 ? (
          <div className="text-center py-6">
            <p className="text-muted text-sm mb-3">まだ本番モードの受験記録がありません。</p>
            <Link href="/exam" className="inline-block px-4 py-2 rounded-lg bg-primary text-on-primary text-sm font-bold hover:bg-primary-hover">
              本番モードを受ける →
            </Link>
          </div>
        ) : (
          <>
            <div className="flex items-end gap-1.5 h-32 border-b border-line relative pt-4">
              <div className="absolute left-0 right-0 border-t border-dashed border-caution" style={{ bottom: `${PASS_LINE}%` }}>
                <span className="absolute -top-4 right-0 text-xs text-caution">合格ライン {PASS_LINE}%</span>
              </div>
              {recentResults.map((r, i) => (
                <div key={i} className="flex-1 flex flex-col items-center justify-end relative" title={`${new Date(r.date).toLocaleDateString("ja-JP", { timeZone: "Asia/Tokyo" })} ${r.grade}級 ${r.percent}%`}>
                  <span className="text-xs text-muted mb-0.5">{r.percent}</span>
                  <div
                    className={`w-full rounded-t transition-all ${r.passed ? "bg-success" : "bg-danger"}`}
                    style={{ height: `${Math.max(4, r.percent)}%` }}
                  />
                </div>
              ))}
            </div>
            <div className="flex justify-between mt-2 text-xs text-muted">
              <span>{new Date(recentResults[0].date).toLocaleDateString("ja-JP", { timeZone: "Asia/Tokyo", month: "numeric", day: "numeric" })}</span>
              <span>直近 {recentResults.length} 回（全{scopedResults.length}回）</span>
              <span>{new Date(recentResults[recentResults.length - 1].date).toLocaleDateString("ja-JP", { timeZone: "Asia/Tokyo", month: "numeric", day: "numeric" })}</span>
            </div>
          </>
        )}
      </section>

      {/* weak area analysis */}
      <section className="mb-8 p-6 rounded-2xl bg-panel border border-line">
        <h2 className="text-sm font-semibold text-muted mb-2">科目別 正答率（クイズ・模試・ドリルの累計）</h2>
        {accuracy.length === 0 ? (
          <p className="text-muted text-sm py-3">まだ問題を解いていません。クイズや本番モードで解くと、ここに弱点が見えます。</p>
        ) : (
          <>
            {weakest && (
              <p className="text-sm text-ink mb-4">
                最も弱い科目: <span className="font-semibold">{CAT(weakest.category)?.name}</span>（{weakest.percent}%）— まずはここを重点的に。
              </p>
            )}
            <div className="space-y-3">
              {CATEGORIES.map((c) => {
                const a = accuracy.find((x) => x.category === c.id);
                const pct = a?.percent ?? null;
                return (
                  <div key={c.id}>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <Link href="/quiz" className="inline-flex items-center gap-1.5 text-ink hover:text-ink"><CategoryIcon id={c.id} className="w-4 h-4" />{c.name}</Link>
                      <span className="text-muted">{a ? `${a.correct}/${a.total}（${pct}%）` : "未挑戦"}</span>
                    </div>
                    <div className="h-2 rounded-full bg-raised overflow-hidden">
                      <div
                        className={`h-full transition-all ${pct == null ? "bg-raised" : pct >= 70 ? "bg-success" : pct >= 50 ? "bg-caution" : "bg-danger"}`}
                        style={{ width: `${pct ?? 0}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="mt-4 flex flex-wrap gap-3 text-xs">
              <Link href="/review" className="text-info hover:underline">→ 間違えた問題を復習する</Link>
              <Link href="/quiz" className="text-info hover:underline">→ 苦手科目だけクイズする</Link>
            </div>
          </>
        )}
        <p className="text-xs text-muted mt-3">問題バンク収録数: 合計 {bankStats.total}問（2級 {bankStats.byGrade["2"]} / 1級 {bankStats.byGrade["1"]}）</p>
      </section>

      {/* calc drill accuracy */}
      <section className="mb-8 p-6 rounded-2xl bg-panel border border-line">
        <h2 className="text-sm font-semibold text-muted mb-3">計算ドリル 単元別正答率（全級共通）</h2>
        <ul className="grid sm:grid-cols-2 gap-x-6 gap-y-3">
          {CALC_TOPICS.map((t) => {
            const stat = calcStats[t.id];
            const count = stat ? stat.correct + stat.wrong : 0;
            const pct = count > 0 ? Math.round((stat.correct / count) * 100) : null;
            return (
              <li key={t.id}>
                <div className="flex items-center justify-between gap-2 text-sm mb-1">
                  <span className="text-ink">{t.label}</span>
                  <span className="text-muted tabular-nums">
                    {pct === null ? "未挑戦" : `${stat.correct}/${count}（${pct}%）`}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-raised overflow-hidden">
                  <div
                    className={`h-full ${pct === null ? "" : pct >= 70 ? "bg-success" : pct >= 50 ? "bg-caution" : "bg-danger"}`}
                    style={{ width: `${pct ?? 0}%` }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
        <Link href="/calc-drill" className="inline-flex min-h-11 items-center mt-2 text-sm text-info hover:underline">
          → 計算ドリルを解く
        </Link>
      </section>

      {/* per-grade lesson progress */}
      <section className="mb-8">
        <h2 className="text-lg font-bold text-ink mb-4">級別の学習進捗</h2>
        <div className="grid md:grid-cols-2 gap-4">
          {scope !== "1" && <GradeSummary grade="2" completed={totalCompleted2} total={totalLessons2} stats={total2} />}
          {scope !== "2" && <GradeSummary grade="1" completed={totalCompleted1} total={totalLessons1} stats={total1} />}
        </div>
      </section>

      {/* fixed mock sets */}
      <section className="mb-4">
        <h2 className="text-lg font-bold text-ink mb-4">固定セットの模擬試験</h2>
        <div className="grid md:grid-cols-2 gap-4">
          {OFFICIAL_EXAMS.filter((exam) => scope === "all" || exam.grade === scope).map((exam) => {
            const r = examScores[exam.id];
            return (
              <div key={exam.id} className="p-5 rounded-xl bg-panel border border-line">
                <h3 className="font-bold text-ink mb-2">{exam.title}</h3>
                {r ? (
                  <>
                    <p className="text-2xl font-extrabold text-ink tabular-nums">
                      {r.score} / {r.total}{" "}
                      <span className="text-sm text-muted font-normal">（{Math.round((r.score / r.total) * 100)}%）</span>
                    </p>
                    <p className="text-xs text-muted mt-1">最終: {new Date(r.date).toLocaleDateString("ja-JP", { timeZone: "Asia/Tokyo" })}</p>
                  </>
                ) : (
                  <p className="text-sm text-muted">未受験</p>
                )}
                <Link href="/past-exam" className="inline-flex items-center text-xs text-info hover:underline mt-3">
                  {r ? "再受験する" : "受験する"} →
                </Link>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function NoticeBanner({ notice, onClose }: { notice: Notice; onClose: () => void }) {
  const tone = notice.tone === "success" ? "border-success text-success" : "border-danger text-danger";
  return (
    <div className={`mb-6 flex items-center justify-between gap-3 rounded-xl border bg-panel py-2 pl-4 pr-2 text-sm ${tone}`}>
      <p className="leading-relaxed">{notice.text}</p>
      <button type="button" onClick={onClose} className="min-h-11 shrink-0 rounded-lg px-3 text-ink hover:bg-raised">
        閉じる
      </button>
    </div>
  );
}

function GradeSummary({
  grade,
  completed,
  total,
  stats,
}: {
  grade: Grade;
  completed: number;
  total: number;
  stats: CategoryStats[];
}) {
  const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
  return (
    <div className="p-5 rounded-xl border border-line bg-panel">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-lg font-bold text-ink">{grade}級</h3>
        <span className="text-2xl font-extrabold text-ink tabular-nums">{percent}%</span>
      </div>
      <p className="text-xs text-muted mb-3 tabular-nums">{completed} / {total} レッスン完了</p>
      <div className="h-2 rounded-full bg-raised overflow-hidden mb-4">
        <div className="h-full bg-success transition-all duration-300" style={{ width: `${percent}%` }} />
      </div>
      <div>
        {stats.map((s) => {
          const catInfo = CATEGORIES.find((c) => c.id === s.category);
          return (
            <Link
              key={s.category}
              href={`/learn/${grade}/${s.category}`}
              className="flex min-h-11 items-center justify-between gap-3 text-sm text-ink hover:underline"
            >
              <span className="inline-flex items-center gap-1.5 truncate"><CategoryIcon id={s.category} className="w-4 h-4" />{catInfo?.name}</span>
              <span className="text-muted shrink-0 tabular-nums">{s.completed}/{s.total}</span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
