"use client";

import { useEffect, useEffectEvent } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { loadResumableSession, restoreQuestions, type SessionMode } from "@/lib/exam-runtime";
import type { ExamSession } from "@/lib/exam-session";
import type { BankQuestion } from "@/lib/exam-types";

/** `?resume=1` で開いたら中断データを復元する。呼び出し側は Suspense 内に置く */
export function useResumeParam(
  mode: SessionMode,
  onResume: (session: ExamSession, questions: BankQuestion[]) => void
) {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  // onResume は毎回作り直されるので Effect Event で最新を呼ぶ
  const resume = useEffectEvent(onResume);

  useEffect(() => {
    if (searchParams.get("resume") !== "1") return;
    const session = loadResumableSession(mode);
    const questions = session && restoreQuestions(session);
    if (session && questions) resume(session, questions);
    // 終了後にもう一度「再開」を押せるようにパラメータを外す。
    // 直接読み込み直後の router.replace は反映されないため history API を使う（useSearchParams と同期する）
    // resume だけを外し、lesson / grade / category など他のクエリは保持する
    const nextParams = new URLSearchParams(searchParams.toString());
    nextParams.delete("resume");
    const qs = nextParams.toString();
    window.history.replaceState(null, "", qs ? `${pathname}?${qs}` : pathname);
  }, [searchParams, mode, pathname]);
}
