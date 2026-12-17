"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ExamRunner } from "@/components/exam-runner";
import { ResumeSessionCard } from "@/components/home-resume-banner";
import { useStartGuard } from "@/components/use-start-guard";
import { useResumeParam } from "@/components/use-resume-param";
import type { ExamSession } from "@/lib/exam-session";
import { chipClass } from "@/lib/ui";
import { useOnTargetGradeChange } from "@/lib/client-state";
import {
  buildMockExam,
  buildOfficialMockSet,
  getBankStats,
  shuffleQuestionOptions,
  type QuestionPriority,
} from "@/lib/question-bank";
import type { BankQuestion, ExamResult } from "@/lib/exam-types";
import type { Grade } from "@/lib/lessons-data";
import { getAnswerLog, getExamResults, getTargetGrade, savePastExamScore } from "@/lib/progress";
import { OFFICIAL_EXAMS, officialExamId } from "@/lib/past-exam-data";

const COUNTS = [20, 30, 50, 100] as const;

const PACE: { id: string; label: string; perQ: number | null; fixedSec?: number; note: string }[] = [
  { id: "none", label: "制限なし", perQ: null, note: "じっくり解く" },
  { id: "easy", label: "ゆったり", perQ: 100, note: "100秒/問" },
  { id: "std", label: "標準", perQ: 75, note: "75秒/問" },
  { id: "real", label: "本番ペース", perQ: 55, note: "55秒/問" },
  { id: "exam120", label: "本番想定", perQ: null, fixedSec: 7200, note: "120分固定（100問推奨）" },
];

const PRIORITIES: { id: QuestionPriority; label: string; desc: string }[] = [
  { id: "random", label: "完全ランダム", desc: "全問題から均等出題" },
  { id: "unseen", label: "未出題を優先", desc: "まだ解いていない問題を優先" },
  { id: "weak", label: "苦手問題を優先", desc: "過去に間違えた問題を優先" },
];

function paceLimitSec(paceId: string, count: number): number | null {
  const p = PACE.find((x) => x.id === paceId)!;
  if (p.fixedSec != null) return p.fixedSec;
  return p.perQ != null ? p.perQ * count : null;
}

