"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { ExamRunner } from "@/components/exam-runner";
import { ResumeSessionCard } from "@/components/home-resume-banner";
import { useStartGuard } from "@/components/use-start-guard";
import { useResumeParam } from "@/components/use-resume-param";
import type { ExamSession } from "@/lib/exam-session";
import { chipClass } from "@/lib/ui";
import { buildOfficialMockSet, shuffleQuestionOptions } from "@/lib/question-bank";
import { getPastExamScore, savePastExamScore } from "@/lib/progress";
import type { BankQuestion } from "@/lib/exam-types";
import type { Grade } from "@/lib/lessons-data";
import { getOfficialExam, OFFICIAL_EXAMS, type OfficialExamMeta } from "@/lib/past-exam-data";

const PACE: { id: string; label: string; perQ: number | null; note: string }[] = [
  { id: "none", label: "制限なし", perQ: null, note: "じっくり" },
  { id: "std", label: "標準（60分）", perQ: 72, note: "72秒/問" },
  { id: "real", label: "本番ペース（45分）", perQ: 54, note: "54秒/問" },
];

function PastExamPageInner() {
  const [active, setActive] = useState<OfficialExamMeta | null>(null);
  const [paceId, setPaceId] = useState("std");
  const [scores, setScores] = useState<Record<string, { score: number; total: number; date: string } | null>>({});
  const [run, setRun] = useState<{
    meta: OfficialExamMeta;
    questions: BankQuestion[];
    limit: number | null;
    title: string;
    initialSession?: ExamSession;
  } | null>(null);
  const { guard, dialog } = useStartGuard();

  const loadScores = () => {
    const next: Record<string, { score: number; total: number; date: string } | null> = {};
    for (const ex of OFFICIAL_EXAMS) {
      next[ex.id] = getPastExamScore(ex.id);
    }
    setScores(next);
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 静的書き出しの HTML と一致させるため localStorage はマウント後に読む
    loadScores();
  }, []);

  const startRun = (meta: OfficialExamMeta, pace = PACE.find((p) => p.id === paceId)!) => {
    const questions = buildOfficialMockSet(meta.grade, meta.setIndex).map(shuffleQuestionOptions);
    const limit = pace.perQ != null ? pace.perQ * questions.length : null;
    setRun({ meta, questions, limit, title: `${meta.title}（${questions.length}問・${pace.label}）` });
    window.scrollTo(0, 0);
  };

  useResumeParam("past-exam", (session, questions) => {
    const meta = getOfficialExam(session.examId ?? "");
    if (!meta) return;
    setRun({
      meta,
      questions,
      limit: session.timeLimitSec,
      title: session.title,
      initialSession: session,
    });
  });

  if (run) {
    return (
      <ExamRunner
        key={run.meta.id + run.questions.map((q) => q.id + q.options.join("|")).join(",")}
        sessionMode="past-exam"
        initialSession={run.initialSession}
        questions={run.questions}
        grade={run.meta.grade}
        timeLimitSec={run.limit}
        title={run.title}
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
        onRestart={() => {
          const perQ = run.limit === null ? null : run.limit / run.questions.length;
          startRun(run.meta, PACE.find((p) => p.perQ === perQ));
        }}
      />
    );
  }

  if (active) {
    const pace = PACE.find((x) => x.id === paceId)!;
    return (
      <div className="max-w-2xl mx-auto px-4 py-10">
        {dialog}
        <button
          type="button"
          onClick={() => setActive(null)}
          className="min-h-11 text-sm text-muted hover:text-ink underline mb-3"
        >
          ← 予想模試一覧に戻る
        </button>
        <h1 className="text-2xl font-bold text-ink mb-1">{active.title}</h1>
        <p className="text-sm text-muted mb-6">
          全50問（5科目×10問） · {active.grade}級 · 科目別足切り判定あり
        </p>
        <div className="space-y-5 p-5 sm:p-6 bg-panel rounded-2xl border border-line">
          <div>
            <h2 className="text-sm font-semibold text-ink mb-3">制限時間（ペース）</h2>
            <div className="grid grid-cols-3 gap-2">
              {PACE.map((p) => (
                <button key={p.id} type="button" onClick={() => setPaceId(p.id)} aria-pressed={paceId === p.id} className={chipClass(paceId === p.id)}>
                  <span className="block">{p.label}</span>
                  <span className="block text-xs text-muted font-normal mt-0.5">{p.note}</span>
                </button>
              ))}
            </div>
            <p className="text-xs text-muted mt-2">
              {pace.perQ != null
                ? `制限 ${Math.round((pace.perQ * 50) / 60)}分（画面を離れている間は一時停止・時間切れで自動採点・全体60%＋各科目50%で合格）`
                : "制限時間なし（合格判定：全体60%＋各科目50%）"}
            </p>
          </div>
          <button
            type="button"
            onClick={() => guard(() => startRun(active))}
            className="w-full min-h-12 rounded-xl font-bold text-base bg-primary hover:bg-primary-hover text-on-primary"
          >
            受験する（全50問） →
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-10">
      <h1 className="text-2xl sm:text-3xl font-extrabold text-ink mb-2">予想模擬試験（全6回・各50問）</h1>
      <p className="text-muted text-sm mb-1">
        書籍巻末の模擬試験と同等の「固定セット」。2級・1級それぞれ第1〜3回（計300問・重複なし）を5科目均等配分で収録しています。
      </p>
      <p className="text-muted text-xs mb-8">
        毎回問題が入れ替わるランダム模試（最大100問・120分）は{" "}
        <Link href="/exam" className="text-info hover:underline">本番モード</Link> へ。
      </p>

      <ResumeSessionCard className="mb-8" />

      {(["2", "1"] as Grade[]).map((g) => {
        const sets = OFFICIAL_EXAMS.filter((e) => e.grade === g);
        return (
          <section key={g} className="mb-10">
            <h2 className="text-xl font-bold mb-4 text-ink">{g}級 予想模擬試験（全3回・計150問）</h2>
            <div className="grid md:grid-cols-3 gap-4">
              {sets.map((exam) => {
                const sc = scores[exam.id];
                const pct = sc ? Math.round((sc.score / sc.total) * 100) : null;
                return (
                  <div key={exam.id} className="p-5 rounded-2xl border border-line bg-panel flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2.5">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full border border-line text-xs font-semibold text-ink">
                          {exam.grade}級 · 50問
                        </span>
                        {pct != null && (
                          <span
                            className={`text-xs font-bold px-2 py-0.5 rounded-full tabular-nums ${
                              pct >= 60 ? "bg-success/15 text-success" : "bg-caution/15 text-caution"
                            }`}
                          >
                            前回 {pct}%
                          </span>
                        )}
                      </div>
                      <h3 className="text-lg font-bold text-ink mb-1">{exam.title}</h3>
                      <p className="text-sm text-muted font-semibold mb-2">{exam.subtitle}</p>
                      <p className="text-sm text-muted mb-5 leading-relaxed">{exam.description}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setActive(exam);
                        window.scrollTo(0, 0);
                      }}
                      className="w-full min-h-11 rounded-xl font-bold text-sm bg-primary hover:bg-primary-hover text-on-primary"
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

      <section className="mt-8 p-6 rounded-2xl border border-info/40 bg-info/10">
        <h2 className="text-lg font-bold text-ink mb-2">本番試験の概要</h2>
        <ul className="space-y-1 text-sm text-ink">
          <li>● 主催: 公益社団法人 日本プラントメンテナンス協会（JIPM）</li>
          <li>● 形式: 学科試験（マークシート択一）＋ 実技試験（記述式）</li>
          <li>● 求められる4つの能力: 異常発見 / 処置・回復 / 条件設定 / 維持管理（× 5科目）</li>
          <li>● 合格基準: 学科・実技それぞれ概ね60%以上（科目ごとの足切りあり）</li>
        </ul>
        <p className="text-xs text-muted mt-3">
          ※ 出題数・配点・合格基準は年度により変わります。受験前に JIPM 公式情報をご確認ください（
          <Link href="/syllabus" className="underline text-info">出題範囲との対応</Link>）。
        </p>
      </section>
    </div>
  );
}

export default function PastExamPage() {
  return (
    <Suspense fallback={<div className="max-w-3xl mx-auto px-4 py-10 text-muted">読み込み中…</div>}>
      <PastExamPageInner />
    </Suspense>
  );
}
