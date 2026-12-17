"use client";

import { useEffect, useId, useRef } from "react";

export interface DialogAction {
  label: string;
  onClick: () => void;
  variant?: "primary" | "danger" | "neutral";
}

const VARIANT = {
  primary: "bg-primary text-on-primary hover:bg-primary-hover font-bold",
  danger: "border border-danger text-danger hover:bg-danger/10 font-bold",
  neutral: "border border-line text-ink hover:bg-raised font-semibold",
};

/** window.confirm の置き換え。表示中だけマウントする（native dialog がフォーカスを閉じ込める） */
export function ConfirmDialog({
  title,
  message,
  actions,
  onClose,
}: {
  title: string;
  message: React.ReactNode;
  actions: DialogAction[];
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      // Escape 連打などでネイティブ側だけ閉じた場合も状態を合わせる
      onClose={() => {
        if (!ref.current?.open) onClose();
      }}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className="m-auto w-[min(26rem,calc(100vw-2rem))] rounded-2xl border border-line bg-panel p-5 text-ink shadow-2xl backdrop:bg-black/70"
    >
      <h2 id={titleId} className="text-base font-bold mb-2">{title}</h2>
      <div className="text-sm text-muted leading-relaxed mb-5">{message}</div>
      <div className="flex flex-col gap-2">
        {actions.map((a) => (
          <button
            key={a.label}
            type="button"
            onClick={a.onClick}
            className={`min-h-11 w-full rounded-xl px-4 text-sm ${VARIANT[a.variant ?? "neutral"]}`}
          >
            {a.label}
          </button>
        ))}
      </div>
    </dialog>
  );
}
