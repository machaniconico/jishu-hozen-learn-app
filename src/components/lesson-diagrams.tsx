import React from "react";

export type DiagramId =
  | "tpm-8-pillars"
  | "5s-cycle"
  | "heinrich-pyramid"
  | "risk-hierarchy"
  | "time-structure-oee"
  | "losses-structure"
  | "jishu-7-steps"
  | "deterioration-curve"
  | "pdca-sdca"
  | "fishbone-4m"
  | "pareto-chart"
  | "bathtub-curve"
  | "reliability-series-parallel"
  | "pascal-hydraulics"
  | "pneumatic-frl"
  | "ladder-self-hold"
  | "third-angle-projection"
  | "maintenance-types";

interface DiagramMeta {
  title: string;
  render: () => React.ReactNode;
}

const DIAGRAMS: Record<DiagramId, DiagramMeta> = {
  "tpm-8-pillars": {
    title: "TPM 8本柱と5Sの土台",
    render: () => (
      <svg viewBox="0 0 760 320" className="w-full h-auto" role="img" aria-label="TPM 8本柱と5Sの土台">
        {/* Roof */}
        <polygon points="380,18 40,86 720,86" fill="#f59e0b" fillOpacity="0.18" stroke="#f59e0b" strokeWidth="2" />
        <text x="380" y="64" textAnchor="middle" fill="#fbbf24" fontSize="16" fontWeight="700">
          TPM：全員参加の生産保全（故障・不良・災害・ロス・クレーム ゼロ）
        </text>
        {/* 8 Pillars */}
        {[
          ["①", "個別", "改善"],
          ["②", "自主", "保全"],
          ["③", "計画", "保全"],
          ["④", "品質", "保全"],
          ["⑤", "初期", "管理"],
          ["⑥", "教育", "訓練"],
          ["⑦", "事務", "間接"],
          ["⑧", "安全", "環境"],
        ].map(([num, l1, l2], idx) => {
          const x = 52 + idx * 84;
          const isJishu = idx === 1;
          return (
            <g key={num}>
              <rect
                x={x}
                y={96}
                width={72}
                height={148}
                rx={8}
                fill={isJishu ? "#f59e0b" : "#1f2937"}
                fillOpacity={isJishu ? "0.28" : "0.85"}
                stroke={isJishu ? "#f59e0b" : "#4b5563"}
                strokeWidth={isJishu ? 2.5 : 1.5}
              />
              <text x={x + 36} y={128} textAnchor="middle" fill={isJishu ? "#fbbf24" : "#9ca3af"} fontSize="13" fontWeight="700">
                {num}
              </text>
              <text x={x + 36} y={168} textAnchor="middle" fill="#f3f4f6" fontSize="15" fontWeight="700">
                {l1}
              </text>
              <text x={x + 36} y={194} textAnchor="middle" fill="#f3f4f6" fontSize="15" fontWeight="700">
                {l2}
              </text>
              {isJishu && (
                <text x={x + 36} y={228} textAnchor="middle" fill="#fbbf24" fontSize="10" fontWeight="700">
                  ★検定の中核
                </text>
              )}
            </g>
          );
        })}
        {/* Foundation */}
        <rect x="40" y="256" width="680" height="46" rx="8" fill="#ea580c" fillOpacity="0.2" stroke="#ea580c" strokeWidth="2" />
        <text x="380" y="284" textAnchor="middle" fill="#fdba74" fontSize="15" fontWeight="700">
          土台：5S活動（整理・整頓・清掃・清潔・しつけ）＋ 小集団活動（全員参加）
        </text>
      </svg>
    ),
  },

  "5s-cycle": {
    title: "5Sの順序と役割",
    render: () => (
      <svg viewBox="0 0 760 210" className="w-full h-auto" role="img" aria-label="5Sの5段階フロー">
        {[
          { n: "1S", t: "整理", s: "Seiri", d: "要・不要を分け\n不要品を処分", c: "#f59e0b" },
          { n: "2S", t: "整頓", s: "Seiton", d: "3定(定品・定位・\n定量)で即取出し", c: "#f97316" },
          { n: "3S", t: "清掃", s: "Seisou", d: "ゴミ汚れ除去\n＝点検なり", c: "#ea580c" },
          { n: "4S", t: "清潔", s: "Seiketsu", d: "3Sの状態を\n維持する仕組み", c: "#10b981" },
          { n: "5S", t: "しつけ", s: "Shitsuke", d: "ルールを守る\n習慣づけ", c: "#3b82f6" },
        ].map((item, idx) => {
          const x = 16 + idx * 148;
          return (
            <g key={item.n}>
              <rect x={x} y={24} width={132} height={152} rx={12} fill="#111827" stroke={item.c} strokeWidth={2} />
              <rect x={x} y={24} width={132} height={32} rx={10} fill={item.c} fillOpacity={0.22} />
              <text x={x + 66} y={45} textAnchor="middle" fill={item.c} fontSize="13" fontWeight="700">
                {item.n} · {item.s}
              </text>
              <text x={x + 66} y={84} textAnchor="middle" fill="#f3f4f6" fontSize="20" fontWeight="800">
                {item.t}
              </text>
              {item.d.split("\n").map((line, li) => (
                <text key={li} x={x + 66} y={118 + li * 20} textAnchor="middle" fill="#d1d5db" fontSize="12">
                  {line}
                </text>
              ))}
              {idx < 4 && (
                <polygon points={`${x + 136},100 ${x + 145},94 ${x + 145},106`} fill="#f59e0b" transform={`rotate(180 ${x + 140.5} 100)`} />
              )}
            </g>
          );
        })}
      </svg>
    ),
  },

  "heinrich-pyramid": {
    title: "ハインリッヒの法則（1：29：300）",
    render: () => (
      <svg viewBox="0 0 680 270" className="w-full h-auto" role="img" aria-label="ハインリッヒの法則 1対29対300">
        {/* Top triangle */}
        <polygon points="240,20 185,90 295,90" fill="#ef4444" fillOpacity="0.35" stroke="#ef4444" strokeWidth="2" />
        <text x="240" y="72" textAnchor="middle" fill="#fca5a5" fontSize="18" fontWeight="800">1</text>
        <line x1="295" y1="62" x2="365" y2="62" stroke="#ef4444" strokeDasharray="4 3" />
        <text x="375" y="58" fill="#fca5a5" fontSize="14" fontWeight="700">重大災害（死亡・重傷）</text>
        <text x="375" y="76" fill="#9ca3af" fontSize="12">1件の重大事故の背後には…</text>

        {/* Middle trapezoid */}
        <polygon points="180,96 300,96 355,166 125,166" fill="#f59e0b" fillOpacity="0.28" stroke="#f59e0b" strokeWidth="2" />
        <text x="240" y="140" textAnchor="middle" fill="#fcd34d" fontSize="22" fontWeight="800">29</text>
        <line x1="335" y1="132" x2="365" y2="132" stroke="#f59e0b" strokeDasharray="4 3" />
        <text x="375" y="128" fill="#fcd34d" fontSize="14" fontWeight="700">軽微な災害（軽傷）</text>
        <text x="375" y="146" fill="#9ca3af" fontSize="12">赤チン災害・ヒヤリから一歩進んだ傷害</text>

        {/* Bottom trapezoid */}
        <polygon points="120,172 360,172 415,246 65,246" fill="#3b82f6" fillOpacity="0.22" stroke="#3b82f6" strokeWidth="2" />
        <text x="240" y="218" textAnchor="middle" fill="#93c5fd" fontSize="26" fontWeight="800">300</text>
        <line x1="395" y1="210" x2="425" y2="210" stroke="#3b82f6" strokeDasharray="4 3" />
        <text x="435" y="204" fill="#93c5fd" fontSize="14" fontWeight="700">ヒヤリハット（無傷害事故）</text>
        <text x="435" y="224" fill="#9ca3af" fontSize="12">ここを潰すことで重大災害を未然防止！</text>
      </svg>
    ),
  },

  "risk-hierarchy": {
    title: "リスク低減措置の優先順位（4段階）",
    render: () => (
      <svg viewBox="0 0 720 250" className="w-full h-auto" role="img" aria-label="リスク低減の優先順位4段階">
        {[
          { step: "優先度 1", name: "本質的安全設計方策", ex: "危険源の除去・低エネルギー化・鋭角の丸め", color: "#10b981", w: 620 },
          { step: "優先度 2", name: "工学的対策（安全防護）", ex: "安全柵・インターロック・ライトカーテン・非常停止", color: "#3b82f6", w: 540 },
          { step: "優先度 3", name: "管理的対策（付加保護・運用）", ex: "作業標準・KYT・教育訓練・立入禁止表示・LOTO", color: "#f59e0b", w: 460 },
          { step: "優先度 4", name: "個人用保護具（PPE）の使用", ex: "ヘルメット・保護メガネ・安全靴・防塵マスク（最後の砦）", color: "#ef4444", w: 380 },
        ].map((r, i) => {
          const y = 18 + i * 56;
          return (
            <g key={r.step}>
              <rect x={24} y={y} width={r.w} height={46} rx={8} fill={r.color} fillOpacity={0.18} stroke={r.color} strokeWidth={1.8} />
              <text x={38} y={y + 20} fill={r.color} fontSize="11" fontWeight="700">{r.step}</text>
              <text x={110} y={y + 20} fill="#f3f4f6" fontSize="14" fontWeight="700">{r.name}</text>
              <text x={38} y={y + 38} fill="#d1d5db" fontSize="11.5">{r.ex}</text>
            </g>
          );
        })}
        <text x="665" y="45" fill="#10b981" fontSize="11" fontWeight="700">効果大</text>
        <line x1="680" y1="55" x2="680" y2="215" stroke="#9ca3af" strokeWidth="2" />
        <polygon points="680,225 674,213 686,213" fill="#9ca3af" />
        <text x="665" y="242" fill="#ef4444" fontSize="11" fontWeight="700">効果小</text>
      </svg>
    ),
  },

  "time-structure-oee": {
    title: "設備時間の構造と設備総合効率（OEE）",
    render: () => (
      <svg viewBox="0 0 760 285" className="w-full h-auto" role="img" aria-label="設備時間の構造とOEEの関係">
        {/* Rows */}
        {[
          { y: 16, label: "暦時間（24h×日数）", mainW: 540, loss: "", mainC: "#374151" },
          { y: 66, label: "負荷時間（操業時間）", mainW: 460, loss: "計画停止（休止・保全）", mainC: "#1e3a8a" },
          { y: 116, label: "稼働時間", mainW: 360, loss: "停止ロス（故障・段取・刃具）", mainC: "#065f46" },
          { y: 166, label: "正味稼働時間", mainW: 270, loss: "性能ロス（チョコ停・速度低下）", mainC: "#92400e" },
          { y: 216, label: "価値稼働時間", mainW: 225, loss: "不良ロス（不良・立上り）", mainC: "#b45309" },
        ].map((row, i) => (
          <g key={row.label}>
            <rect x="20" y={row.y} width={row.mainW} height={38} rx={6} fill={row.mainC} fillOpacity="0.85" stroke="#9ca3af" strokeWidth="1" />
            <text x="32" y={row.y + 24} fill="#f9fafb" fontSize="13" fontWeight="700">{row.label}</text>
            {row.loss && (
              <>
                <rect x={24 + row.mainW} y={row.y} width={536 - row.mainW} height={38} rx={6} fill="#ef4444" fillOpacity="0.18" stroke="#ef4444" strokeWidth="1.2" strokeDasharray="4 2" />
                <text x={32 + row.mainW} y={row.y + 24} fill="#fca5a5" fontSize="11.5">{row.loss}</text>
              </>
            )}
            {/* Right formula annotations */}
            {i === 2 && <text x="572" y={row.y + 24} fill="#34d399" fontSize="12" fontWeight="700">時間稼働率 = 稼働/負荷</text>}
            {i === 3 && <text x="572" y={row.y + 24} fill="#fbbf24" fontSize="12" fontWeight="700">性能稼働率 = 正味/稼働</text>}
            {i === 4 && <text x="572" y={row.y + 24} fill="#fb923c" fontSize="12" fontWeight="700">良品率 = 価値/正味</text>}
          </g>
        ))}
        <rect x="20" y="262" width="720" height="20" rx="4" fill="#f59e0b" fillOpacity="0.15" />
        <text x="380" y="276" textAnchor="middle" fill="#fbbf24" fontSize="12.5" fontWeight="700">
          OEE（設備総合効率）＝ 時間稼働率 × 性能稼働率 × 良品率 ＝ 価値稼働時間 ÷ 負荷時間
        </text>
      </svg>
    ),
  },

  "losses-structure": {
    title: "生産を阻害する16大ロスの全体体系",
    render: () => (
      <svg viewBox="0 0 760 250" className="w-full h-auto" role="img" aria-label="16大ロスの体系図">
        {/* Col 1: 設備8 */}
        <rect x="16" y="16" width="250" height="218" rx="10" fill="#f59e0b" fillOpacity="0.1" stroke="#f59e0b" strokeWidth="1.8" />
        <text x="141" y="42" textAnchor="middle" fill="#fbbf24" fontSize="14" fontWeight="700">設備効率を阻害する 8大ロス</text>
        {[
          "① 故障ロス（突発・慢性）",
          "② 段取り・調整ロス",
          "③ 刃具交換ロス",
          "④ 立上りロス",
          "⑤ チョコ停・空転ロス",
          "⑥ 速度低下ロス",
          "⑦ 不良・手直しロス",
          "⑧ SDロス（計画停止）※7大+SD",
        ].map((t, i) => (
          <text key={t} x="30" y={68 + i * 21} fill="#e5e7eb" fontSize="12">{t}</text>
        ))}

        {/* Col 2: 人5 */}
        <rect x="282" y="16" width="222" height="218" rx="10" fill="#3b82f6" fillOpacity="0.1" stroke="#3b82f6" strokeWidth="1.8" />
        <text x="393" y="42" textAnchor="middle" fill="#93c5fd" fontSize="14" fontWeight="700">人の効率を阻害する 5大ロス</text>
        {[
          "⑨ 管理ロス（指示・材料待ち）",
          "⑩ 動作ロス（歩行・探す）",
          "⑪ 編成ロス（ライン不均衡）",
          "⑫ 自動化置換ロス（人手作業）",
          "⑬ 測定・調整ロス（検査頻度）",
        ].map((t, i) => (
          <text key={t} x="296" y={76 + i * 28} fill="#e5e7eb" fontSize="12">{t}</text>
        ))}

        {/* Col 3: 原単位3 */}
        <rect x="520" y="16" width="224" height="218" rx="10" fill="#10b981" fillOpacity="0.1" stroke="#10b981" strokeWidth="1.8" />
        <text x="632" y="42" textAnchor="middle" fill="#6ee7b7" fontSize="14" fontWeight="700">原単位の 3大ロス</text>
        {[
          "⑭ 歩留りロス",
          "   （材料投入と製品重量の差）",
          "⑮ エネルギーロス",
          "   （電力・蒸気・エア漏れ等）",
          "⑯ 型・治工具ロス",
          "   （金型・冶具の摩耗破損）",
        ].map((t, i) => (
          <text key={t} x="534" y={76 + i * 24} fill={t.startsWith(" ") ? "#9ca3af" : "#e5e7eb"} fontSize={t.startsWith(" ") ? "11" : "12.5"}>{t}</text>
        ))}
      </svg>
    ),
  },

  "jishu-7-steps": {
    title: "自主保全7ステップの段階的展開",
    render: () => (
      <svg viewBox="0 0 760 280" className="w-full h-auto" role="img" aria-label="自主保全7ステップの階段図">
        {[
          { s: "Step 1", t: "初期清掃", d: "清掃は点検なり\n微欠陥とエフ付け" },
          { s: "Step 2", t: "発生源・困難箇所", d: "汚れ源を断つ\n清掃時間短縮" },
          { s: "Step 3", t: "仮基準作成", d: "清掃・給油・点検\nの暫定ルール化" },
          { s: "Step 4", t: "総点検", d: "設備要素を学び\nサブ単位で総点検" },
          { s: "Step 5", t: "自主点検", d: "仮基準を統合\n計画保全と分担" },
          { s: "Step 6", t: "標準化", d: "品質・物流・治具\nまで現場標準化" },
          { s: "Step 7", t: "自主管理徹底", d: "方針と連動し\n改善を継続運用" },
        ].map((st, i) => {
          const x = 14 + i * 105;
          const y = 178 - i * 24;
          const color = i < 3 ? "#f59e0b" : i < 5 ? "#ea580c" : "#10b981";
          return (
            <g key={st.s}>
              <rect x={x} y={y} width={98} height={88} rx={8} fill={color} fillOpacity={0.16} stroke={color} strokeWidth={1.8} />
              <text x={x + 49} y={y + 18} textAnchor="middle" fill={color} fontSize="10.5" fontWeight="700">{st.s}</text>
              <text x={x + 49} y={y + 38} textAnchor="middle" fill="#f3f4f6" fontSize="11.5" fontWeight="800">{st.t}</text>
              {st.d.split("\n").map((line, li) => (
                <text key={li} x={x + 49} y={y + 56 + li * 15} textAnchor="middle" fill="#d1d5db" fontSize="9.5">{line}</text>
              ))}
            </g>
          );
        })}
        <text x="160" y="274" textAnchor="middle" fill="#fbbf24" fontSize="11.5" fontWeight="700">◀ 基本条件の整備（1〜3）▶</text>
        <text x="425" y="274" textAnchor="middle" fill="#fb923c" fontSize="11.5" fontWeight="700">◀ 設備に強い人づくり（4〜5）▶</text>
        <text x="645" y="274" textAnchor="middle" fill="#6ee7b7" fontSize="11.5" fontWeight="700">◀ 自主管理（6〜7）▶</text>
      </svg>
    ),
  },

  "deterioration-curve": {
    title: "強制劣化と自然劣化（基本条件維持の効果）",
    render: () => (
      <svg viewBox="0 0 680 240" className="w-full h-auto" role="img" aria-label="強制劣化と自然劣化の比較グラフ">
        {/* Axes */}
        <line x1="70" y1="200" x2="630" y2="200" stroke="#9ca3af" strokeWidth="2" />
        <line x1="70" y1="200" x2="70" y2="24" stroke="#9ca3af" strokeWidth="2" />
        <text x="350" y="226" textAnchor="middle" fill="#9ca3af" fontSize="12">経過時間（使用期間） →</text>
        <text x="26" y="115" textAnchor="middle" fill="#9ca3af" fontSize="12" transform="rotate(-90 26 115)">設備の性能・信頼度</text>
        {/* Failure limit */}
        <line x1="70" y1="158" x2="620" y2="158" stroke="#ef4444" strokeDasharray="6 4" strokeWidth="1.5" />
        <text x="550" y="150" fill="#fca5a5" fontSize="11" fontWeight="700">故障発生ライン</text>
        {/* Forced deterioration curve */}
        <path d="M 70 42 Q 160 65 235 158" fill="none" stroke="#ef4444" strokeWidth="3" />
        <circle cx="235" cy="158" r="5" fill="#ef4444" />
        <text x="155" y="118" fill="#fca5a5" fontSize="12" fontWeight="700">強制劣化</text>
        <text x="130" y="134" fill="#9ca3af" fontSize="10.5">（汚れ放置・無給油・緩み）</text>
        {/* Natural deterioration curve */}
        <path d="M 70 42 Q 360 58 560 158" fill="none" stroke="#10b981" strokeWidth="3" />
        <circle cx="560" cy="158" r="5" fill="#10b981" />
        <text x="410" y="84" fill="#6ee7b7" fontSize="12.5" fontWeight="700">自然劣化（本来の寿命）</text>
        <text x="410" y="102" fill="#d1d5db" fontSize="11">基本条件（清掃・点検・給油・増締め）を</text>
        <text x="410" y="118" fill="#d1d5db" fontSize="11">守ることで寿命を大幅に延ばせる！</text>
      </svg>
    ),
  },

  "pdca-sdca": {
    title: "SDCA（維持）とPDCA（改善）のスパイラルアップ",
    render: () => (
      <svg viewBox="0 0 700 230" className="w-full h-auto" role="img" aria-label="SDCAとPDCAのスパイラルアップ">
        {/* Slope */}
        <line x1="40" y1="200" x2="660" y2="42" stroke="#4b5563" strokeWidth="2.5" />
        {/* Circle 1: SDCA */}
        <circle cx="195" cy="126" r="46" fill="#3b82f6" fillOpacity="0.16" stroke="#3b82f6" strokeWidth="2.2" />
        <text x="195" y="122" textAnchor="middle" fill="#93c5fd" fontSize="16" fontWeight="800">SDCA</text>
        <text x="195" y="140" textAnchor="middle" fill="#d1d5db" fontSize="10.5">標準化・維持</text>
        {/* Wedge */}
        <polygon points="150,172 178,165 170,185" fill="#f59e0b" />
        <text x="160" y="205" textAnchor="middle" fill="#fbbf24" fontSize="11">歯止め（標準）</text>
        {/* Circle 2: PDCA */}
        <circle cx="375" cy="82" r="46" fill="#f59e0b" fillOpacity="0.2" stroke="#f59e0b" strokeWidth="2.2" />
        <text x="375" y="78" textAnchor="middle" fill="#fbbf24" fontSize="16" fontWeight="800">PDCA</text>
        <text x="375" y="96" textAnchor="middle" fill="#d1d5db" fontSize="10.5">計画・改善</text>
        {/* Circle 3: SDCA next */}
        <circle cx="555" cy="48" r="40" fill="#10b981" fillOpacity="0.18" stroke="#10b981" strokeWidth="2.2" />
        <text x="555" y="45" textAnchor="middle" fill="#6ee7b7" fontSize="14" fontWeight="800">新SDCA</text>
        <text x="555" y="61" textAnchor="middle" fill="#d1d5db" fontSize="10">新水準の定着</text>
        {/* Annotations */}
        <text x="450" y="180" fill="#e5e7eb" fontSize="12.5" fontWeight="700">維持（SDCA）で歯止めをかけ、</text>
        <text x="450" y="198" fill="#e5e7eb" fontSize="12.5" fontWeight="700">改善（PDCA）で一段高い水準へ！</text>
      </svg>
    ),
  },

  "fishbone-4m": {
    title: "特性要因図（魚の骨・4M整理）",
    render: () => (
      <svg viewBox="0 0 720 240" className="w-full h-auto" role="img" aria-label="特性要因図（魚の骨）と4M">
        {/* Spine */}
        <line x1="40" y1="120" x2="545" y2="120" stroke="#f59e0b" strokeWidth="3" />
        <polygon points="555,120 540,112 540,128" fill="#f59e0b" />
        {/* Head */}
        <rect x="560" y="92" width="142" height="56" rx="10" fill="#f59e0b" fillOpacity="0.2" stroke="#f59e0b" strokeWidth="2" />
        <text x="631" y="116" textAnchor="middle" fill="#fbbf24" fontSize="13" fontWeight="700">特性（結果・問題）</text>
        <text x="631" y="134" textAnchor="middle" fill="#e5e7eb" fontSize="11">例：寸法不良の発生</text>

        {/* Top ribs: Man, Machine */}
        <line x1="150" y1="40" x2="215" y2="120" stroke="#9ca3af" strokeWidth="2" />
        <rect x="85" y="14" width="130" height="28" rx="6" fill="#1f2937" stroke="#60a5fa" />
        <text x="150" y="32" textAnchor="middle" fill="#93c5fd" fontSize="12" fontWeight="700">Man（人）</text>
        <line x1="125" y1="75" x2="178" y2="75" stroke="#6b7280" />
        <text x="60" y="79" fill="#d1d5db" fontSize="10.5">熟練度不足</text>

        <line x1="360" y1="40" x2="425" y2="120" stroke="#9ca3af" strokeWidth="2" />
        <rect x="295" y="14" width="130" height="28" rx="6" fill="#1f2937" stroke="#f59e0b" />
        <text x="360" y="32" textAnchor="middle" fill="#fbbf24" fontSize="12" fontWeight="700">Machine（設備）</text>
        <line x1="335" y1="75" x2="388" y2="75" stroke="#6b7280" />
        <text x="268" y="79" fill="#d1d5db" fontSize="10.5">軸受ガタ・摩耗</text>

        {/* Bottom ribs: Material, Method */}
        <line x1="150" y1="200" x2="215" y2="120" stroke="#9ca3af" strokeWidth="2" />
        <rect x="85" y="198" width="130" height="28" rx="6" fill="#1f2937" stroke="#10b981" />
        <text x="150" y="216" textAnchor="middle" fill="#6ee7b7" fontSize="12" fontWeight="700">Material（材料）</text>
        <line x1="125" y1="165" x2="178" y2="165" stroke="#6b7280" />
        <text x="58" y="169" fill="#d1d5db" fontSize="10.5">硬度バラツキ</text>

        <line x1="360" y1="200" x2="425" y2="120" stroke="#9ca3af" strokeWidth="2" />
        <rect x="295" y="198" width="130" height="28" rx="6" fill="#1f2937" stroke="#c084fc" />
        <text x="360" y="216" textAnchor="middle" fill="#d8b4fe" fontSize="12" fontWeight="700">Method（方法）</text>
        <line x1="335" y1="165" x2="388" y2="165" stroke="#6b7280" />
        <text x="262" y="169" fill="#d1d5db" fontSize="10.5">切削条件の未標準</text>
      </svg>
    ),
  },

  "pareto-chart": {
    title: "パレート図（重点指向・ABC分析）",
    render: () => (
      <svg viewBox="0 0 680 230" className="w-full h-auto" role="img" aria-label="パレート図の例">
        {/* Axes */}
        <line x1="65" y1="190" x2="585" y2="190" stroke="#9ca3af" strokeWidth="1.5" />
        <line x1="65" y1="190" x2="65" y2="28" stroke="#9ca3af" strokeWidth="1.5" />
        <line x1="585" y1="190" x2="585" y2="28" stroke="#9ca3af" strokeWidth="1.5" />
        <text x="24" y="110" textAnchor="middle" fill="#9ca3af" fontSize="11" transform="rotate(-90 24 110)">不良件数</text>
        <text x="630" y="110" textAnchor="middle" fill="#fbbf24" fontSize="11" transform="rotate(90 630 110)">累積比率(%)</text>
        {/* 80% line */}
        <line x1="65" y1="62" x2="585" y2="62" stroke="#f59e0b" strokeDasharray="4 4" strokeOpacity="0.6" />
        <text x="592" y="66" fill="#fbbf24" fontSize="10.5" fontWeight="700">80%</text>
        {/* Bars */}
        {[
          { l: "キズ", h: 112, x: 90, pct: "50%" },
          { l: "寸法", h: 66, x: 185, pct: "79%" },
          { l: "バリ", h: 28, x: 280, pct: "91%" },
          { l: "汚れ", h: 14, x: 375, pct: "97%" },
          { l: "その他", h: 7, x: 470, pct: "100%" },
        ].map((b, i) => (
          <g key={b.l}>
            <rect x={b.x} y={190 - b.h} width={62} height={b.h} rx={4} fill={i < 2 ? "#f59e0b" : "#4b5563"} fillOpacity={i < 2 ? 0.7 : 0.7} />
            <text x={b.x + 31} y={208} textAnchor="middle" fill="#d1d5db" fontSize="11">{b.l}</text>
          </g>
        ))}
        {/* Cumulative line */}
        <polyline points="121,110 216,64 311,44 406,34 501,30" fill="none" stroke="#fbbf24" strokeWidth="2.5" />
        {[
          [121, 110],
          [216, 64],
          [311, 44],
          [406, 34],
          [501, 30],
        ].map(([cx, cy], idx) => (
          <circle key={idx} cx={cx} cy={cy} r="4" fill="#fbbf24" />
        ))}
        <text x="170" y="42" textAnchor="middle" fill="#fbbf24" fontSize="11.5" fontWeight="700">Aグループ（上位2項目で約80%！）</text>
      </svg>
    ),
  },

  "bathtub-curve": {
    title: "バスタブ曲線（故障率の推移と3期間）",
    render: () => (
      <svg viewBox="0 0 720 250" className="w-full h-auto" role="img" aria-label="バスタブ曲線">
        {/* Background zones */}
        <rect x="70" y="28" width="160" height="162" fill="#ef4444" fillOpacity="0.08" />
        <rect x="230" y="28" width="250" height="162" fill="#10b981" fillOpacity="0.08" />
        <rect x="480" y="28" width="190" height="162" fill="#f59e0b" fillOpacity="0.08" />
        {/* Dividers */}
        <line x1="230" y1="28" x2="230" y2="190" stroke="#6b7280" strokeDasharray="4 4" />
        <line x1="480" y1="28" x2="480" y2="190" stroke="#6b7280" strokeDasharray="4 4" />
        {/* Axes */}
        <line x1="70" y1="190" x2="675" y2="190" stroke="#9ca3af" strokeWidth="2" />
        <line x1="70" y1="190" x2="70" y2="24" stroke="#9ca3af" strokeWidth="2" />
        <text x="372" y="236" textAnchor="middle" fill="#9ca3af" fontSize="12">時間（使用期間） →</text>
        <text x="28" y="110" textAnchor="middle" fill="#9ca3af" fontSize="12" transform="rotate(-90 28 110)">故障率 λ(t)</text>
        {/* Curve */}
        <path d="M 85 45 C 120 135, 175 152, 230 152 L 480 152 C 555 152, 605 115, 650 38" fill="none" stroke="#f59e0b" strokeWidth="3.5" />
        {/* Labels */}
        <text x="150" y="54" textAnchor="middle" fill="#fca5a5" fontSize="13" fontWeight="700">① 初期故障期</text>
        <text x="150" y="72" textAnchor="middle" fill="#d1d5db" fontSize="10.5">DFR（故障率減少）</text>
        <text x="150" y="212" textAnchor="middle" fill="#9ca3af" fontSize="10.5">対策：試運転・デバッグ</text>

        <text x="355" y="54" textAnchor="middle" fill="#6ee7b7" fontSize="13" fontWeight="700">② 偶発故障期</text>
        <text x="355" y="72" textAnchor="middle" fill="#d1d5db" fontSize="10.5">CFR（故障率一定）</text>
        <text x="355" y="212" textAnchor="middle" fill="#9ca3af" fontSize="10.5">対策：誤操作防止・日常点検</text>

        <text x="575" y="54" textAnchor="middle" fill="#fcd34d" fontSize="13" fontWeight="700">③ 摩耗故障期</text>
        <text x="575" y="72" textAnchor="middle" fill="#d1d5db" fontSize="10.5">IFR（故障率増加）</text>
        <text x="575" y="212" textAnchor="middle" fill="#9ca3af" fontSize="10.5">対策：予防保全(TBM/CBM)</text>
      </svg>
    ),
  },

  "reliability-series-parallel": {
    title: "信頼性ブロック図（直列系 vs 並列冗長系）",
    render: () => (
      <svg viewBox="0 0 740 220" className="w-full h-auto" role="img" aria-label="直列システムと並列システムの信頼度">
        {/* Series */}
        <rect x="16" y="16" width="340" height="188" rx="10" fill="#111827" stroke="#ef4444" strokeOpacity="0.6" strokeWidth="1.5" />
        <text x="186" y="42" textAnchor="middle" fill="#fca5a5" fontSize="14" fontWeight="700">直列システム（1つでも止まると停止）</text>
        <line x1="42" y1="100" x2="90" y2="100" stroke="#9ca3af" strokeWidth="2" />
        <rect x="90" y="78" width="70" height="44" rx="6" fill="#ef4444" fillOpacity="0.2" stroke="#ef4444" />
        <text x="125" y="105" textAnchor="middle" fill="#f3f4f6" fontSize="13" fontWeight="700">R₁=0.9</text>
        <line x1="160" y1="100" x2="210" y2="100" stroke="#9ca3af" strokeWidth="2" />
        <rect x="210" y="78" width="70" height="44" rx="6" fill="#ef4444" fillOpacity="0.2" stroke="#ef4444" />
        <text x="245" y="105" textAnchor="middle" fill="#f3f4f6" fontSize="13" fontWeight="700">R₂=0.9</text>
        <line x1="280" y1="100" x2="328" y2="100" stroke="#9ca3af" strokeWidth="2" />
        <text x="186" y="158" textAnchor="middle" fill="#fca5a5" fontSize="13" fontWeight="700">R = R₁ × R₂ = 0.9 × 0.9 = 0.81</text>
        <text x="186" y="182" textAnchor="middle" fill="#9ca3af" fontSize="11">部品が増えるほど信頼度は低下</text>

        {/* Parallel */}
        <rect x="384" y="16" width="340" height="188" rx="10" fill="#111827" stroke="#10b981" strokeOpacity="0.6" strokeWidth="1.5" />
        <text x="554" y="42" textAnchor="middle" fill="#6ee7b7" fontSize="14" fontWeight="700">並列システム（冗長設計）</text>
        <line x1="416" y1="100" x2="460" y2="100" stroke="#9ca3af" strokeWidth="2" />
        <line x1="460" y1="76" x2="460" y2="124" stroke="#9ca3af" strokeWidth="2" />
        <line x1="460" y1="76" x2="504" y2="76" stroke="#9ca3af" strokeWidth="2" />
        <line x1="460" y1="124" x2="504" y2="124" stroke="#9ca3af" strokeWidth="2" />
        <rect x="504" y="58" width="96" height="34" rx="6" fill="#10b981" fillOpacity="0.2" stroke="#10b981" />
        <text x="552" y="80" textAnchor="middle" fill="#f3f4f6" fontSize="12.5" fontWeight="700">R₁=0.9</text>
        <rect x="504" y="106" width="96" height="34" rx="6" fill="#10b981" fillOpacity="0.2" stroke="#10b981" />
        <text x="552" y="128" textAnchor="middle" fill="#f3f4f6" fontSize="12.5" fontWeight="700">R₂=0.9</text>
        <line x1="600" y1="76" x2="644" y2="76" stroke="#9ca3af" strokeWidth="2" />
        <line x1="600" y1="124" x2="644" y2="124" stroke="#9ca3af" strokeWidth="2" />
        <line x1="644" y1="76" x2="644" y2="124" stroke="#9ca3af" strokeWidth="2" />
        <line x1="644" y1="100" x2="688" y2="100" stroke="#9ca3af" strokeWidth="2" />
        <text x="554" y="164" textAnchor="middle" fill="#6ee7b7" fontSize="12.5" fontWeight="700">R = 1 − (1−0.9)(1−0.9) = 0.99</text>
        <text x="554" y="186" textAnchor="middle" fill="#9ca3af" fontSize="11">片方が故障しても稼働継続</text>
      </svg>
    ),
  },

  "pascal-hydraulics": {
    title: "パスカルの原理と油圧の増力機構",
    render: () => (
      <svg viewBox="0 0 680 230" className="w-full h-auto" role="img" aria-label="パスカルの原理">
        {/* U-tube fluid */}
        <path d="M 110 75 L 110 190 L 530 190 L 530 95 L 430 95 L 430 145 L 170 145 L 170 75 Z" fill="#f59e0b" fillOpacity="0.22" stroke="#f59e0b" strokeWidth="2" />
        {/* Small piston */}
        <rect x="112" y="60" width="56" height="16" fill="#9ca3af" />
        <line x1="140" y1="22" x2="140" y2="56" stroke="#ef4444" strokeWidth="3" />
        <polygon points="140,60 134,48 146,48" fill="#ef4444" />
        <text x="140" y="16" textAnchor="middle" fill="#fca5a5" fontSize="13" fontWeight="700">小さい力 F₁ = 100N</text>
        <text x="140" y="106" textAnchor="middle" fill="#fbbf24" fontSize="11.5" fontWeight="700">断面積 A₁</text>
        <text x="140" y="122" textAnchor="middle" fill="#d1d5db" fontSize="11">10 cm²</text>

        {/* Big piston */}
        <rect x="432" y="80" width="96" height="16" fill="#9ca3af" />
        <line x1="480" y1="76" x2="480" y2="32" stroke="#10b981" strokeWidth="4" />
        <polygon points="480,26 472,40 488,40" fill="#10b981" />
        <text x="480" y="18" textAnchor="middle" fill="#6ee7b7" fontSize="13.5" fontWeight="700">大きい力 F₂ = 1,000N（10倍！）</text>
        <text x="480" y="124" textAnchor="middle" fill="#fbbf24" fontSize="11.5" fontWeight="700">断面積 A₂ = 100 cm²</text>

        {/* Pressure note */}
        <text x="300" y="172" textAnchor="middle" fill="#fcd34d" fontSize="13" fontWeight="700">
          密閉流体内の圧力 P は全方向に等しい：P = F₁/A₁ = F₂/A₂
        </text>
        <text x="340" y="216" textAnchor="middle" fill="#9ca3af" fontSize="11.5">
          ※ 力が増える分、移動距離（ストローク）は面積に反比例して短くなる（エネルギー保存）
        </text>
      </svg>
    ),
  },

  "pneumatic-frl": {
    title: "空気圧システムと空気圧3点セット（FRL）",
    render: () => (
      <svg viewBox="0 0 760 190" className="w-full h-auto" role="img" aria-label="空気圧FRLユニットの流れ">
        {[
          { x: 14, w: 112, t: "コンプレッサ", s: "圧縮空気生成", c: "#6b7280" },
          { x: 148, w: 108, t: "F：フィルタ", s: "ゴミ・水滴除去", c: "#3b82f6" },
          { x: 274, w: 116, t: "R：レギュレータ", s: "圧力一定に調整", c: "#f59e0b" },
          { x: 408, w: 116, t: "L：ルブリケータ", s: "潤滑油を霧状供給", c: "#10b981" },
          { x: 546, w: 94, t: "方向制御弁", s: "流路切替", c: "#a855f7" },
          { x: 658, w: 90, t: "シリンダ", s: "直線運動", c: "#ea580c" },
        ].map((b, i, arr) => (
          <g key={b.t}>
            <rect x={b.x} y={56} width={b.w} height={74} rx={8} fill={b.c} fillOpacity={0.18} stroke={b.c} strokeWidth={1.8} />
            <text x={b.x + b.w / 2} y={86} textAnchor="middle" fill="#f3f4f6" fontSize="12" fontWeight="700">{b.t}</text>
            <text x={b.x + b.w / 2} y={108} textAnchor="middle" fill="#d1d5db" fontSize="10.5">{b.s}</text>
            {i < arr.length - 1 && (
              <line x1={b.x + b.w} y1={93} x2={arr[i + 1].x} y2={93} stroke="#fbbf24" strokeWidth="2" />
            )}
          </g>
        ))}
        {/* FRL bracket */}
        <rect x="140" y="22" width="392" height="122" rx="12" fill="none" stroke="#fbbf24" strokeDasharray="5 4" strokeWidth="1.5" />
        <text x="336" y="42" textAnchor="middle" fill="#fbbf24" fontSize="12.5" fontWeight="700">
          空気圧3点セット（F → R → L の順序が重要！）
        </text>
        <text x="380" y="172" textAnchor="middle" fill="#9ca3af" fontSize="11">
          ※ 無給油式シリンダの場合はL（ルブリケータ）を省く。ドレン抜きは日常点検の重要項目。
        </text>
      </svg>
    ),
  },

  "ladder-self-hold": {
    title: "シーケンス制御 ラダー図（A接点・B接点・自己保持回路）",
    render: () => (
      <svg viewBox="0 0 700 220" className="w-full h-auto" role="img" aria-label="ラダー図の自己保持回路">
        {/* Rails */}
        <line x1="60" y1="26" x2="60" y2="196" stroke="#f59e0b" strokeWidth="3" />
        <line x1="640" y1="26" x2="640" y2="196" stroke="#f59e0b" strokeWidth="3" />
        {/* Main rung */}
        <line x1="60" y1="74" x2="150" y2="74" stroke="#e5e7eb" strokeWidth="2" />
        {/* A contact PB1 */}
        <line x1="150" y1="58" x2="150" y2="90" stroke="#34d399" strokeWidth="2.5" />
        <line x1="176" y1="58" x2="176" y2="90" stroke="#34d399" strokeWidth="2.5" />
        <text x="163" y="46" textAnchor="middle" fill="#6ee7b7" fontSize="11.5" fontWeight="700">起動 PB1 (A接点)</text>

        <line x1="176" y1="74" x2="310" y2="74" stroke="#e5e7eb" strokeWidth="2" />
        {/* B contact PB2 */}
        <line x1="310" y1="58" x2="310" y2="90" stroke="#f87171" strokeWidth="2.5" />
        <line x1="336" y1="58" x2="336" y2="90" stroke="#f87171" strokeWidth="2.5" />
        <line x1="312" y1="88" x2="334" y2="60" stroke="#f87171" strokeWidth="2.2" />
        <text x="323" y="46" textAnchor="middle" fill="#fca5a5" fontSize="11.5" fontWeight="700">停止 PB2 (B接点)</text>

        <line x1="336" y1="74" x2="500" y2="74" stroke="#e5e7eb" strokeWidth="2" />
        {/* Coil MC */}
        <circle cx="524" cy="74" r="22" fill="#f59e0b" fillOpacity="0.18" stroke="#fbbf24" strokeWidth="2.2" />
        <text x="524" y="79" textAnchor="middle" fill="#fbbf24" fontSize="13" fontWeight="700">MC</text>
        <text x="524" y="44" textAnchor="middle" fill="#fbbf24" fontSize="11">コイル(出力)</text>
        <line x1="546" y1="74" x2="640" y2="74" stroke="#e5e7eb" strokeWidth="2" />

        {/* Self-holding branch */}
        <line x1="104" y1="74" x2="104" y2="146" stroke="#60a5fa" strokeWidth="2" />
        <line x1="104" y1="146" x2="150" y2="146" stroke="#60a5fa" strokeWidth="2" />
        <line x1="150" y1="130" x2="150" y2="162" stroke="#60a5fa" strokeWidth="2.5" />
        <line x1="176" y1="130" x2="176" y2="162" stroke="#60a5fa" strokeWidth="2.5" />
        <text x="163" y="182" textAnchor="middle" fill="#93c5fd" fontSize="11.5" fontWeight="700">MC (自己保持 A接点)</text>
        <line x1="176" y1="146" x2="230" y2="146" stroke="#60a5fa" strokeWidth="2" />
        <line x1="230" y1="146" x2="230" y2="74" stroke="#60a5fa" strokeWidth="2" />

        {/* Explanation */}
        <text x="440" y="142" fill="#d1d5db" fontSize="11.5">① PB1を押すとMCがON</text>
        <text x="440" y="162" fill="#d1d5db" fontSize="11.5">② MCのA接点が閉じ、PB1を離しても継続</text>
        <text x="440" y="182" fill="#d1d5db" fontSize="11.5">③ PB2（B接点）を押すと回路が切れ停止</text>
      </svg>
    ),
  },

  "third-angle-projection": {
    title: "機械製図：第三角法の配置（JIS基本）",
    render: () => (
      <svg viewBox="0 0 680 230" className="w-full h-auto" role="img" aria-label="第三角法の投影図配置">
        {/* Top view */}
        <rect x="190" y="20" width="120" height="72" rx="6" fill="#3b82f6" fillOpacity="0.16" stroke="#60a5fa" strokeWidth="1.8" />
        <text x="250" y="52" textAnchor="middle" fill="#93c5fd" fontSize="13" fontWeight="700">平面図</text>
        <text x="250" y="72" textAnchor="middle" fill="#d1d5db" fontSize="10.5">（上から見た図）</text>
        {/* Front view */}
        <rect x="190" y="118" width="120" height="82" rx="6" fill="#f59e0b" fillOpacity="0.22" stroke="#f59e0b" strokeWidth="2.2" />
        <text x="250" y="155" textAnchor="middle" fill="#fbbf24" fontSize="14" fontWeight="800">正面図</text>
        <text x="250" y="175" textAnchor="middle" fill="#e5e7eb" fontSize="10.5">（基準・主投影図）</text>
        {/* Left view */}
        <rect x="46" y="118" width="116" height="82" rx="6" fill="#1f2937" stroke="#9ca3af" strokeWidth="1.5" />
        <text x="104" y="155" textAnchor="middle" fill="#e5e7eb" fontSize="12.5" fontWeight="700">左側面図</text>
        <text x="104" y="174" textAnchor="middle" fill="#9ca3af" fontSize="10.5">（左から見た図）</text>
        {/* Right view */}
        <rect x="338" y="118" width="116" height="82" rx="6" fill="#10b981" fillOpacity="0.16" stroke="#10b981" strokeWidth="1.8" />
        <text x="396" y="155" textAnchor="middle" fill="#6ee7b7" fontSize="12.5" fontWeight="700">右側面図</text>
        <text x="396" y="174" textAnchor="middle" fill="#d1d5db" fontSize="10.5">（右から見た図）</text>
        {/* Symbol */}
        <rect x="486" y="42" width="170" height="140" rx="10" fill="#111827" stroke="#4b5563" />
        <text x="571" y="68" textAnchor="middle" fill="#fbbf24" fontSize="12" fontWeight="700">第三角法 記号</text>
        <polygon points="516,108 552,96 552,132 516,120" fill="none" stroke="#e5e7eb" strokeWidth="2" />
        <circle cx="604" cy="114" r="18" fill="none" stroke="#e5e7eb" strokeWidth="2" />
        <circle cx="604" cy="114" r="9" fill="none" stroke="#e5e7eb" strokeWidth="1.5" />
        <text x="571" y="160" textAnchor="middle" fill="#9ca3af" fontSize="10.5">見た側の位置にそのまま描く</text>
      </svg>
    ),
  },

  "maintenance-types": {
    title: "設備保全方式の体系（BM / TBM / CBM / CM / MP）",
    render: () => (
      <svg viewBox="0 0 760 240" className="w-full h-auto" role="img" aria-label="設備保全方式の体系図">
        <rect x="270" y="12" width="220" height="36" rx="8" fill="#f59e0b" fillOpacity="0.22" stroke="#f59e0b" strokeWidth="2" />
        <text x="380" y="35" textAnchor="middle" fill="#fbbf24" fontSize="14" fontWeight="800">生産保全（PM）の体系</text>
        {/* Connectors */}
        <line x1="380" y1="48" x2="380" y2="70" stroke="#9ca3af" strokeWidth="1.8" />
        <line x1="84" y1="70" x2="676" y2="70" stroke="#9ca3af" strokeWidth="1.8" />
        {[84, 232, 380, 528, 676].map((x) => (
          <line key={x} x1={x} y1="70" x2={x} y2="92" stroke="#9ca3af" strokeWidth="1.8" />
        ))}
        {/* Boxes */}
        {[
          { x: 16, abbr: "BM", name: "事後保全", desc: "故障してから\n修理する", note: "非重要設備向け", c: "#ef4444" },
          { x: 164, abbr: "TBM", name: "時間基準保全", desc: "一定周期で\n定期交換・整備", note: "予防保全(PM)", c: "#f59e0b" },
          { x: 312, abbr: "CBM", name: "状態基準保全", desc: "振動・温度等で\n予知して整備", note: "予知保全", c: "#3b82f6" },
          { x: 460, abbr: "CM", name: "改良保全", desc: "壊れにくいよう\n設備自体を改善", note: "再発防止の要", c: "#10b981" },
          { x: 608, abbr: "MP", name: "保全予防", desc: "設計段階で\n保全不要を狙う", note: "源流対策", c: "#a855f7" },
        ].map((m) => (
          <g key={m.abbr}>
            <rect x={m.x} y={92} width={136} height={134} rx={10} fill={m.c} fillOpacity={0.14} stroke={m.c} strokeWidth={1.8} />
            <text x={m.x + 68} y={118} textAnchor="middle" fill={m.c} fontSize="17" fontWeight="800">{m.abbr}</text>
            <text x={m.x + 68} y={138} textAnchor="middle" fill="#f3f4f6" fontSize="12.5" fontWeight="700">{m.name}</text>
            {m.desc.split("\n").map((l, li) => (
              <text key={li} x={m.x + 68} y={162 + li * 16} textAnchor="middle" fill="#d1d5db" fontSize="11">{l}</text>
            ))}
            <text x={m.x + 68} y={210} textAnchor="middle" fill={m.c} fontSize="10" fontWeight="700">{m.note}</text>
          </g>
        ))}
      </svg>
    ),
  },
};

export function LessonDiagram({ id, caption }: { id: DiagramId; caption?: string }) {
  const meta = DIAGRAMS[id];
  if (!meta) return null;

  return (
    <figure className="my-2 rounded-2xl border border-gray-800 bg-gray-900/90 p-4 sm:p-5 overflow-hidden">
      <div className="flex items-center justify-between gap-2 mb-3 pb-2 border-b border-gray-800">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-400">
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 5a1 1 0 011-1h14a1 1 0 011 1v2a1 1 0 01-1 1H5a1 1 0 01-1-1V5zM4 13a1 1 0 011-1h6a1 1 0 011 1v6a1 1 0 01-1 1H5a1 1 0 01-1-1v-6zM16 13a1 1 0 011-1h2a1 1 0 011 1v6a1 1 0 01-1 1h-2a1 1 0 01-1-1v-6z" />
          </svg>
          図解：{meta.title}
        </span>
      </div>
      <div className="lesson-diagram rounded-xl border border-gray-800 p-3 sm:p-4 overflow-x-auto">
        {meta.render()}
      </div>
      {caption && (
        <figcaption className="mt-2.5 text-xs text-gray-400 leading-relaxed">
          {caption}
        </figcaption>
      )}
    </figure>
  );
}
