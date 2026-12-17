"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { ClockIcon } from "@/components/icons";
import { clearExamSessionIfAttempt, type ExamSession } from "@/lib/exam-session";
import { loadResumableSession, restoreQuestions, resumeHref } from "@/lib/exam-runtime";
import { notifyProgressChange, subscribeProgress } from "@/lib/client-state";

function formatRemaining(sec: number): string {
  return `${Math.floor(sec / 60)}分${String(sec % 60).padStart(2, "0")}秒`;
}

/** 中断中の模試・演習の再開カード。中断データが無ければ何も描かない */
export function ResumeSessionCard({ className = "" }: { className?: string }) {
  const [session, setSession] = useState<ExamSession | null>(null);
  /** 破棄の確認中の対象。表示中に session が入れ替わっても変えない */
  const [discarding, setDiscarding] = useState<ExamSession | null>(null);

  useEffect(() => {
    const refresh = () => setSession(loadResumableSession());
    refresh();
    return subscribeProgress(refresh);
  }, []);

  if (!session) return null;

  const total = session.questionIds.length;
  const answered = session.answers.filter((a) => a !== null).length;
  const restorable = restoreQuestions(session) !== null;
  const remaining =
    session.timeLimitSec === null ? null : Math.max(0, session.timeLimitSec - session.elapsedSec);

  return (
    <section aria-label="中断中の演習" className={`rounded-2xl border border-primary bg-panel p-5 ${className}`}>
      <p className="flex items-center gap-2 text-xs font-bold text-primary mb-1">
        <ClockIcon className="w-4 h-4" />中断中
      </p>
      <h2 className="text-base font-bold text-ink">{session.title}</h2>
      <p className="text-sm text-muted mt-1 tabular-nums">
        回答 {answered} / {total} 問 ·{" "}
        {remaining === null ? "時間制限なし" : `残り ${formatRemaining(remaining)}`}
      </p>
      {!restorable && (
        <p className="text-sm text-caution mt-2">
          問題データが更新されたため、この中断データは復元できません。
        </p>
      )}
      <div className="flex flex-wrap gap-2 mt-3">
        {restorable && (
          <Link
            href={resumeHref(session.mode)}
            className="inline-flex min-h-11 items-center px-5 rounded-xl bg-primary text-on-primary hover:bg-primary-hover text-sm font-bold"
          >
            続きから再開
          </Link>
        )}
        <button
          type="button"
          onClick={() => setDiscarding(session)}
          className="min-h-11 px-4 rounded-xl border border-line text-sm font-semibold text-muted hover:text-ink"
        >
          破棄
        </button>
      </div>
      {discarding && (
        <ConfirmDialog
          title="中断データを破棄しますか？"
          message={`「${discarding.title}」の解答は元に戻せません。`}
          onClose={() => setDiscarding(null)}
          actions={[
            {
              label: "破棄する",
              variant: "danger",
              onClick: () => {
                // 別の演習に置き換わっていたら消さない。どちらの場合も最新を読み直す
                clearExamSessionIfAttempt(discarding.attemptId);
                setDiscarding(null);
                notifyProgressChange();
              },
            },
            { label: "キャンセル", onClick: () => setDiscarding(null) },
          ]}
        />
      )}
    </section>
  );
}
