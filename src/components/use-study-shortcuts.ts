"use client";

import { useEffect, useEffectEvent } from "react";

const TEXT_ENTRY_TAGS = new Set(["INPUT", "TEXTAREA", "SELECT"]);

/** Enter / Space をブラウザ自身が「押下」として扱う要素（ボタン・リンクなど） */
const NATIVE_ACTIVATION_SELECTOR =
  "a[href], button, summary, [role='button'], [role='link'], [role='menuitem'], [role='tab']";

const isTextEntry = (el: EventTarget | null) =>
  el instanceof HTMLElement && (TEXT_ENTRY_TAGS.has(el.tagName) || el.isContentEditable);

/**
 * キー操作がブラウザ標準の押下（ボタンの click・リンク遷移）になる要素にフォーカスがあるか。
 * Enter / Space を独自に処理するときは、これが true なら何もしない（二重発火の防止）。
 */
export function isNativeActivationTarget(e: KeyboardEvent): boolean {
  return [e.target, document.activeElement].some(
    (el) => el instanceof Element && el.closest(NATIVE_ACTIVATION_SELECTOR) !== null
  );
}

/**
 * 学習画面共通のキーボードショートカット。
 * 次のときはハンドラを呼ばない:
 * - IME 変換中
 * - Ctrl / ⌘ / Alt 付き（ブラウザ・OS のショートカットを守る）
 * - 入力欄・選択欄・contenteditable にフォーカスがある
 * - 検索モーダル・確認ダイアログ・モバイルメニューなどが開いている（背面の画面は操作させない）。
 *   モバイルメニューなどのブロッカーは、画面上に表示されているときだけ抑止する
 *
 * `handler` は毎回作り直してよい（常に最新のものが呼ばれる）。
 */
export function useStudyShortcuts(handler: (e: KeyboardEvent) => void, enabled = true) {
  const onKey = useEffectEvent(handler);

  useEffect(() => {
    if (!enabled) return;
    const listener = (e: KeyboardEvent) => {
      if (e.isComposing || e.keyCode === 229) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (isTextEntry(document.activeElement) || isTextEntry(e.target)) return;
      if (document.querySelector("dialog[open], [role='dialog']")) return;
      // ブロッカーは画面上に実際に表示されているもの（display: none でない）だけを対象にする
      const blockers = document.querySelectorAll("[data-shortcut-blocker='true']");
      if (Array.from(blockers).some((el) => el.getClientRects().length > 0)) return;
      onKey(e);
    };
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, [enabled]);
}
