"use client";

import { useState, type ReactNode } from "react";

interface Props {
  active: boolean;
  children: ReactNode;
  prompt?: string;
  expanded?: boolean;
  onToggle?: () => void;
}

export function AnswerReveal({ active, ...props }: Props) {
  // OFF で個別の開示状態を破棄し、次回は必ず隠して開始する。
  return active ? <RevealButton {...props} /> : <>{props.children}</>;
}

function RevealButton({ children, prompt, expanded, onToggle }: Omit<Props, "active">) {
  const [localOpen, setLocalOpen] = useState(false);
  const open = expanded ?? localOpen;
  return (
    <button
      type="button"
      aria-expanded={open}
      className="red-sheet-term print:hidden"
      onClick={onToggle ?? (() => setLocalOpen(value => !value))}
    >
      {prompt && <span className="sr-only">{prompt}の</span>}
      {open ? <>{children}<span className="sr-only">（答えを隠す）</span></> : "答えを表示"}
    </button>
  );
}
