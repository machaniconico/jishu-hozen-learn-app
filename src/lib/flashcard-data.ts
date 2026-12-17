import type { FlashcardItem } from "@/components/flashcard";
import type { CategoryId, Grade } from "@/lib/lessons-data";

/**
 * `id` は進捗（flashcardState）のキーなので、一度付けたら変えない。
 * 並び替え・追加・削除をしても既存カードの id は動かさず、新規カードには未使用の連番を振る。
 */
export interface FlashcardEntry extends FlashcardItem {
  category: CategoryId;
  grade: Grade | "共通";
}

export const FLASHCARDS: FlashcardEntry[] = [
  // 生産の基本
  { id: "fc-001", term: "TPM", reading: "ティーピーエム", definition: "Total Productive Maintenance（全員参加の生産保全）。経営層から現場まで全員参加でロスを撲滅するJIPM提唱の活動。", category: "seisan-kihon", grade: "共通" },
  { id: "fc-002", term: "JIPM", definition: "公益社団法人 日本プラントメンテナンス協会。TPMを提唱し、自主保全士検定を実施する団体。", category: "seisan-kihon", grade: "共通" },
  { id: "fc-003", term: "5S", definition: "整理（Seiri）・整頓（Seiton）・清掃（Seisou）・清潔（Seiketsu）・しつけ（Shitsuke）の頭文字。職場環境を整える基本活動。", category: "seisan-kihon", grade: "2" },
  { id: "fc-004", term: "整理", definition: "要るものと要らないものを区別し、要らないものを処分する。", category: "seisan-kihon", grade: "2" },
  { id: "fc-005", term: "整頓", definition: "要るものを使いやすい場所に置き、誰でもすぐ取り出せるようにする。", category: "seisan-kihon", grade: "2" },
  { id: "fc-006", term: "KYT", definition: "危険予知訓練（Kiken Yochi Training）。作業前に潜む危険を予知し、対策を立てる訓練。", category: "seisan-kihon", grade: "2" },
  { id: "fc-007", term: "ハインリッヒの法則", definition: "1件の重大災害の背後には、29件の軽傷事故、300件のヒヤリハットが存在するという経験則（1:29:300）。", category: "seisan-kihon", grade: "2" },
  { id: "fc-008", term: "ヒヤリハット", definition: "事故には至らなかったがヒヤリとした・ハッとした出来事。重大事故の予兆として記録・分析する。", category: "seisan-kihon", grade: "2" },
  { id: "fc-009", term: "指差呼称", reading: "ゆびさしこしょう", definition: "対象を指差し、声に出して確認する動作。エラー率を約1/6に低減できる。", category: "seisan-kihon", grade: "2" },
  { id: "fc-010", term: "QCD", definition: "Quality（品質）・Cost（コスト）・Delivery（納期）。製造業の競争力を決める3要素。", category: "seisan-kihon", grade: "2" },
  { id: "fc-011", term: "QCDSM", definition: "QCDに加えてSafety（安全）とMorale（士気）。SとMがQCDの土台となる考え方。", category: "seisan-kihon", grade: "共通" },
  { id: "fc-012", term: "タクトタイム", definition: "1個を作るのに必要な時間。1日の稼働時間 ÷ 1日の必要数。", category: "seisan-kihon", grade: "2" },
  { id: "fc-013", term: "3現主義", definition: "現場・現物・現実。机上ではなく実際の現場で実物を見て判断する考え方。", category: "seisan-kihon", grade: "共通" },
  { id: "fc-014", term: "TPM8本柱", definition: "個別改善・自主保全・計画保全・教育訓練・初期管理・品質保全・事務間接効率化・安全衛生環境の8つ。", category: "seisan-kihon", grade: "1" },
  { id: "fc-015", term: "MP設計", definition: "Maintenance Prevention。新設備の設計段階で保全性を組み込む活動。", category: "seisan-kihon", grade: "1" },
  { id: "fc-016", term: "リスクアセスメント", definition: "ハザードを洗い出し、重篤度×可能性でリスク評価し、対策の優先順位をつける手法。", category: "seisan-kihon", grade: "1" },
  { id: "fc-017", term: "本質安全", definition: "危険源そのものを取り除くこと。リスク低減で最優先される。", category: "seisan-kihon", grade: "1" },
  { id: "fc-018", term: "OPL", reading: "ワンポイントレッスン", definition: "One Point Lesson。A4・1枚にまとめた現場教育用の教材。1テーマに絞り10分以内で理解できる量にする。", category: "seisan-kihon", grade: "1" },
  { id: "fc-019", term: "LOTO", definition: "Lock Out / Tag Out。電源遮断と表示札・施錠による安全確保の手順。", category: "seisan-kihon", grade: "共通" },
  // ロスと効率化
  { id: "fc-020", term: "7大ロス", definition: "設備の効率を阻害するロス。故障・段取り・刃具交換・立上り・チョコ停・速度低下・不良の7つ。", category: "loss-efficiency", grade: "2" },
  { id: "fc-021", term: "チョコ停", definition: "数分以内の短時間停止や空転。回数が多いと積み上がって大きな損失になる。性能稼働率を低下させる。", category: "loss-efficiency", grade: "2" },
  { id: "fc-022", term: "OEE", definition: "Overall Equipment Effectiveness（設備総合効率）。時間稼働率 × 性能稼働率 × 良品率で計算。", category: "loss-efficiency", grade: "2" },
  { id: "fc-023", term: "時間稼働率", definition: "止まらずに動いていた割合。稼働時間 ÷ 負荷時間。故障・段取りロスの影響を受ける。", category: "loss-efficiency", grade: "2" },
  { id: "fc-024", term: "性能稼働率", definition: "本来のスピードで動いていた割合。チョコ停・速度低下ロスの影響を受ける。", category: "loss-efficiency", grade: "2" },
  { id: "fc-025", term: "良品率", definition: "作ったうち良品の割合。良品数 ÷ 生産数。不良・手直しロスの影響を受ける。", category: "loss-efficiency", grade: "2" },
  { id: "fc-026", term: "人の5大ロス", definition: "管理・動作・編成・自動化置換・測定調整。人の効率を阻害するロス。", category: "loss-efficiency", grade: "2" },
  { id: "fc-027", term: "原単位3大ロス", definition: "歩留り（材料）・エネルギー・型治工具。製品1個あたりの消費を悪化させるロス。", category: "loss-efficiency", grade: "2" },
  { id: "fc-028", term: "16大ロス", definition: "設備7 + 人5 + 原単位3 + 計画停止1 = 合計16のロス。TPMで扱うすべてのロスを統合。", category: "loss-efficiency", grade: "1" },
  { id: "fc-029", term: "TEEP", definition: "Total Effective Equipment Performance。設備稼働率 × OEE。暦時間ベースの真の効率。", category: "loss-efficiency", grade: "1" },
  { id: "fc-030", term: "ボトルネック", definition: "ライン全体の生産性を律速している最も遅い工程。改善効果を最大化できる箇所。", category: "loss-efficiency", grade: "1" },
  // 自主保全
  { id: "fc-031", term: "自主保全", definition: "「自分の設備は自分で守る」を合言葉に、現場オペレーターが日常保全を主体的に行う活動。", category: "jishu-hozen", grade: "共通" },
  { id: "fc-032", term: "計画保全", definition: "保全部門が行う計画的な点検・修理。専門技術が必要な分解整備など。", category: "jishu-hozen", grade: "共通" },
  { id: "fc-033", term: "自主保全7ステップ", definition: "1.初期清掃 → 2.発生源対策 → 3.仮基準 → 4.総点検 → 5.自主点検 → 6.標準化 → 7.自主管理の徹底", category: "jishu-hozen", grade: "2" },
  { id: "fc-034", term: "初期清掃", definition: "自主保全第1ステップ。徹底清掃を通じて隠れた異常（油漏れ・緩み・摩耗）を発見する。", category: "jishu-hozen", grade: "2" },
  { id: "fc-035", term: "赤札", definition: "初期清掃で発見した不具合箇所に貼る札。修理・対策・復元が必要な箇所を見える化する。", category: "jishu-hozen", grade: "2" },
  { id: "fc-036", term: "強制劣化", definition: "汚れの放置・給油不足・締め忘れ・誤操作など人為的原因による劣化。基本条件を守れば防げる。", category: "jishu-hozen", grade: "2" },
  { id: "fc-037", term: "自然劣化", definition: "経年による摩耗・疲労など物理的に避けられない劣化。計画的に交換・修理する。", category: "jishu-hozen", grade: "2" },
  { id: "fc-038", term: "基本条件", definition: "清掃・点検・給油・増締めの4つ。設備の劣化を防ぐ基本活動。", category: "jishu-hozen", grade: "2" },
  { id: "fc-039", term: "ファブ", definition: "Fuguai（不具合）の意。設備や工程の小さな問題のこと。", category: "jishu-hozen", grade: "2" },
  { id: "fc-040", term: "あるべき姿", definition: "設備や工程の理想的な状態。「あるがまま」（現状）との差を測ることで改善が始まる。", category: "jishu-hozen", grade: "共通" },
  // 改善・解析
  { id: "fc-041", term: "なぜなぜ分析", definition: "「なぜ？」を繰り返し問いかけて真因にたどり着く分析手法。トヨタ生産方式で有名。", category: "kaizen-kaiseki", grade: "2" },
  { id: "fc-042", term: "QC七つ道具", definition: "パレート図・特性要因図・ヒストグラム・散布図・管理図・チェックシート・グラフ。", category: "kaizen-kaiseki", grade: "2" },
  { id: "fc-043", term: "パレート図", definition: "原因を発生頻度の多い順に並べた棒グラフ + 累積折れ線。重点指向の象徴的ツール。", category: "kaizen-kaiseki", grade: "2" },
  { id: "fc-044", term: "特性要因図", definition: "フィッシュボーン図とも。結果（特性）に対する原因を4M（人・機械・材料・方法）で整理。", category: "kaizen-kaiseki", grade: "2" },
  { id: "fc-045", term: "4M", definition: "Man（人）・Machine（機械）・Material（材料）・Method（方法）。要因分析の基本フレーム。", category: "kaizen-kaiseki", grade: "共通" },
  { id: "fc-046", term: "PDCA", definition: "Plan（計画）→ Do（実行）→ Check（評価）→ Act（改善）。改善活動の基本サイクル。", category: "kaizen-kaiseki", grade: "2" },
  { id: "fc-047", term: "PM分析", definition: "Phenomenon-Mechanism分析。物理現象から科学的に追究する手法。慢性ロス・微欠陥に有効。", category: "kaizen-kaiseki", grade: "1" },
  { id: "fc-048", term: "IE手法", definition: "Industrial Engineering。動作分析・時間分析・稼働分析など、人の作業を最適化する手法体系。", category: "kaizen-kaiseki", grade: "1" },
  { id: "fc-049", term: "ワークサンプリング", definition: "ランダムな時刻に観察し、稼働状態の割合を統計的に求めるIE手法。", category: "kaizen-kaiseki", grade: "1" },
  { id: "fc-050", term: "ポカヨケ", definition: "ヒューマンエラーを物理的に不可能にする仕組み。ミスを未然に防ぐ。", category: "kaizen-kaiseki", grade: "共通" },
  // 設備保全
  { id: "fc-051", term: "ベアリング", definition: "回転軸を支える機械要素。転がり軸受（ボール・ローラ）と滑り軸受がある。給油が重要。", category: "setsubi-hozen", grade: "2" },
  { id: "fc-052", term: "合いマーク", definition: "ボルトとナットにまたがって引く線。ずれの有無で緩みを判定する。", category: "setsubi-hozen", grade: "2" },
  { id: "fc-053", term: "ISO VG", definition: "潤滑油の粘度等級（Viscosity Grade）。数字が大きいほど粘度が高い。VG32・VG46・VG68など。", category: "setsubi-hozen", grade: "2" },
  { id: "fc-054", term: "グリース", definition: "潤滑油に増ちょう剤を混ぜた半固体。漏れにくく長期使用可能だが熱に弱い。「ちょう度」で硬さを表す。", category: "setsubi-hozen", grade: "2" },
  { id: "fc-055", term: "ちょう度", definition: "グリースの硬さを表す指標。数値が小さいほど硬い。", category: "setsubi-hozen", grade: "2" },
  { id: "fc-056", term: "メガー", definition: "絶縁抵抗計。電気回路の絶縁の良否を測定する計器。", category: "setsubi-hozen", grade: "2" },
  { id: "fc-057", term: "三相モータ", definition: "工場の主力動力源。Y結線・Δ結線で起動方式を変えられる。", category: "setsubi-hozen", grade: "2" },
  { id: "fc-058", term: "MTBF", definition: "Mean Time Between Failures。平均故障間隔。高いほど信頼性が高い。", category: "setsubi-hozen", grade: "1" },
  { id: "fc-059", term: "MTTR", definition: "Mean Time To Repair。平均修理時間。短いほど保全性が高い。", category: "setsubi-hozen", grade: "1" },
  { id: "fc-060", term: "稼働率", definition: "Availability = MTBF / (MTBF + MTTR)。設備が稼働できる時間の割合。", category: "setsubi-hozen", grade: "1" },
  { id: "fc-061", term: "バスタブ曲線", definition: "初期故障期 → 偶発故障期 → 摩耗故障期と推移する故障率の曲線。浴槽の形に似ている。", category: "setsubi-hozen", grade: "1" },
  { id: "fc-062", term: "CBM", definition: "Condition Based Maintenance（状態基準保全）。設備状態を計測し、必要な時だけ保全する方式。", category: "setsubi-hozen", grade: "1" },
  { id: "fc-063", term: "PLC", definition: "Programmable Logic Controller。リレー回路をプログラムで実現する制御装置。", category: "setsubi-hozen", grade: "1" },
  { id: "fc-064", term: "サーモグラフィ", definition: "赤外線で温度分布を可視化する計測装置。電気設備や軸受の異常発熱を発見できる。", category: "setsubi-hozen", grade: "1" },

  // === 書籍品質 拡充用語（+86語 → 計150語） ===
  // 生産の基本
  { id: "fc-065", term: "3定（定品・定位・定量）", definition: "整頓の基本原則。「何を（定品）」「どこに（定位）」「いくつ（定量）」置くかを明確に決めること。", category: "seisan-kihon", grade: "2" },
  { id: "fc-066", term: "赤札作戦", definition: "整理の実践手法。要・不要を判断し、不要または保留品に赤札を貼って期限内に処分・移設する活動。", category: "seisan-kihon", grade: "2" },
  { id: "fc-067", term: "清潔（4S）", definition: "整理・整頓・清掃（3S）のきれいな状態を維持し続けるための標準化・仕組みづくり。", category: "seisan-kihon", grade: "2" },
  { id: "fc-068", term: "しつけ（5S）", definition: "決められたルールや標準を全員が当たり前に守れるよう習慣づけること。", category: "seisan-kihon", grade: "2" },
  { id: "fc-069", term: "3M（ムダ・ムラ・ムリ）", definition: "生産性を阻害する3大要因。ムリ（負荷過大）・ムラ（ばらつき）がムダ（非付加価値）を生む。", category: "seisan-kihon", grade: "2" },
  { id: "fc-070", term: "7つのムダ", definition: "つくりすぎ・手待ち・運搬・加工そのもの・在庫・動作・不良をつくるムダの7種。最悪は「つくりすぎのムダ」。", category: "seisan-kihon", grade: "2" },
  { id: "fc-071", term: "SDCAサイクル", definition: "Standardize（標準化）→Do→Check→Act。日常の維持管理サイクルで、PDCAの成果を定着させる歯止め。", category: "seisan-kihon", grade: "2" },
  { id: "fc-072", term: "標準作業の3要素", definition: "タクトタイム・作業順序・標準手持ちの3つ。人の動きを中心とした効率的な作業組み合わせの基準。", category: "seisan-kihon", grade: "2" },
  { id: "fc-073", term: "作業標準", definition: "品質・安全・原価を守るための作業手順や加工条件を定めたルール書（作業標準書・SOP）。", category: "seisan-kihon", grade: "2" },
  { id: "fc-074", term: "3R（環境保全）", definition: "Reduce（発生抑制）→Reuse（再使用）→Recycle（再生利用）の優先順位で廃棄物を減らす原則。", category: "seisan-kihon", grade: "2" },
  { id: "fc-075", term: "不安全状態", definition: "安全カバー欠如・床の油汚れ・配線露出など、設備や環境側に潜む災害の原因。", category: "seisan-kihon", grade: "2" },
  { id: "fc-076", term: "不安全行動", definition: "保護具未着用・安全装置無効化・運転中清掃など、作業者の行動に起因する災害の原因。", category: "seisan-kihon", grade: "2" },
  { id: "fc-077", term: "PQCDSME", definition: "生産性(P)・品質(Q)・原価(C)・納期(D)・安全(S)・士気(M)・環境(E)の生産管理7大指標。", category: "seisan-kihon", grade: "共通" },
  { id: "fc-078", term: "OSHMS", reading: "オッシュムス", definition: "労働安全衛生マネジメントシステム（国際規格 ISO 45001）。PDCAで継続的に安全水準を高める組織的仕組み。", category: "seisan-kihon", grade: "1" },
  { id: "fc-079", term: "残留リスク", definition: "本質安全・工学的対策を講じてもなお残るリスク。警告表示・教育・保護具等で管理する。", category: "seisan-kihon", grade: "1" },
  { id: "fc-080", term: "重複小集団活動", definition: "上位階層のメンバーが下位階層のリーダーを兼ね、トップ方針と現場活動を連結させるTPMの職制一体型小集団。", category: "seisan-kihon", grade: "1" },
  { id: "fc-081", term: "スキルマップ", definition: "メンバーごとの技能・保全レベルの習得状況を一覧化した力量管理表。多能工化やOJT計画に活用。", category: "seisan-kihon", grade: "1" },
  { id: "fc-082", term: "変化点管理", definition: "新人投入・材料ロット変更・修理後などの4M変化を事前把握し、初品検査強化等で不良・事故を未然防止する管理。", category: "seisan-kihon", grade: "1" },
  { id: "fc-083", term: "シングル段取り（SMED）", definition: "内段取りを外段取りへ移すこと等で、段取り替え時間を10分未満（1桁分）に短縮する改善手法。", category: "seisan-kihon", grade: "1" },
  { id: "fc-084", term: "工程能力指数（Cp / Cpk）", definition: "規格幅に対する工程のばらつき度合い。一般に Cp・Cpk ≧ 1.33 で工程能力十分と判断する。", category: "seisan-kihon", grade: "1" },
  { id: "fc-085", term: "ジャストインタイム（JIT）", definition: "必要なものを、必要なときに、必要な量だけ生産・運搬するトヨタ生産方式の柱の一つ。", category: "seisan-kihon", grade: "1" },
  { id: "fc-086", term: "自働化（ニンベン付）", definition: "異常を検知したら設備が自ら停止し、不良品の連続生産や設備破損を防ぐ仕組み（人機分離の土台）。", category: "seisan-kihon", grade: "1" },
  { id: "fc-087", term: "TPM展開の12ステップ", definition: "導入宣言（Step1）→準備→キックオフ（Step6）→実施→完全実施（Step12）に至るTPM推進の標準ロードマップ。", category: "seisan-kihon", grade: "1" },

  // ロスと効率化
  { id: "fc-088", term: "暦時間", definition: "1日24時間×日数など、カレンダー上の全時間。TEEPの分母となる。", category: "loss-efficiency", grade: "2" },
  { id: "fc-089", term: "負荷時間", definition: "暦時間から計画停止（休日・朝礼・計画保全等）を除いた操業予定時間。OEEの分母。", category: "loss-efficiency", grade: "2" },
  { id: "fc-090", term: "稼働時間", definition: "負荷時間から故障・段取りなどの停止ロスを差し引いた時間。", category: "loss-efficiency", grade: "2" },
  { id: "fc-091", term: "正味稼働時間", definition: "稼働時間からチョコ停・空転・速度低下などの性能ロスを差し引いた時間。", category: "loss-efficiency", grade: "2" },
  { id: "fc-092", term: "価値稼働時間", definition: "正味稼働時間から不良・手直しロスを差し引いた、良品のみを生み出した正味の時間。", category: "loss-efficiency", grade: "2" },
  { id: "fc-093", term: "速度低下ロス", definition: "設備の設計速度（基準サイクルタイム）より落として運転することで発生する性能ロス。", category: "loss-efficiency", grade: "2" },
  { id: "fc-094", term: "立上りロス", definition: "生産開始時・段取り後・定期修理後に条件が安定するまでに生じる歩留り低下・調整ロス。", category: "loss-efficiency", grade: "2" },
  { id: "fc-095", term: "SDロス（計画停止ロス）", definition: "定期修理や法定点検など計画的に設備を止めるロス。設備の7大ロスに加えると設備の8大ロスになる。", category: "loss-efficiency", grade: "1" },
  { id: "fc-096", term: "可動率", reading: "べっきどうりつ", definition: "使いたいときに設備が正常に動く割合。受注量に左右される稼働率とは異なり、100%を目指す保全指標。", category: "loss-efficiency", grade: "1" },
  { id: "fc-097", term: "速度稼働率", definition: "基準サイクルタイム ÷ 実際サイクルタイム。性能稼働率を構成する2指標の1つ。", category: "loss-efficiency", grade: "1" },
  { id: "fc-098", term: "正味稼働率", definition: "(実際サイクルタイム × 加工数) ÷ 稼働時間。チョコ停・空転の影響を捉える指標。", category: "loss-efficiency", grade: "1" },
  { id: "fc-099", term: "ライン編成効率", definition: "各工程時間の合計 ÷（工程数 × ボトルネック工程時間）× 100。ラインのバランス度合いを示す。", category: "loss-efficiency", grade: "1" },
  { id: "fc-100", term: "バランスロス率", definition: "100% − ライン編成効率。工程間の作業時間差によって生じる手待ちロスの割合。", category: "loss-efficiency", grade: "1" },
  { id: "fc-101", term: "ライフサイクルコスト（LCC）", definition: "設備の企画・設計・購入から運転・保全・故障ロス・廃棄までに要する生涯総コスト。", category: "loss-efficiency", grade: "1" },
  { id: "fc-102", term: "故障度数率", definition: "負荷時間あたりの故障発生件数（頻度）。故障の起きやすさを示す指標。", category: "loss-efficiency", grade: "1" },
  { id: "fc-103", term: "故障強度率", definition: "故障停止時間 ÷ 負荷時間 × 100。故障による時間損失の重さを示す指標。", category: "loss-efficiency", grade: "1" },
  { id: "fc-104", term: "ロス・コストマトリクス", definition: "各ロスが製造原価のどこにいくら影響しているかを金額で可視化し、重点改善テーマを選ぶ手法。", category: "loss-efficiency", grade: "1" },
  { id: "fc-105", term: "TOC（制約条件の理論）", definition: "システム全体のスループットは最も弱い工程（ボトルネック）で決まるという理論。ボトルネック集中改善が原則。", category: "loss-efficiency", grade: "1" },

  // 自主保全
  { id: "fc-106", term: "自主保全士の4つの能力", definition: "①異常発見能力 ②処置・回復能力 ③条件設定能力 ④維持管理能力の4段階。", category: "jishu-hozen", grade: "共通" },
  { id: "fc-107", term: "清掃は点検なり", definition: "清掃を単なる掃除とせず、五感で設備に触れながら微欠陥・異常を発見する点検行為と位置づけるTPMの要諦。", category: "jishu-hozen", grade: "2" },
  { id: "fc-108", term: "白エフ（自主エフ）", definition: "初期清掃で発見した不具合のうち、増締めや簡易調整など自職場のオペレーターで処置できるものに貼る札。", category: "jishu-hozen", grade: "2" },
  { id: "fc-109", term: "赤エフ（保全エフ）", definition: "専門技能や安全資格が必要な修理・部品交換など、保全部門へ対応を依頼する不具合に貼る札。", category: "jishu-hozen", grade: "2" },
  { id: "fc-110", term: "給油の5適", definition: "適油・適量・適所・適時・適法の5原則。給油管理と誤給油防止の基本。", category: "jishu-hozen", grade: "2" },
  { id: "fc-111", term: "目で見る管理", definition: "合いマーク・グリーンゾーン・油面線・透明カバー等で正常と異常が一目でわかる状態にする管理。", category: "jishu-hozen", grade: "2" },
  { id: "fc-112", term: "グリーンゾーン表示", definition: "圧力計・温度計などの正常範囲を緑テープで示し、針の逸脱を瞬時に判別できるようにする見える化。", category: "jishu-hozen", grade: "2" },
  { id: "fc-113", term: "サーモラベル（示温材）", definition: "設定温度に達すると変色するシール。軸受や電気端子部の異常発熱履歴を巡回点検で一目で確認できる。", category: "jishu-hozen", grade: "2" },
  { id: "fc-114", term: "局所カバー", definition: "第2ステップの発生源対策で、設備全体を大きく囲わず発生源に近づけて小さく囲う飛散防止改善。", category: "jishu-hozen", grade: "1" },
  { id: "fc-115", term: "発生源・困難箇所対策", definition: "自主保全第2ステップ。汚れや漏れの発生源を断ち、清掃・給油・点検が困難な箇所を改善して時間短縮する。", category: "jishu-hozen", grade: "2" },
  { id: "fc-116", term: "自主保全仮基準", definition: "自主保全第3ステップ。清掃・給油・点検の箇所・方法・周期・時間を暫定ルール化して運用する基準書。", category: "jishu-hozen", grade: "2" },
  { id: "fc-117", term: "総点検", definition: "自主保全第4ステップ。締結・潤滑・空油圧・駆動・電気などの要素技術を学び、設備を系統別に総点検する。", category: "jishu-hozen", grade: "1" },
  { id: "fc-118", term: "自主点検", definition: "自主保全第5ステップ。仮基準と総点検基準を統合し、計画保全との点検役割分担を明確にして本基準化する。", category: "jishu-hozen", grade: "1" },
  { id: "fc-119", term: "ステップ診断・認定", definition: "自己診断→上位診断→トップ診断の順で達成度を確認し、承認と気づきを得て次ステップへ進む仕組み。", category: "jishu-hozen", grade: "1" },
  { id: "fc-120", term: "活動板（TPMボード）", definition: "方針・KPI推移・エフ消化率・OPL・改善事例を現場掲示し、小集団活動の進捗を共有するボード。", category: "jishu-hozen", grade: "共通" },
  { id: "fc-121", term: "不具合マップ", definition: "設備イラスト上にエフ（不具合）の発生位置をプロットし、弱点部位の集中を可視化するツール。", category: "jishu-hozen", grade: "1" },
  { id: "fc-122", term: "水平展開（横展開）", definition: "ある設備・職場で得た改善成果やトラブル教訓を、類似設備や他ラインへ広げて未然防止すること。", category: "jishu-hozen", grade: "共通" },
  { id: "fc-123", term: "MP情報", definition: "現場の故障・清掃困難・点検困難などの知見を次期新設備の設計へフィードバックする保全予防情報。", category: "jishu-hozen", grade: "1" },

  // 改善・解析
  { id: "fc-124", term: "QCストーリー", definition: "テーマ選定→現状把握→計画→要因解析→対策→効果確認→標準化→反省の8ステップで進める改善手順。", category: "kaizen-kaiseki", grade: "2" },
  { id: "fc-125", term: "ECRSの原則", definition: "Eliminate（排除）→Combine（結合）→Rearrange（交換）→Simplify（簡素化）の順で考える改善の4原則。", category: "kaizen-kaiseki", grade: "2" },
  { id: "fc-126", term: "ブレーンストーミング4原則", definition: "批判厳禁・自由奔放・量を求める（質より量）・結合改善（便乗歓迎）のアイデア発想法。", category: "kaizen-kaiseki", grade: "2" },
  { id: "fc-127", term: "ヒストグラム", definition: "データのばらつき分布を柱状グラフで表すQCツール。二山型・離れ小島型・絶壁型などの異常波形から原因を探る。", category: "kaizen-kaiseki", grade: "2" },
  { id: "fc-128", term: "散布図", definition: "2つの変数（例：温度と不良率）を縦横軸にプロットし、正の相関・負の相関・無相関を調べるQCツール。", category: "kaizen-kaiseki", grade: "2" },
  { id: "fc-129", term: "管理図", definition: "時系列データに中心線(CL)と管理限界線(UCL/LCL)を引き、点の逸脱や「連」「傾向」から工程異常を検知する図。", category: "kaizen-kaiseki", grade: "2" },
  { id: "fc-130", term: "層別", definition: "機械別・作業者別・材料ロット別など共通の特徴ごとにデータを分け、ばらつきの原因を浮かび上がらせる手法。", category: "kaizen-kaiseki", grade: "2" },
  { id: "fc-131", term: "新QC七つ道具（N7）", definition: "親和図・連関図・系統図・マトリクス図・アローダイアグラム・PDPC・マトリクスデータ解析の7手法。", category: "kaizen-kaiseki", grade: "1" },
  { id: "fc-132", term: "アローダイアグラム（PERT）", definition: "作業順序と所要日数を矢線図で表し、全体工期を左右するクリティカルパスを管理する日程計画手法。", category: "kaizen-kaiseki", grade: "1" },
  { id: "fc-133", term: "PDPC法", definition: "過程決定計画図。計画実行中に起こりうる想定外トラブルを予測し、事前に回避策を組み込む手法。", category: "kaizen-kaiseki", grade: "1" },
  { id: "fc-134", term: "マトリクスデータ解析法", definition: "新QC七つ道具の中で唯一「数値データ」を多変量解析する手法。", category: "kaizen-kaiseki", grade: "1" },
  { id: "fc-135", term: "QAマトリクス", definition: "不良モードと製造工程の発生・流出をマトリクスで関連づけ、不良を生まない設備条件（Qポイント）を特定するツール。", category: "kaizen-kaiseki", grade: "1" },
  { id: "fc-136", term: "FMEA", definition: "故障モード影響解析。部品故障からシステムへの影響を辿るボトムアップ解析。RPN＝S×O×Dで優先順位づけ。", category: "kaizen-kaiseki", grade: "1" },
  { id: "fc-137", term: "FTA", definition: "故障の木解析。重大事故（頂上事象）からAND/ORゲートで原因を掘り下げるトップダウン解析。", category: "kaizen-kaiseki", grade: "1" },
  { id: "fc-138", term: "標準時間（IE）", definition: "標準時間 ＝ 正味時間 ＋ 余裕時間（外掛け法：正味時間 × (1＋余裕率)）。作業能率や計画の基準。", category: "kaizen-kaiseki", grade: "1" },
  { id: "fc-139", term: "動作経済の原則", definition: "両手同時対称動作・動作距離短縮・治具活用など、作業者の疲労を減らし能率を高めるIEの原則。", category: "kaizen-kaiseki", grade: "1" },
  { id: "fc-140", term: "からくり改善", definition: "電力や高価な制御を使わず、重力・てこ・カム・ばね等の物理機構だけで省力化するローコスト改善。", category: "kaizen-kaiseki", grade: "1" },

  // 設備保全の基礎
  { id: "fc-141", term: "パスカルの原理", definition: "密閉流体の一部に加えた圧力は、流体のすべての部分に同じ強さで伝わる原理（P = F/A）。油圧増力の基本。", category: "setsubi-hozen", grade: "2" },
  { id: "fc-142", term: "空気圧3点セット（FRL）", definition: "フィルタ(F)→レギュレータ(R)→ルブリケータ(L)の順に配管し、清浄・定圧・潤滑された圧縮空気を供給するユニット。", category: "setsubi-hozen", grade: "2" },
  { id: "fc-143", term: "リリーフ弁（安全弁）", definition: "油圧回路の最高圧力を設定し、過負荷時に作動油をタンクへ逃がして機器破損を防ぐ圧力制御弁。", category: "setsubi-hozen", grade: "2" },
  { id: "fc-144", term: "ダブルナット", definition: "2個のナットで緩みを防ぐ締結法。薄ナットと厚ナットを使う場合は「先に薄ナット、後から厚ナット」を締める。", category: "setsubi-hozen", grade: "2" },
  { id: "fc-145", term: "第三角法", definition: "JIS機械製図の標準投影法。正面図を基準に、見た方向と同じ側（上＝平面図、右＝右側面図）に配置する。", category: "setsubi-hozen", grade: "2" },
  { id: "fc-146", term: "ラチェットストップ", definition: "マイクロメータで測定力を一定に保つ定圧装置。2〜3回空転させて測定する。", category: "setsubi-hozen", grade: "2" },
  { id: "fc-147", term: "ダイヤルゲージ", definition: "スピンドルの微小な変位を拡大表示する比較測定器。回転軸の振れ・平行度・芯出し測定に使用。", category: "setsubi-hozen", grade: "2" },
  { id: "fc-148", term: "白濁（潤滑油の劣化）", definition: "潤滑油に水分が混入して乳化・白濁する現象。油膜切れや錆の原因となるため水侵入対策と全量交換が必要。", category: "setsubi-hozen", grade: "2" },
  { id: "fc-149", term: "BM / TBM / CBM / CM / MP", definition: "BM事後保全・TBM時間基準保全・CBM状態基準(予知)保全・CM改良保全・MP保全予防の5大保全方式。", category: "setsubi-hozen", grade: "1" },
  { id: "fc-150", term: "MTTF", definition: "Mean Time To Failure（平均故障時間）。電球やヒューズなど修理せず交換する非修理系アイテムの寿命指標。", category: "setsubi-hozen", grade: "1" },
  { id: "fc-151", term: "フェールセーフ", definition: "故障・断線・停電などの異常が発生した際に、必ず安全側（停止など）へ働く設計思想。非常停止のB接点など。", category: "setsubi-hozen", grade: "1" },
  { id: "fc-152", term: "フールプルーフ", definition: "人が誤操作やうっかりミスをしても危険や不良につながらない設計（ポカヨケと同義）。", category: "setsubi-hozen", grade: "共通" },
  { id: "fc-153", term: "同期速度（三相誘導電動機）", definition: "回転磁界の回転速度 Ns = 120 × 周波数f ÷ 極数P [min⁻¹]。50Hz・4極で1,500rpm、60Hz・4極で1,800rpm。", category: "setsubi-hozen", grade: "1" },
  { id: "fc-154", term: "サーマルリレー", definition: "バイメタルの熱変形により電動機の過負荷（過電流）焼損を防止する保護機器。短絡保護はMCCBが担う。", category: "setsubi-hozen", grade: "1" },
  { id: "fc-155", term: "インバータ（VVVF）", definition: "周波数と電圧を変えて誘導電動機の回転数を制御する装置。ファン・ポンプでは電力∝回転数の3乗で省エネ効果大。", category: "setsubi-hozen", grade: "1" },
  { id: "fc-156", term: "自己保持回路", definition: "起動ボタン（A接点）を離してもコイル自身のA接点で通電を維持し、停止ボタン（B接点）で解除する基本シーケンス回路。", category: "setsubi-hozen", grade: "1" },
  { id: "fc-157", term: "インターロック回路", definition: "正転と逆転の同時ON防止や、安全扉開放時の起動禁止など、危険な同時動作・誤順序を禁止する安全回路。", category: "setsubi-hozen", grade: "1" },
  { id: "fc-158", term: "フェログラフィ", definition: "潤滑油中の摩耗鉄粉を磁力で分離・顕微鏡観察し、軸受や歯車の摩耗形態・進行度を診断するCBM技術。", category: "setsubi-hozen", grade: "1" },
  { id: "fc-159", term: "振動加速度（軸受診断）", definition: "高周波帯域に感度が高く、ころがり軸受の初期傷や歯車の噛合い異常を最も早期に捉えられる振動パラメータ。", category: "setsubi-hozen", grade: "1" },
];