function ExamPageInner() {
  const searchParams = useSearchParams();
  const [tab, setTab] = useState<"random" | "official">("random");
  const [grade, setGrade] = useState<Grade>("2");
  const [count, setCount] = useState<number>(30);
  const [paceId, setPaceId] = useState("std");
  const [priority, setPriority] = useState<QuestionPriority>("random");
  const [shuffleOpts, setShuffleOpts] = useState(true);
  const [history, setHistory] = useState<ExamResult[]>([]);
  const [run, setRun] = useState<{
    questions: BankQuestion[];
    limit: number | null;
    title: string;
    examId: string;
    grade: Grade;
    restartAction: () => void;
    /** 予想模試のみ。完了時に固定セット別スコアを保存する */
    officialId?: string;
    initialSession?: ExamSession;
    seq: number;
  } | null>(null);
  // 同じ問題構成でも「もう一度」で ExamRunner を作り直すための通し番号
  const runSeq = useRef(0);

  const stats = getBankStats();

  const reloadHistory = () => {
    setHistory(getExamResults().slice(-5).reverse());
  };

  const { guard, dialog } = useStartGuard();
  useOnTargetGradeChange((g) => g && setGrade(g));

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- URL クエリと localStorage の受験級はマウント後に反映する
    reloadHistory();
    const g = searchParams.get("grade") ?? getTargetGrade();
    const t = searchParams.get("tab");
    if (g === "1" || g === "2") setGrade(g);
    if (t === "official" || t === "random") setTab(t);
  }, [searchParams]);

  const runRandom = (g: Grade, n: number, limit: number | null, title: string) => {
    const questions = buildMockExam(g, n, {
      priority,
      answerLog: getAnswerLog(),
      shuffleOptions: shuffleOpts,
    });
    runSeq.current += 1;
    setRun({
      seq: runSeq.current,
      questions,
      limit,
      title,
      examId: `g${g}-mock-${questions.length}`,
      grade: g,
      restartAction: () => runRandom(g, n, limit, title),
    });
    window.scrollTo(0, 0);
  };

  const startRandom = () => {
    const pace = PACE.find((p) => p.id === paceId)!;
    guard(() =>
      runRandom(grade, count, paceLimitSec(paceId, count), `${grade}級 本番模試（${count}問・${pace.label}）`)
    );
  };

  const runOfficial = (g: Grade, setIndex: 1 | 2 | 3, timed: boolean) => {
    const raw = buildOfficialMockSet(g, setIndex);
    const questions = shuffleOpts ? raw.map(shuffleQuestionOptions) : raw;
    const id = officialExamId(g, setIndex);
    runSeq.current += 1;
    setRun({
      seq: runSeq.current,
      questions,
      limit: timed ? 3600 : null,
      title: `${g}級 予想模試 第${setIndex}回（50問・${timed ? "60分" : "時間無制限"}）`,
      examId: id,
      officialId: id,
      grade: g,
      restartAction: () => runOfficial(g, setIndex, timed),
    });
    window.scrollTo(0, 0);
  };

  const startOfficial = (g: Grade, setIndex: 1 | 2 | 3, timed: boolean) =>
    guard(() => runOfficial(g, setIndex, timed));

  useResumeParam("exam", (session, questions) => {
    runSeq.current += 1;
    setRun({
      seq: runSeq.current,
      questions,
      limit: session.timeLimitSec,
      title: session.title,
      examId: session.examId ?? `g${session.grade}-mock-${questions.length}`,
      grade: session.grade,
      initialSession: session,
      restartAction: () =>
        runRandom(session.grade, questions.length, session.timeLimitSec, session.title),
    });
  });

  if (run) {
    const officialId = run.officialId;
    return (
      <ExamRunner
        key={`${run.examId}-${run.seq}`}
        sessionMode={officialId ? "past-exam" : "exam"}
        initialSession={run.initialSession}
        questions={run.questions}
        grade={run.grade}
        timeLimitSec={run.limit}
        title={run.title}
        examId={run.examId}
        recordResult
        showSubjectBreakdown
        onExit={() => {
          reloadHistory();
          setRun(null);
          window.scrollTo(0, 0);
        }}
        onRestart={run.restartAction}
        onFinish={officialId ? (r) => savePastExamScore(officialId, r.correct, r.total) : undefined}
      />
    );
  }

  const limitSec = paceLimitSec(paceId, count);
  const estMin = limitSec != null ? Math.round(limitSec / 60) : null;

  return (
    <div className="max-w-3xl mx-auto px-4 py-10">
      {dialog}
      <h1 className="text-2xl sm:text-3xl font-extrabold text-ink mb-2">本番モード（模擬試験）</h1>
      <p className="text-muted text-sm mb-1">
        制限時間・見直しフラグ・科目別足切り判定（50%）・難易度別分析つき。本番を想定した時間配分で理解度を確認できます。
      </p>
      <p className="text-muted text-xs mb-6 tabular-nums">
        収録問題バンク: 2級 {stats.byGrade["2"]}問 / 1級 {stats.byGrade["1"]}問（合計 {stats.total}問・全5科目各50問以上）
      </p>

      <ResumeSessionCard className="mb-6" />

      {/* Mode tabs */}
      <div className="grid grid-cols-2 gap-2 mb-6">
        <button type="button" onClick={() => setTab("random")} aria-pressed={tab === "random"} className={chipClass(tab === "random")}>
          ランダム実戦模試
        </button>
        <button type="button" onClick={() => setTab("official")} aria-pressed={tab === "official"} className={chipClass(tab === "official")}>
          オリジナル予想模試（全6回）
        </button>
      </div>

      {tab === "random" ? (
        <div className="space-y-6 p-5 sm:p-6 bg-panel rounded-2xl border border-line">
          {/* grade */}
          <div>
            <h2 className="text-sm font-semibold text-ink mb-3">受験する級</h2>
            <div className="grid grid-cols-2 gap-2">
              {(["2", "1"] as Grade[]).map((g) => (
                <button key={g} type="button" onClick={() => setGrade(g)} aria-pressed={grade === g} className={`${chipClass(grade === g)} tabular-nums`}>
                  {g}級（{stats.byGrade[g]}問収録）
                </button>
              ))}
            </div>
          </div>

          {/* count */}
          <div>
            <h2 className="text-sm font-semibold text-ink mb-3">出題数</h2>
            <div className="grid grid-cols-4 gap-2">
              {COUNTS.map((n) => (
                <button key={n} type="button" onClick={() => setCount(n)} aria-pressed={count === n} className={`${chipClass(count === n)} tabular-nums`}>
                  {n}問
                </button>
              ))}
            </div>
            <p className="text-xs text-muted mt-2">
              5科目から均等に出題。本番の学科は約100問・120分が目安です（「100問」＋「本番想定」で本番を想定した演習ができます）。
            </p>
          </div>

          {/* pace */}
          <div>
            <h2 className="text-sm font-semibold text-ink mb-3">ペース（制限時間）</h2>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {PACE.map((p) => (
                <button key={p.id} type="button" onClick={() => setPaceId(p.id)} aria-pressed={paceId === p.id} className={chipClass(paceId === p.id)}>
                  <span className="block">{p.label}</span>
                  <span className="block text-xs text-muted font-normal mt-0.5">{p.note}</span>
                </button>
              ))}
            </div>
            <p className="text-xs text-muted mt-2">画面を離れている間はタイマーが一時停止します。</p>
          </div>

          {/* priority */}
          <div>
            <h2 className="text-sm font-semibold text-ink mb-3">出題の優先ロジック</h2>
            <div className="grid sm:grid-cols-3 gap-2">
              {PRIORITIES.map((pr) => (
                <button key={pr.id} type="button" onClick={() => setPriority(pr.id)} aria-pressed={priority === pr.id} className={`${chipClass(priority === pr.id)} text-left`}>
                  <span className="block font-bold">{pr.label}</span>
                  <span className="block text-xs text-muted font-normal mt-0.5">{pr.desc}</span>
                </button>
              ))}
            </div>
          </div>

          {/* options */}
          <label className="flex min-h-11 items-center gap-2.5 text-sm text-ink cursor-pointer select-none">
            <input
              type="checkbox"
              checked={shuffleOpts}
              onChange={(e) => setShuffleOpts(e.target.checked)}
              className="w-4 h-4 rounded border-line accent-primary"
            />
            選択肢（A〜D）の並び順を毎回シャッフルする（位置暗記を防止）
          </label>

          <div className="rounded-lg border border-line p-3 text-sm text-muted tabular-nums">
            {grade}級 · {count}問 · {estMin != null ? `制限 約${estMin}分` : "制限なし"} · 合格判定: 全体60%以上 ＋ 各科目50%以上（足切り）
          </div>

          <button
            type="button"
            onClick={startRandom}
            className="w-full min-h-12 rounded-xl bg-primary hover:bg-primary-hover text-on-primary font-bold text-base"
          >
            模試スタート →
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="p-4 rounded-xl border border-info/40 bg-info/10 text-sm text-ink leading-relaxed">
            試験範囲準拠のオリジナル予想模試（非公式）の固定セットです。各回 <strong>50問（5科目 × 各10問）</strong> で構成され、第1〜3回のあいだで問題の重複はありません。全3回で150問に取り組めます。
          </div>

          {(["2", "1"] as Grade[]).map((g) => (
            <div key={g} className="space-y-3">
              <h2 className="text-lg font-bold text-ink">
                自主保全士 {g}級 予想模試（各50問・5科目均等）
              </h2>
              <div className="grid sm:grid-cols-3 gap-3">
                {OFFICIAL_EXAMS.filter((exam) => exam.grade === g).map(({ id, setIndex: idx }) => {
                  const prev = getExamResults(g).filter((r) => r.examId === id);
                  const best = prev.length > 0 ? Math.max(...prev.map((r) => r.percent)) : null;
                  const everPassed = prev.some((r) => r.passed);
                  return (
                    <div key={id} className="rounded-2xl border border-line bg-panel p-4 flex flex-col justify-between gap-4">
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <span className="text-sm font-bold text-ink">第{idx}回 予想模試</span>
                          {everPassed && (
                            <span className="px-2 py-0.5 rounded-full bg-success/15 text-success text-xs font-bold">
                              合格済
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-muted">{g}級 · 5科目 × 10問 ＝ 50問</p>
                        {best != null && (
                          <p className="text-xs text-ink font-semibold mt-1 tabular-nums">
                            最高スコア: {best}%（受験 {prev.length}回）
                          </p>
                        )}
                      </div>
                      <div className="space-y-2">
                        <button
                          type="button"
                          onClick={() => startOfficial(g, idx, true)}
                          className="w-full min-h-11 rounded-lg text-sm font-bold bg-primary hover:bg-primary-hover text-on-primary"
                        >
                          60分で受験 →
                        </button>
                        <button
                          type="button"
                          onClick={() => startOfficial(g, idx, false)}
                          className="w-full min-h-11 rounded-lg text-sm font-semibold border border-line text-ink hover:bg-raised"
                        >
                          時間無制限で受験
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Recent history */}
      {history.length > 0 && (
        <section className="mt-8 p-5 rounded-2xl bg-panel border border-line">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold text-ink">直近の模試履歴</h2>
            <Link href="/dashboard" className="text-xs text-info hover:underline">
              詳細な推移を見る →
            </Link>
          </div>
          <div className="space-y-2">
            {history.map((r, i) => (
              <div
                key={`${r.date}-${i}`}
                className="flex items-center justify-between gap-2 text-sm py-2 border-b border-line last:border-b-0"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`px-1.5 py-0.5 rounded text-xs font-bold shrink-0 ${
                      r.passed ? "bg-success/15 text-success" : "bg-danger/15 text-danger"
                    }`}
                  >
                    {r.passed ? "合格" : "未達"}
                  </span>
                  <span className="text-ink truncate">
                    {r.grade}級（{r.total}問）
                  </span>
                  <span className="text-muted hidden sm:inline">
                    {new Date(r.date).toLocaleDateString("ja-JP", { timeZone: "Asia/Tokyo" })}
                  </span>
                </div>
                <span className="font-bold text-ink tabular-nums shrink-0">
                  {r.correct}/{r.total}（{r.percent}%）
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="mt-6 flex flex-wrap gap-x-4 text-sm">
        {[
          ["/past-exam", "予想模擬試験"],
          ["/quiz", "一問一答・ランダムクイズ"],
          ["/calc-drill", "計算問題ドリル"],
          ["/practical", "実技（記述）対策"],
          ["/review", "今日の点検・復習"],
        ].map(([href, label]) => (
          <Link key={href} href={href} className="inline-flex min-h-11 items-center text-info hover:underline">
            → {label}
          </Link>
        ))}
      </div>
    </div>
  );
}

export default function ExamPage() {
  return (
    <Suspense fallback={<div className="max-w-3xl mx-auto px-4 py-10 text-gray-500">読み込み中…</div>}>
      <ExamPageInner />
    </Suspense>
  );
}
