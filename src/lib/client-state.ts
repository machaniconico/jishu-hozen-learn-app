"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { getTargetGrade, PROGRESS_STORAGE_KEY } from "@/lib/progress";
import type { Grade } from "@/lib/lessons-data";

/** 同じタブ内の保存を他の部品へ知らせる（storage イベントは別タブにしか届かない） */
const PROGRESS_EVENT = "jishu-hozen:progress";

export function notifyProgressChange() {
  window.dispatchEvent(new Event(PROGRESS_EVENT));
}

export function subscribeProgress(onChange: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === PROGRESS_STORAGE_KEY) onChange();
  };
  window.addEventListener(PROGRESS_EVENT, onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(PROGRESS_EVENT, onChange);
    window.removeEventListener("storage", onStorage);
  };
}

const serverGrade = (): Grade | null => null;

export function useTargetGrade(): Grade | null {
  return useSyncExternalStore(subscribeProgress, getTargetGrade, serverGrade);
}

/** 受験級が切り替わった時だけ呼ぶ（初期値の反映は呼び出し側で行う） */
export function useOnTargetGradeChange(onChange: (grade: Grade | null) => void) {
  const callback = useRef(onChange);
  useEffect(() => {
    callback.current = onChange;
  });
  useEffect(() => {
    let last = getTargetGrade();
    return subscribeProgress(() => {
      const next = getTargetGrade();
      if (next === last) return;
      last = next;
      callback.current(next);
    });
  }, []);
}

const noSubscribe = () => () => {};

/** ハイドレーション完了後に true。localStorage を読む表示の切替に使う */
export function useHydrated(): boolean {
  return useSyncExternalStore(noSubscribe, () => true, () => false);
}

/** 画面下部に専用の操作バーを出す間、共通タブバーを隠す */
export function useContextBar(active: boolean) {
  useEffect(() => {
    if (!active) return;
    document.body.dataset.contextBar = "";
    return () => {
      delete document.body.dataset.contextBar;
    };
  }, [active]);
}
