import type { CategoryId, Grade } from "@/lib/lessons-data";

export const CHEATSHEET_KINDS = {
  formula: "公式",
  number: "数値",
  steps: "順序・手順",
  compare: "用語・対比",
};

export interface CheatsheetItem {
  sectionId: string;
  sectionTitle: string;
  itemId: string;
  category: CategoryId;
  grade: Grade | "common";
  kind: keyof typeof CHEATSHEET_KINDS;
  prompt: string;
  answer: string;
  note?: string;
}

type Row = [
  itemId: string, category: CategoryId, grade: CheatsheetItem["grade"],
  kind: CheatsheetItem["kind"], prompt: string, answer: string, note?: string,
];

function section(sectionId: string, sectionTitle: string, rows: Row[]): CheatsheetItem[] {
  return rows.map(([itemId, category, grade, kind, prompt, answer, note]) => ({
    sectionId, sectionTitle, itemId, category, grade, kind, prompt, answer, note,
  }));
}

// 級は復習用の目安。対になる式・接点は同じ順序でまとめて開示する。
export const CHEATSHEET_ITEMS: CheatsheetItem[] = [
  ...section("efficiency", "計算公式", [
    ["oee", "loss-efficiency", "common", "formula", "設備総合効率 OEE =", "時間稼働率 × 性能稼働率 × 良品率（必ず「掛け算」）"],
    ["availability", "loss-efficiency", "common", "formula", "時間稼働率 =", "稼働時間 / 負荷時間 ＝（負荷時間−停止ロス）/負荷時間"],
    ["performance", "loss-efficiency", "common", "formula", "性能稼働率 =", "（基準サイクルタイム×加工数）/ 稼働時間 ＝ 速度稼働率 × 正味稼働率"],
    ["yield", "loss-efficiency", "common", "formula", "良品率 =", "良品数 / 加工数"],
    ["takt", "loss-efficiency", "2", "formula", "タクトタイム =", "稼働時間 / 必要生産数（サイクルタイムとは別物）"],
    ["utilization", "loss-efficiency", "common", "compare", "可動率 ≠ 稼働率", "可動率＝使いたいときに正常に動く割合"],
    ["teep", "loss-efficiency", "1", "formula", "TEEP =", "OEE ×（負荷時間 / 暦時間）"],
  ]),
  ...section("reliability", "信頼性・電気の式", [
    ["mtbf-mttr", "setsubi-hozen", "common", "formula", "MTBF = ／ MTTR =", "総動作時間 / 故障回数（平均故障間隔）\n総修復時間 / 故障回数（平均修復時間）"],
    ["uptime", "setsubi-hozen", "1", "formula", "稼働率（可用率）A =", "MTBF /（MTBF + MTTR）"],
    ["series-parallel", "setsubi-hozen", "1", "formula", "直列システムの信頼度 = ／ 並列（冗長）の信頼度 =", "R1 × R2 × … （弱いところで決まる）\n1 −（1−R1）（1−R2）…（冗長で向上）"],
    ["ohm", "setsubi-hozen", "2", "formula", "オームの法則", "V ＝ I × R"],
    ["power", "setsubi-hozen", "common", "formula", "電力", "P ＝ V × I ＝ I² × R　／ 電力量 ＝ P × 時間"],
    ["pascal", "setsubi-hozen", "common", "formula", "パスカルの原理", "F ＝ P × A（密閉流体は圧力が全方向に等しく伝わる）"],
    ["risk", "seisan-kihon", "1", "formula", "リスク", "リスク ＝ 重篤度 × 可能性（低減は 本質安全→工学的→管理的→保護具 の順）"],
  ]),
  ...section("numbers", "覚える数値・順序", [
    ["heinrich", "seisan-kihon", "2", "number", "ハインリッヒの法則", "1：29：300（重大1：軽傷29：ヒヤリハット300）"],
    ["five-s", "seisan-kihon", "common", "steps", "5S", "整理 → 整頓 → 清掃 → 清潔 → しつけ"],
    ["conditions", "jishu-hozen", "common", "number", "設備の基本条件（4つ）", "清掃・点検・給油・増締め（塗装は含まない）"],
    ["oil", "jishu-hozen", "common", "number", "給油の5適", "適油・適量・適所・適時・適法"],
    ["tpm-zero", "seisan-kihon", "common", "number", "TPM 5つのゼロ", "故障・不良・災害・ロス・クレーム"],
    ["skills", "jishu-hozen", "common", "number", "自主保全士の4能力", "異常発見 / 処置・回復 / 条件設定 / 維持管理"],
    ["brainstorm", "kaizen-kaiseki", "2", "number", "ブレスト4原則", "批判厳禁・自由奔放・量を求む・結合改善"],
    ["ecrs", "kaizen-kaiseki", "1", "steps", "ECRS", "排除・結合・交換（再配置）・簡素化"],
    ["opl", "seisan-kihon", "1", "number", "OPL（ワンポイントレッスン）", "1テーマ・A4 1枚・約10分（基礎知識／トラブル事例／改善事例）"],
  ]),
  ...section("autonomous", "自主保全 7ステップ", [
    ["seven-steps", "jishu-hozen", "common", "steps", "第1〜第7ステップ", "1. 初期清掃（清掃点検）— 徹底清掃で微欠陥摘出、エフ付け\n2. 発生源・困難箇所対策 — 汚れの源を断つ、清掃困難箇所の改善\n3. 自主保全仮基準の作成（清掃・給油・点検の暫定基準）\n4. 総点検 — 教育してサブアセンブリ単位で総点検\n5. 自主点検 — 仮基準を統合、計画保全と役割分担\n6. 標準化 — 各種現場管理項目を標準化\n7. 自主管理の徹底 — 方針・目標と連動、改善を継続", "「清掃は点検なり」／ 強制劣化は基本条件で防げる"],
  ]),
  ...section("loss", "7大ロス・16大ロス", [
    ["sixteen-losses", "loss-efficiency", "common", "number", "設備・人・原単位の内訳", "設備の7大ロス\n①故障 ②段取り・調整 ③刃具交換 ④立上り ⑤チョコ停・空転 ⑥速度低下 ⑦不良・手直し\n人の5大ロス\n管理 / 動作 / 編成 / 自動化置換 / 測定・調整\n原単位の3大ロス\n歩留り / エネルギー / 型・治工具", "16大ロス＝設備8（7大＋計画停止）＋人5＋原単位3"],
  ]),
  ...section("tpm", "TPM 8本柱", [
    ["pillars", "seisan-kihon", "1", "number", "8本の柱と提唱年", "① 個別改善　② 自主保全　③ 計画保全　④ 品質保全\n⑤ 初期管理（設備・製品）　⑥ 教育・訓練\n⑦ 事務・間接部門の効率化　⑧ 安全・衛生・環境", "TPM＝1971年 JIPM 提唱「全員参加の生産保全」。営業効率化は本柱に含まれない（引っかけ）。"],
  ]),
  ...section("tools", "改善・解析の道具", [
    ["qc", "kaizen-kaiseki", "common", "number", "QC七つ道具", "パレート図 / 特性要因図 / グラフ / チェックシート / ヒストグラム / 散布図 / 管理図（＋層別）"],
    ["pareto", "kaizen-kaiseki", "common", "compare", "パレート図", "重点指向（多い順に並べる、ABC分析）"],
    ["fishbone", "kaizen-kaiseki", "common", "compare", "特性要因図", "魚の骨（フィッシュボーン）、4Mで原因整理"],
    ["histogram", "kaizen-kaiseki", "common", "compare", "ヒストグラム", "ばらつき・分布の形（離れ小島／二山は異常）"],
    ["scatter", "kaizen-kaiseki", "common", "compare", "散布図", "2変量の相関（正／負／無相関）"],
    ["control", "kaizen-kaiseki", "common", "compare", "管理図", "時系列、UCL/LCL・中心線、点の並びの異常"],
    ["process", "kaizen-kaiseki", "1", "compare", "工程分析記号", "加工 / 運搬 / 検査 / 停滞"],
    ["sampling", "kaizen-kaiseki", "1", "compare", "ワークサンプリング", "瞬間観測法で稼働率を統計的に求める"],
    ["standard-time", "kaizen-kaiseki", "1", "formula", "標準時間 =", "正味時間 ＋ 余裕時間"],
  ]),
  ...section("analysis", "なぜなぜ vs PM分析", [
    ["why", "kaizen-kaiseki", "common", "compare", "なぜなぜ分析", "現象（事実）から「なぜ」を繰り返し真因へ。散発的・原因が比較的単純な不具合に。"],
    ["pm", "kaizen-kaiseki", "1", "compare", "PM分析", "慢性ロス・原因不明に。現象を物理的に見て成立条件を全て洗い出し4Mで要因列挙。"],
    ["countermeasure", "kaizen-kaiseki", "2", "compare", "ダメな対策", "「気をつける」「注意する」「教育する」は仕組みでないので対策にならない → 標準化・ポカヨケへ"],
    ["prevention", "kaizen-kaiseki", "common", "compare", "再発防止 / 未然防止", "再発防止＝起きた後／未然防止＝起こる前（源流対策）"],
  ]),
  ...section("maintenance", "保全方式（引っかけ多発）", [
    ["bm", "setsubi-hozen", "common", "compare", "BM 事後保全", "故障してから修理"],
    ["tbm", "setsubi-hozen", "common", "compare", "PM 予防保全（TBM）", "時間基準で定期的に保全（時間基準保全）"],
    ["cbm", "setsubi-hozen", "common", "compare", "CBM 予知保全", "状態基準保全。設備診断で劣化を予知してから整備（TBM と混同注意）"],
    ["cm", "setsubi-hozen", "common", "compare", "CM 改良保全", "故障しにくいよう設備自体を改善（CBM と混同注意）"],
    ["mp", "setsubi-hozen", "1", "compare", "MP 保全予防", "設計段階で保全不要を目指す（MP設計・MP情報のフィードバック）"],
    ["production", "setsubi-hozen", "common", "compare", "生産保全 PM", "上記を経済的に組み合わせる"],
  ]),
  ...section("electric", "電気・シーケンスの要点", [
    ["live", "setsubi-hozen", "common", "steps", "活線作業の手順", "電源遮断 → 検電器で無電圧確認 →（ロックアウト・タグアウト）→ 残留電荷の放電 → 保護具"],
    ["contacts", "setsubi-hozen", "2", "compare", "A接点（NO・メーク） ／ B接点（NC・ブレーク）", "記号 ─| |─　条件が成立すると ON\n記号 ─|/|─　条件が成立すると OFF"],
    ["thermal", "setsubi-hozen", "2", "compare", "サーマルリレー", "電動機の過負荷保護"],
    ["megger", "setsubi-hozen", "common", "compare", "メガー", "絶縁抵抗計（MΩ）。湿気で絶縁抵抗は低下"],
    ["plc", "setsubi-hozen", "1", "compare", "PLC（シーケンサ）", "リレー回路をプログラムで置換。入力/出力/CPU/電源"],
    ["inverter", "setsubi-hozen", "common", "compare", "インバータ", "周波数を変えて電動機の回転数制御（省エネ）"],
    ["motor", "setsubi-hozen", "1", "formula", "三相誘導電動機", "同期速度 ＝ 120 × 周波数 / 極数"],
  ]),
  ...section("mechanical", "機械要素・潤滑・流体", [
    ["iso", "setsubi-hozen", "common", "number", "ISO VG", "潤滑油の粘度等級＝40℃の動粘度（mm²/s）。数字が大きいほど高粘度"],
    ["degradation", "setsubi-hozen", "common", "compare", "油の劣化", "酸化＝色が濃く・粘度上昇／水分混入＝白濁・乳化／金属粉混入"],
    ["viscosity", "setsubi-hozen", "common", "compare", "温度と粘度", "温度が上がると粘度は下がる"],
    ["bearing", "setsubi-hozen", "2", "compare", "軸受", "すべり軸受／ころがり軸受（玉・ころ）。ラジアル荷重・スラスト荷重"],
    ["tightening", "jishu-hozen", "2", "compare", "増締めの確認", "合いマーク（ずれていれば緩んでいる）"],
    ["valve", "setsubi-hozen", "common", "compare", "バルブ", "仕切弁（ゲート）＝全開全閉／玉形弁（グローブ）＝流量調整／逆止弁＝逆流防止"],
    ["frl", "setsubi-hozen", "common", "steps", "空気圧 3点セット FRL", "フィルタ → レギュレータ（減圧弁）→ ルブリケータ（給油器）"],
    ["bathtub", "setsubi-hozen", "1", "steps", "バスタブ曲線", "初期故障期（故障率↓）→ 偶発故障期（一定）→ 摩耗故障期（↑）"],
  ]),
  ...section("safety", "安全・その他の対比", [
    ["safe", "seisan-kihon", "common", "compare", "フェールセーフ", "故障・異常が起きても安全側に働く設計"],
    ["foolproof", "seisan-kihon", "common", "compare", "フールプルーフ／ポカヨケ", "人為ミスを物理的に防ぐ仕組み"],
    ["inherent", "seisan-kihon", "1", "compare", "本質安全", "危険源そのものを取り除く（リスク低減で最優先）"],
    ["unsafe", "seisan-kihon", "2", "compare", "不安全行動 / 不安全状態", "人の行動の問題／設備・環境の問題"],
    ["visual", "jishu-hozen", "common", "compare", "目で見る管理（例）", "合いマーク・油面の上下限・温度ラベル・回転方向矢印・グリーンゾーン・配管の流体名"],
    ["genba", "seisan-kihon", "common", "number", "3現主義", "現場・現物・現実"],
    ["quality", "seisan-kihon", "common", "compare", "品質の考え方", "後工程はお客様／品質は工程で作り込む／源流管理"],
  ]),
];

