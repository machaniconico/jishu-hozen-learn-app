"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ExamRunner } from "@/components/exam-runner";
import {
  buildMockExam,
  buildOfficialMockSet,
  getBankStats,
  shuffleQuestionOptions,
  type QuestionPriority,
} from "@/lib/question-bank";
import type { BankQuestion, ExamResult } from "@/lib/exam-types";
import type { Grade } from "@/lib/lessons-data";
import { getAnswerLog, getExamResults, savePastExamScore } from "@/lib/progress";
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
  } | null>(null);
  // 同じ問題構成でも「もう一度」で ExamRunner を作り直すための通し番号
  const runSeq = useRef(0);

  const stats = getBankStats();

  const reloadHistory = () => {
    setHistory(getExamResults().slice(-5).reverse());
  };

  useEffect(() => {
    reloadHistory();
    const g = searchParams.get("grade");
    const t = searchParams.get("tab");
    if (g === "1" || g === "2") setGrade(g);
    if (t === "official" || t === "random") setTab(t);
  }, [searchParams]);

  const startRandom = () => {
    const answerLog = getAnswerLog();
    const questions = buildMockExam(grade, count, {
      priority,
      answerLog,
      shuffleOptions: shuffleOpts,
    });
    const limit = paceLimitSec(paceId, questions.length);
    const pace = PACE.find((p) => p.id === paceId)!;
    runSeq.current += 1;
    setRun({
      questions,
      limit,
      title: `${grade}級 本番模試（${questions.length}問・${pace.label}）`,
      examId: `g${grade}-mock-${questions.length}`,
      grade,
      restartAction: startRandom,
    });
    window.scrollTo(0, 0);
  };

  const startOfficial = (g: Grade, setIndex: 1 | 2 | 3, timed: boolean) => {
    const raw = buildOfficialMockSet(g, setIndex);
    const questions = shuffleOpts ? raw.map(shuffleQuestionOptions) : raw;
    const id = officialExamId(g, setIndex);
    runSeq.current += 1;
    setRun({
      questions,
      limit: timed ? 3600 : null,
      title: `${g}級 予想模試 第${setIndex}回（50問・${timed ? "60分" : "時間無制限"}）`,
      examId: id,
      officialId: id,
      grade: g,
      restartAction: () => startOfficial(g, setIndex, timed),
    });
    window.scrollTo(0, 0);
  };

  if (run) {
    const officialId = run.officialId;
    return (
      <ExamRunner
        key={`${run.examId}-${runSeq.current}`}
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
      <h1 className="text-3xl font-extrabold text-amber-400 mb-2">本番モード（模擬試験）</h1>
      <p className="text-gray-400 text-sm mb-1">
        制限時間・見直しフラグ・科目別足切り判定（50%）・難易度別分析つき。本番を想定した時間配分で理解度を確認できます。
      </p>
      <p className="text-gray-500 text-xs mb-6">
        収録問題バンク: 2級 {stats.byGrade["2"]}問 / 1級 {stats.byGrade["1"]}問（合計 {stats.total}問・全5科目各50問以上）
      </p>

      {/* Mode tabs */}
      <div className="grid grid-cols-2 gap-2 mb-6 p-1 rounded-xl bg-gray-900 border border-gray-800">
        <button
          type="button"
          onClick={() => setTab("random")}
          className={`py-2.5 px-3 rounded-lg text-sm font-bold transition-colors ${
            tab === "random" ? "bg-amber-500 text-gray-950" : "text-gray-400 hover:text-gray-200"
          }`}
        >
          🎲 ランダム実戦模試
        </button>
        <button
          type="button"
          onClick={() => setTab("official")}
          className={`py-2.5 px-3 rounded-lg text-sm font-bold transition-colors ${
            tab === "official" ? "bg-amber-500 text-gray-950" : "text-gray-400 hover:text-gray-200"
          }`}
        >
          📘 オリジナル予想模試（全6回）
        </button>
      </div>

      {tab === "random" ? (
        <div className="space-y-6 p-6 bg-gray-900 rounded-2xl border border-gray-800">
          {/* grade */}
          <div>
            <h3 className="text-sm font-semibold text-gray-300 mb-3">受験する級</h3>
            <div className="grid grid-cols-2 gap-2">
              {(["2", "1"] as Grade[]).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGrade(g)}
                  className={`py-3 rounded-lg border text-sm font-bold transition-colors ${
                    grade === g
                      ? g === "2"
                        ? "bg-green-500/20 border-green-500 text-green-300"
                        : "bg-red-500/20 border-red-500 text-red-300"
                      : "bg-gray-800 border-gray-700 text-gray-400 hover:border-gray-600"
                  }`}
                >
                  {g}級（{stats.byGrade[g]}問収録）
                </button>
              ))}
            </div>
          </div>

          {/* count */}
          <div>
            <h3 className="text-sm font-semibold text-gray-300 mb-3">出題数</h3>
            <div className="grid grid-cols-4 gap-2">
              {COUNTS.map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setCount(n)}
                  className={`py-2.5 rounded-lg border text-sm font-semibold transition-colors ${
                    count === n
                      ? "bg-amber-500/20 border-amber-500 text-amber-300"
                      : "bg-gray-800 border-gray-700 text-gray-400 hover:border-gray-600"
                  }`}
                >
                  {n}問
                </button>
              ))}
            </div>
            <p className="text-xs text-gray-500 mt-2">
              5科目から均等に出題。本番の学科は約100問・120分が目安です（「100問」＋「本番想定」で本番を想定した演習ができます）。
            </p>
          </div>

          {/* pace */}
          <div>
            <h3 className="text-sm font-semibold text-gray-300 mb-3">ペース（制限時間）</h3>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {PACE.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPaceId(p.id)}
                  className={`py-2.5 px-2 rounded-lg border text-xs font-semibold transition-colors ${
                    paceId === p.id
                      ? "bg-amber-500/20 border-amber-500 text-amber-300"
                      : "bg-gray-800 border-gray-700 text-gray-400 hover:border-gray-600"
                  }`}
                >
                  <span className="block">{p.label}</span>
                  <span className="block text-[10px] opacity-70 font-normal mt-0.5">{p.note}</span>
                </button>
              ))}
            </div>
          </div>

          {/* priority */}
          <div>
            <h3 className="text-sm font-semibold text-gray-300 mb-3">出題の優先ロジック</h3>
            <div className="grid sm:grid-cols-3 gap-2">
              {PRIORITIES.map((pr) => (
                <button
                  key={pr.id}
                  type="button"
                  onClick={() => setPriority(pr.id)}
                  className={`py-2.5 px-3 rounded-lg border text-left transition-colors ${
                    priority === pr.id
                      ? "bg-amber-500/20 border-amber-500 text-amber-300"
                      : "bg-gray-800 border-gray-700 text-gray-400 hover:border-gray-600"
                  }`}
                >
                  <span className="block text-xs font-bold">{pr.label}</span>
                  <span className="block text-[11px] opacity-75 mt-0.5">{pr.desc}</span>
                </button>
              ))}
            </div>
          </div>

          {/* options */}
          <label className="flex items-center gap-2.5 text-xs text-gray-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={shuffleOpts}
              onChange={(e) => setShuffleOpts(e.target.checked)}
              className="rounded border-gray-600 accent-amber-500"
            />
            選択肢（A〜D）の並び順を毎回シャッフルする（位置暗記を防止）
          </label>

          <div className="rounded-lg bg-gray-950/60 border border-gray-800 p-3 text-xs text-gray-400">
            {grade}級 · {count}問 · {estMin != null ? `制限 約${estMin}分` : "制限なし"} · 合格判定: 全体60%以上 ＋ 各科目50%以上（足切り）
          </div>

          <button
            type="button"
            onClick={startRandom}
            className="w-full py-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-gray-950 font-bold text-base transition-colors"
          >
            模試スタート →
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-gray-300 leading-relaxed">
            試験範囲準拠のオリジナル予想模試（非公式）の固定セットです。各回 <strong className="text-amber-300">50問（5科目 × 各10問）</strong> で構成され、第1〜3回のあいだで問題の重複はありません。全3回で150問に取り組めます。
          </div>

          {(["2", "1"] as Grade[]).map((g) => (
            <div key={g} className="space-y-3">
              <h2 className={`text-lg font-bold ${g === "2" ? "text-green-400" : "text-red-400"}`}>
                自主保全士 {g}級 予想模試（各50問・5科目均等）
              </h2>
              <div className="grid sm:grid-cols-3 gap-3">
                {OFFICIAL_EXAMS.filter((exam) => exam.grade === g).map(({ id, setIndex: idx }) => {
                  const prev = getExamResults(g).filter((r) => r.examId === id);
                  const best = prev.length > 0 ? Math.max(...prev.map((r) => r.percent)) : null;
                  const everPassed = prev.some((r) => r.passed);
                  return (
                    <div
                      key={id}
                      className="rounded-2xl border border-gray-800 bg-gray-900 p-4 flex flex-col justify-between gap-4"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <span className="text-sm font-bold text-gray-100">第{idx}回 予想模試</span>
                          {everPassed && (
                            <span className="px-2 py-0.5 rounded-full bg-green-500/20 text-green-300 text-[10px] font-bold">
                              合格済
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-gray-500">5科目 × 10問 ＝ 50問</p>
                        {best != null && (
                          <p className="text-xs text-amber-400 font-semibold mt-1">
                            最高スコア: {best}%（受験 {prev.length}回）
                          </p>
                        )}
                      </div>
                      <div className="space-y-1.5">
                        <button
                          type="button"
                          onClick={() => startOfficial(g, idx, true)}
                          className={`w-full py-2 rounded-lg text-xs font-bold transition-colors ${
                            g === "2"
                              ? "bg-green-600 hover:bg-green-500 text-white"
                              : "bg-red-600 hover:bg-red-500 text-white"
                          }`}
                        >
                          60分で受験 →
                        </button>
                        <button
                          type="button"
                          onClick={() => startOfficial(g, idx, false)}
                          className="w-full py-1.5 rounded-lg text-xs font-semibold bg-gray-800 hover:bg-gray-700 text-gray-300 transition-colors"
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
        <section className="mt-8 p-5 rounded-2xl bg-gray-900 border border-gray-800">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold text-gray-200">直近の模試履歴</h2>
            <Link href="/dashboard" className="text-xs text-amber-400 hover:underline">
              詳細な推移を見る →
            </Link>
          </div>
          <div className="space-y-2">
            {history.map((r, i) => (
              <div
                key={`${r.date}-${i}`}
                className="flex items-center justify-between gap-2 text-xs py-2 border-b border-gray-800 last:border-b-0"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`px-1.5 py-0.5 rounded font-bold shrink-0 ${
                      r.passed ? "bg-green-500/20 text-green-300" : "bg-red-500/20 text-red-300"
                    }`}
                  >
                    {r.passed ? "合格" : "未達"}
                  </span>
                  <span className="text-gray-300 truncate">
                    {r.grade}級（{r.total}問）
                  </span>
                  <span className="text-gray-500 hidden sm:inline">
                    {new Date(r.date).toLocaleDateString("ja-JP")}
                  </span>
                </div>
                <span className="font-bold text-gray-100 tabular-nums shrink-0">
                  {r.correct}/{r.total}（{r.percent}%）
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="mt-6 flex flex-wrap gap-x-4 gap-y-2 text-sm">
        <Link href="/quiz" className="text-amber-400 hover:text-amber-300">→ 一問一答・ランダムクイズ</Link>
        <Link href="/calc-drill" className="text-amber-400 hover:text-amber-300">→ 計算問題ドリル</Link>
        <Link href="/practical" className="text-amber-400 hover:text-amber-300">→ 実技（記述）対策</Link>
        <Link href="/review" className="text-amber-400 hover:text-amber-300">→ 間違えた問題を復習</Link>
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
