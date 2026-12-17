"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { clearExamSessionIfAttempt } from "@/lib/exam-session";
import { hasSessionWork, loadResumableSession, resumeHref } from "@/lib/exam-runtime";
import type { ExamSession } from "@/lib/exam-session";

/**
 * 中断データは 1 件しか持てないので、新しい演習を始める前に上書きしてよいか確認する。
 * guard(start) を呼び、返り値の dialog を画面のどこかに描画する。
 */
export function useStartGuard() {
  const router = useRouter();
  const [pending, setPending] = useState<
    { session: ExamSession; start: () => void; replaced: boolean } | null
  >(null);

  const open = (start: () => void, replaced: boolean) => {
    const session = loadResumableSession();
    if (session && hasSessionWork(session)) {
      setPending({ session, start, replaced });
    } else {
      setPending(null);
      start();
    }
  };

  const guard = (start: () => void) => open(start, false);

  const dialog = pending && (
    <ConfirmDialog
      title="中断中の演習があります"
      message={`${pending.replaced ? "別のタブで中断データが更新されたため、破棄しませんでした。" : ""}「${pending.session.title}」を保存中です。新しく始めると、この中断データは破棄されます。`}
      onClose={() => setPending(null)}
      actions={[
        {
          label: "中断した演習を再開する",
          variant: "primary",
          onClick: () => {
            setPending(null);
            router.push(resumeHref(pending.session.mode));
          },
        },
        {
          label: "破棄して新しく始める",
          variant: "danger",
          onClick: () => {
            // 開いている間に別の演習が保存されていたら、消さずに確認し直す
            if (!clearExamSessionIfAttempt(pending.session.attemptId)) {
              open(pending.start, true);
              return;
            }
            setPending(null);
            pending.start();
          },
        },
        { label: "キャンセル", onClick: () => setPending(null) },
      ]}
    />
  );

  return { guard, dialog };
}