export function getFlashcardsByCategory(category: CategoryId): FlashcardEntry[] {
  return FLASHCARDS.filter((f) => f.category === category);
}

export function getFlashcardsByGrade(grade: Grade): FlashcardEntry[] {
  return FLASHCARDS.filter((f) => f.grade === grade || f.grade === "共通");
}

/** カード id → 級。getDueFlashcards の級フィルタ（「共通」は 1 級・2 級の両方に含める）に使う */
export const FLASHCARD_GRADE_MAP: Record<string, Grade | "共通"> = Object.fromEntries(
  FLASHCARDS.map((f) => [f.id, f.grade])
);

const FLASHCARD_BY_ID = new Map(FLASHCARDS.map((f) => [f.id, f]));

export function getFlashcardById(id: string): FlashcardEntry | undefined {
  return FLASHCARD_BY_ID.get(id);
}

/** 期限到来キューを科目で絞る（"all" はそのまま）。「今日の点検」の枚数とリンク先の抽出を同じ規則にそろえる */
export function filterDueByCategory<T extends { id: string }>(queue: T[], category: CategoryId | "all"): T[] {
  // "all" でも未知 ID は除外する（存在するカードだけを数える）
  return queue.filter((q) => {
    const card = getFlashcardById(q.id);
    return card !== undefined && (category === "all" || card.category === category);
  });
}

/** 「期限到来のカードで点検する」リンク。現在の級・科目をクエリで渡し、遷移先の絞り込みを一致させる */
export function flashcardDueHref(grade: Grade | "all", category: CategoryId | "all" = "all"): string {
  const params = new URLSearchParams({ mode: "due", grade });
  if (category !== "all") params.set("category", category);
  return `/flashcards?${params.toString()}`;
}
