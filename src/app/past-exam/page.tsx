"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ExamRunner } from "@/components/exam-runner";
import { buildOfficialMockSet, shuffleQuestionOptions } from "@/lib/question-bank";
import { getPastExamScore, savePastExamScore } from "@/lib/progress";
import type { BankQuestion } from "@/lib/exam-types";
import type { Grade } from "@/lib/lessons-data";

interface OfficialExamMeta {
  id: string;
  grade: Grade;
  setIndex: 1 | 2 | 3;
  title: string;
  subtitle: string;
  description: string;
}

const OFFICIAL_EXAMS: OfficialExamMeta[] = [
  {
    id: "g2-official-1",
    grade: "2",
    setIndex: 1,
    title: "2級 予想模擬試験 第1回",
    subtitle: "基礎〜標準バランス構成",
    description: "5科目から各10問（計50問）を均等出題。2級合格に必須の基礎知識と計算力を総合チェックします。",
  },
  {
    id: "g2-official-2",
    grade: "2",
    setIndex: 2,
    title: "2級 予想模擬試験 第2回",
    subtitle: "実戦力強化セット",
    description: "第1回と重複ゼロの完全別問題50問。設備保全・自主保全・改善解析のひっかけ対策に最適です。",
  },
  {
    id: "g2-official-3",
    grade: "2",
    setIndex: 3,
    title: "2級 予想模擬試験 第3回",
    subtitle: "直前総仕上げセット",
    description: "第1・2回と重複ゼロの50問。計測・図面・油空圧・OEE計算まで総仕上げできる直前模試。",
  },
  {
    id: "g1-official-1",
    grade: "1",
    setIndex: 1,
    title: "1級 予想模擬試験 第1回",
    subtitle: "リーダー基礎〜応用",
    description: "5科目から各10問（計50問）。TPM8本柱・16大ロス・ステップ展開・PM分析・設備診断を網羅。",
  },
  {
    id: "g1-official-2",
    grade: "1",
    setIndex: 2,
    title: "1級 予想模擬試験 第2回",
    subtitle: "解析・計算重視セット",
    description: "第1回と重複ゼロの50問。MTBF/MTTR・TEEP・編成効率・FMEA/FTA・信頼性ブロック図を徹底演習。",
  },
  {
    id: "g1-official-3",
    grade: "1",
    setIndex: 3,
    title: "1級 予想模擬試験 第3回",
    subtitle: "本試験直前ファイナル",
    description: "第1・2回と重複ゼロの50問。新QC七つ道具・電動機/インバータ・LOTO・精密診断まで総チェック。",
  },
];

const PACE: { id: string; label: string; perQ: number | null; note: string }[] = [
  { id: "none", label: "制限なし", perQ: null, note: "じっくり" },
  { id: "std", label: "標準（60分）", perQ: 72, note: "72秒/問" },
  { id: "real", label: "本番ペース（45分）", perQ: 54, note: "54秒/問" },
];