export interface CheatsheetFilters {
  grade?: Grade | "all";
  category?: CategoryId | "all";
  kind?: CheatsheetItem["kind"] | "all";
}

export function filterCheatsheetItems({
  grade = "all", category = "all", kind = "all",
}: CheatsheetFilters = {}) {
  return CHEATSHEET_ITEMS.filter(item =>
    (grade === "all" || item.grade === "common" || item.grade === grade) &&
    (category === "all" || item.category === category) &&
    (kind === "all" || item.kind === kind)
  );
}

interface CheatsheetSection {
  sectionId: string;
  sectionTitle: string;
  items: CheatsheetItem[];
}

export function groupCheatsheetSections(items: readonly CheatsheetItem[]) {
  const groups = new Map<string, CheatsheetSection>();
  for (const item of items) {
    const { sectionId, sectionTitle } = item;
    if (!groups.has(sectionId)) groups.set(sectionId, { sectionId, sectionTitle, items: [] });
    groups.get(sectionId)!.items.push(item);
  }
  return Array.from(groups.values());
}

// null は通常表示、空集合は赤シートですべて隠した状態。
export type RevealState = ReadonlySet<string> | null;
export type RevealAction =
  | { type: "toggleSheet" }
  | { type: "toggle"; id: string }
  | { type: "showAll"; items: readonly CheatsheetItem[] }
  | { type: "hideAll" };

export function updateReveals(state: RevealState, action: RevealAction): RevealState {
  if (action.type === "toggleSheet") return state === null ? new Set() : null;
  if (state === null) return null;
  if (action.type === "hideAll") return new Set();
  if (action.type === "showAll") return new Set(action.items.map(item => item.itemId));
  const next = new Set(state);
  if (next.has(action.id)) next.delete(action.id);
  else next.add(action.id);
  return next;
}

export type PrintMode = "summary" | "blank";

export function printAnswer(item: CheatsheetItem, mode: PrintMode) {
  return mode === "summary" ? [item.answer, item.note].filter(Boolean).join("\n") : "";
}
