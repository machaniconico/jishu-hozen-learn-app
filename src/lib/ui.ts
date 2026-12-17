/** 選択チップの共通スタイル。高さは最小 44px、選択状態は枠と地色で示す */
export function chipClass(active: boolean): string {
  return `min-h-11 px-3 py-2 rounded-lg border text-sm font-semibold transition-colors ${
    active
      ? "bg-primary/15 border-primary text-ink"
      : "bg-panel border-line text-muted hover:text-ink hover:bg-raised"
  }`;
}