export default function PastExamPage() {
  const [active, setActive] = useState<OfficialExamMeta | null>(null);
  const [paceId, setPaceId] = useState("std");
  const [scores, setScores] = useState<Record<string, { score: number; total: number; date: string } | null>>({});
  const [run, setRun] = useState<{
    meta: OfficialExamMeta;
    questions: BankQuestion[];
    limit: number | null;
  } | null>(null);

  const loadScores = () => {
    const next: Record<string, { score: number; total: number; date: string } | null> = {};
    for (const ex of OFFICIAL_EXAMS) {
      next[ex.id] = getPastExamScore(ex.id);
    }
    setScores(next);
  };

  useEffect(() => {
    loadScores();
  }, []);

  const startRun = (meta: OfficialExamMeta) => {
    const pace = PACE.find((p) => p.id === paceId)!;
    const questions = buildOfficialMockSet(meta.grade, meta.setIndex).map(shuffleQuestionOptions);
    const limit = pace.perQ != null ? pace.perQ * questions.length : null;
    setRun({ meta, questions, limit });
    window.scrollTo(0, 0);
  };

  if (run) {
    const pace = PACE.find((p) => p.id === paceId)!;
    return (
      <ExamRunner
        key={run.meta.id + pace.id + run.questions.map((q) => q.id).join(",")}
        questions={run.questions}
        grade={run.meta.grade}
        timeLimitSec={run.limit}
        title={`${run.meta.title}（${run.questions.length}問・${pace.label}）`}
        examId={run.meta.id}
        recordResult
        showSubjectBreakdown
        onFinish={(r) => savePastExamScore(run.meta.id, r.correct, r.total)}
        onExit={() => {
          loadScores();
          setRun(null);
          setActive(null);
          window.scrollTo(0, 0);
        }}
        onRestart={() => startRun(run.meta)}
      />
    );
  }

  if (active) {
    const isG2 = active.grade === "2";
    const pace = PACE.find((x) => x.id === paceId)!;
    return (
      <div className="max-w-2xl mx-auto px-4 py-10">
        <button
          type="button"
          onClick={() => setActive(null)}
          className="text-xs text-gray-400 hover:text-gray-200 underline mb-5"
        >
          ← 予想模試一覧に戻る
        </button>
        <h1 className="text-2xl font-bold text-gray-100 mb-1">{active.title}</h1>
        <p className="text-sm text-gray-400 mb-6">
          全50問（5科目×10問） · <span className={isG2 ? "text-green-400 font-semibold" : "text-red-400 font-semibold"}>{active.grade}級</span> · 科目別足切り判定あり
        </p>
        <div className="space-y-5 p-6 bg-gray-900 rounded-2xl border border-gray-800">
          <div>
            <h3 className="text-sm font-semibold text-gray-300 mb-3">制限時間（ペース）</h3>
            <div className="grid grid-cols-3 gap-2">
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
            <p className="text-xs text-gray-500 mt-2">
              {pace.perQ != null
                ? `制限 ${Math.round((pace.perQ * 50) / 60)}分（タイマー表示・時間切れで自動採点・全体60%＋各科目50%で合格）`
                : "制限時間なし（合格判定：全体60%＋各科目50%）"}
            </p>
          </div>
          <button
            type="button"
            onClick={() => startRun(active)}
            className={`w-full py-3.5 rounded-xl font-bold text-base transition-colors ${
              isG2 ? "bg-green-600 hover:bg-green-500 text-white" : "bg-red-600 hover:bg-red-500 text-white"
            }`}
          >
            受験する（全50問） →
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-10">
      <h1 className="text-3xl font-extrabold text-amber-400 mb-2">予想模擬試験（全6回・各50問）</h1>
      <p className="text-gray-400 text-sm mb-1">
        書籍巻末の模擬試験と同等の「固定セット」。2級・1級それぞれ第1〜3回（計300問・重複なし）を5科目均等配分で収録しています。
      </p>
      <p className="text-gray-500 text-xs mb-8">
        毎回問題が入れ替わるランダム模試（最大100問・120分）は{" "}
        <Link href="/exam" className="text-amber-400 hover:underline">本番モード</Link> へ。
      </p>

      {(["2", "1"] as Grade[]).map((g) => {
        const isG2 = g === "2";
        const sets = OFFICIAL_EXAMS.filter((e) => e.grade === g);
        return (
          <section key={g} className="mb-10">
            <h2 className={`text-xl font-bold mb-4 flex items-center gap-2 ${isG2 ? "text-green-400" : "text-red-400"}`}>
              <span>{g}級 予想模擬試験（全3回・計150問）</span>
            </h2>
            <div className="grid md:grid-cols-3 gap-4">
              {sets.map((exam) => {
                const sc = scores[exam.id];
                const pct = sc ? Math.round((sc.score / sc.total) * 100) : null;
                return (
                  <div
                    key={exam.id}
                    className={`p-5 rounded-2xl border flex flex-col justify-between ${
                      isG2
                        ? "border-green-500/30 bg-gradient-to-br from-green-500/10 to-emerald-600/5"
                        : "border-red-500/30 bg-gradient-to-br from-red-500/10 to-orange-600/5"
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2.5">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-xs font-semibold ${
                            isG2
                              ? "bg-green-500/15 border-green-500/40 text-green-400"
                              : "bg-red-500/15 border-red-500/40 text-red-400"
                          }`}
                        >
                          {exam.grade}級 · 50問
                        </span>
                        {pct != null && (
                          <span
                            className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                              pct >= 60 ? "bg-green-500/20 text-green-300" : "bg-amber-500/20 text-amber-300"
                            }`}
                          >
                            前回 {pct}%
                          </span>
                        )}
                      </div>
                      <h3 className="text-lg font-bold text-gray-100 mb-1">{exam.title}</h3>
                      <p className="text-xs text-amber-400/90 font-semibold mb-2">{exam.subtitle}</p>
                      <p className="text-xs text-gray-400 mb-5 leading-relaxed">{exam.description}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setActive(exam);
                        window.scrollTo(0, 0);
                      }}
                      className={`w-full py-2.5 rounded-xl font-bold text-sm transition-colors ${
                        isG2 ? "bg-green-600 hover:bg-green-500 text-white" : "bg-red-600 hover:bg-red-500 text-white"
                      }`}
                    >
                      ペースを選んで受験 →
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}

      <section className="mt-8 p-6 rounded-2xl bg-amber-500/10 border border-amber-500/30">
        <h2 className="text-lg font-bold text-amber-400 mb-2">本番試験の概要</h2>
        <ul className="space-y-1 text-sm text-gray-300">
          <li>● 主催: 公益社団法人 日本プラントメンテナンス協会（JIPM）</li>
          <li>● 形式: 学科試験（マークシート択一）＋ 実技試験（記述式）</li>
          <li>● 求められる4つの能力: 異常発見 / 処置・回復 / 条件設定 / 維持管理（× 5科目）</li>
          <li>● 合格基準: 学科・実技それぞれ概ね60%以上（科目ごとの足切りあり）</li>
        </ul>
        <p className="text-xs text-amber-400/80 mt-3">
          ※ 出題数・配点・合格基準は年度により変わります。受験前に JIPM 公式情報をご確認ください（
          <Link href="/syllabus" className="underline hover:text-amber-300">出題範囲との対応</Link>）。
        </p>
      </section>
    </div>
  );
}
