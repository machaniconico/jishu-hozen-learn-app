/**
 * 問題バンク ⇔ 講義の対応表。
 *
 * 解決順: ① 問題文の例外ルール → ② topic 対応表 → ③ 講義タイトル/見出し/keyPoints との
 * スコア照合 → ④ 同級・同科目の第1講。どの段階でも同じ級・同じ科目の講義だけを返す。
 *
 * ③④ は対応表にない topic（今後追加される問題）のための保険。
 */
import type { BankQuestion } from "@/lib/exam-types";
import { ALL_LESSONS, type Lesson } from "@/lib/lessons-data";
import { QUESTION_BANK } from "@/lib/question-bank";

type MappableQuestion = Pick<
  BankQuestion,
  "id" | "grade" | "category" | "topic" | "question" | "explanation"
>;

interface ScopeRules {
  /** [講義id, 問題文パターン, 対象 topic（省略時は全 topic）]。先に一致したものを採用。 */
  overrides?: readonly (readonly [string, RegExp, (readonly string[])?])[];
  /** 講義id → その講義に割り当てる topic */
  topics: Record<string, readonly string[]>;
}

const RULES: Record<`${Lesson["grade"]}/${Lesson["category"]}`, ScopeRules> = {
  "2/seisan-kihon": {
    overrides: [
      ["hyojun-sagyou", /タクトタイム|ならして生産/],
      ["g2-muda-mura-muri", /ECRS/],
    ],
    topics: {
      "tpm-overview": ["TPM", "3現主義", "小集団活動", "5W1H", "報連相"],
      "5s": ["5S"],
      "anzen-eisei": ["安全衛生"],
      qcd: ["QCD", "品質", "原価", "納期"],
      "hyojun-sagyou": ["標準作業"],
      "g2-muda-mura-muri": ["3ム", "7つのムダ", "ムダ", "ジャストインタイム", "かんばん"],
      "g2-pdca-sdca": ["PDCA", "SDCA", "改善提案"],
      "g2-kankyo-3r": ["環境"],
    },
  },
  "2/loss-efficiency": {
    overrides: [
      ["g2-chokotei-speed-loss", /基準速度/],
      // OEE のうち数値を与える計算問題は演習講へ
      ["g2-oee-calc-drill", /時間稼働率\s*\d|負荷時間が?\s*\d/, ["OEE"]],
    ],
    topics: {
      "7-losses": ["7大ロス", "ロスコスト", "改善アプローチ"],
      oee: ["OEE", "可動率", "稼働率"],
      "hito-loss": ["労働効率5大ロス", "ボトルネック", "タクトタイム"],
      "genntani-loss": ["原単位3大ロス", "歩留り"],
      "g2-time-hierarchy": ["時間構造", "TEEP"],
      "g2-chokotei-speed-loss": ["チョコ停", "速度低下ロス"],
      "g2-oee-calc-drill": ["時間稼働率", "性能稼働率", "良品率"],
    },
  },
  "2/jishu-hozen": {
    topics: {
      "what-is-jishu-hozen": [
        "自主保全の4能力",
        "自主保全士の能力",
        "自主保全の定義",
        "自主保全の目的",
        "あるべき姿",
        "小集団活動",
        "活動板",
      ],
      "7-steps": ["7ステップ", "発生源対策", "仮基準作成", "総点検", "ステップ診断", "なぜなぜ分析"],
      "step1-cleaning": [
        "初期清掃・エフ付け",
        "初期清掃・安全",
        "エフ付け",
        "微欠陥",
        "不具合の連鎖",
        "清掃は点検なり",
        "五感点検",
        "復元と是正",
      ],
      "basic-conditions": ["基本条件", "基本条件と劣化", "強制劣化", "自然劣化"],
      "g2-visual-control": ["目で見る管理"],
      "g2-lubrication-5teki": ["給油の5適", "給油", "給油管理"],
      "g2-opl": ["OPL"],
    },
  },
  "2/kaizen-kaiseki": {
    overrides: [["pdca", /歯止め.*しないと/]],
    topics: {
      "naze-naze": ["なぜなぜ分析", "PM分析", "なぜなぜ分析とPM分析"],
      "qc-7-tools": ["QC七つ道具", "新QC七つ道具"],
      "g2-qc-story": ["改善ステップ", "5W1H"],
      "g2-pokayoke-ecrs": ["ECRS", "ポカヨケ", "IE"],
      "g2-brainstorming": ["ブレーンストーミング"],
    },
  },
  "2/setsubi-hozen": {
    overrides: [
      ["g2-bearings", /ころがり軸受/, ["機械要素"]],
      ["g2-bolt-tightening", /ねじ|座金|ダブルナット|締付けトルク/, ["機械要素"]],
      ["denki-kiso", /クランプメータ|電流を測定できる/],
      ["denki-kiso", /施錠/, ["安全"]],
    ],
    topics: {
      // 保全方式・信頼性は専門の講がないため第1講
      "kikai-yousou": ["機械要素", "配管・バルブ", "保全方式", "信頼性", "安全"],
      "g2-bolt-tightening": ["ねじ・締結", "手工具"],
      junkatu: ["潤滑"],
      "denki-kiso": ["電気", "電気測定"],
      "g2-bearings": ["設備診断"],
      "g2-pneumatics": ["空気圧"],
      "g2-hydraulics": ["油圧"],
      "g2-measurement-drawing": ["計測器", "図面の見方", "はめあい", "測定", "図面・材料"],
    },
  },
  "1/seisan-kihon": {
    overrides: [
      ["g1-tpm-12steps", /12ステップ|展開ステップ|表彰するJIPM|推進体制/],
      ["g1-oshms", /OSHMS|労働安全衛生マネジメント|安全衛生の方針|3管理/],
    ],
    topics: {
      "tpm-8-pillars": [
        "TPM8本柱",
        "TPM",
        "ロスツリー",
        "5S",
        "5S応用",
        "小集団活動",
        "QCD",
        "原価",
        "原価管理",
        "納期",
        "品質",
        "品質管理",
        "生産方式",
        "リードタイム",
        "ムダ",
        "改善提案",
        "環境",
        "環境管理",
        "段取り改善",
        "変化点管理",
      ],
      "risk-assessment": ["リスクアセスメント", "安全・LOTO", "安全衛生"],
      "opl-training": ["教育訓練", "人材育成", "標準作業", "標準化"],
      "g1-tpm-12steps": ["TPM展開12ステップ", "方針管理"],
      "g1-oshms": ["OSHMS"],
    },
  },
  "1/loss-efficiency": {
    topics: {
      "16-losses": [
        "16大ロス",
        "ロス・コストマトリクス",
        "ロスコスト",
        "慢性ロスと突発ロス",
        "歩留り",
        "原単位",
        "原単位3大ロス",
        "エネルギー原単位",
        "段取り・立上りロス",
        "人のロス",
      ],
      "teep-bottleneck": [
        "TEEP",
        "ボトルネック",
        "OEE",
        "OEE応用",
        "性能稼働率",
        "性能稼働率分解",
        "直列ラインのOEE",
        "設備効率評価",
        "改善アプローチ",
      ],
      "g1-availability-mtbf": [
        "MTBF/MTTR",
        "MTBF/MTTF",
        "信頼性指標",
        "信頼性・稼働率",
        "可動率",
        "可動率と稼働率",
        "故障強度率",
        "故障強度率・度数率",
        "保全性向上",
      ],
      "g1-lcc": ["LCC", "LCC・MP設計", "経済性評価"],
      "g1-line-balance": ["ライン編成効率", "編成効率", "多台持ち・少人化"],
    },
  },
  "1/jishu-hozen": {
    overrides: [
      ["step4-5", /第[45]ステップ/, ["ステップ展開", "7ステップ", "計画保全との連携"]],
      ["g1-step6-7", /第[67]ステップ/, ["ステップ展開", "7ステップ"]],
      ["step2-3", /ステップ1〜3|第[123]ステップ|初期清掃/, ["ステップ展開", "7ステップ"]],
    ],
    topics: {
      "step2-3": [
        "発生源・困難箇所対策",
        "仮基準の運用",
        "発生源対策",
        "困難箇所対策",
        "給油の集中化",
        "不具合マップ",
        "清掃・点検の道具",
        "初期清掃の本質",
        "なぜなぜ分析",
      ],
      "step4-5": [
        "総点検",
        "総点検の要素科目",
        "総点検の進め方",
        "目で見る管理応用",
        "異常処置フロー",
        "自主保全と人材育成",
        "OPL",
        "OPLの水平展開",
        "点検チェックシート",
        "保全カレンダー",
        "教育・人材育成",
        "五感点検と測定",
      ],
      "g1-step6-7": [
        "自主管理の徹底",
        "標準化",
        "活動の定着",
        "自主保全士の能力",
        "目で見る管理",
        "給油",
        "改善・MTBF",
        "あるべき姿",
        "設備の清潔維持",
        "モデル設備展開",
      ],
      "g1-step-diagnosis": [
        "ステップ診断",
        "7ステップ",
        "自主保全のKPI",
        "活動の見える化",
        "自主保全の定着",
      ],
      "g1-maintenance-roles": [
        "役割分担",
        "品質保全との連携",
        "計画保全との連携",
        "赤エフ管理",
        "MP情報のフィードバック",
        "強制劣化",
        "強制劣化の5大要因",
        "復元と是正",
      ],
    },
  },
  "1/kaizen-kaiseki": {
    topics: {
      "pm-analysis": [
        "PM分析",
        "PM分析の適用",
        "PM分析と4M",
        "なぜなぜ分析",
        "なぜなぜの管理",
        "改善の進め方",
      ],
      "ie-methods": [
        "IE・標準時間",
        "IE・ワークサンプリング",
        "IE・工程分析",
        "IE・動作経済の原則",
        "IEの定量手法",
        "PTS法",
        "ECRS・からくり改善",
        "改善効果の測定",
      ],
      "g1-fmea-fta": ["FMEA", "FMEA・RPN", "FTA", "FMEAとFTA", "未然防止と再発防止"],
      "g1-reliability-block": [
        "信頼性ブロック図",
        "信頼性解析",
        "信頼性指標",
        "バスタブ曲線",
        "ワイブル解析",
      ],
      "g1-new-qc-7-tools": [
        "新QC七つ道具",
        "QC七つ道具",
        "管理図の異常判定",
        "散布図・相関",
        "層別",
        "品質保全・QAマトリクス",
        "課題達成型QCストーリー",
        "実験計画法・タグチメソッド",
        "源流対策",
        "改善ステップ",
      ],
    },
  },
  "1/setsubi-hozen": {
    overrides: [
      [
        "g1-vibration-thermo",
        /振動診断|振動速度|振動を測る|打音と振動|フェログラフィ|サーモグラフィ|摩耗粒子|鉄分濃度|清浄度|ミスアライメント|芯出し|フレッチング/,
      ],
      ["plc-sequence", /インタロック|ラダー図|タイマ|近接スイッチ|自己保持|リレーシーケンス/],
      ["g1-motor-inverter-safety", /絶縁劣化/],
      ["g1-maintenance-types", /ライフサイクルコスト/],
      ["g1-reliability-engineering", /トップ事象/],
    ],
    topics: {
      // 油圧以下は専門の講がないため第1講
      shindan: ["設備診断", "油圧", "空気圧", "機械要素", "潤滑", "測定", "図面・材料"],
      "plc-sequence": ["シーケンス制御"],
      "g1-maintenance-types": ["保全方式"],
      "g1-vibration-thermo": ["振動診断", "温度診断", "潤滑油診断"],
      "g1-reliability-engineering": ["信頼性", "バスタブ曲線"],
      "g1-motor-inverter-safety": [
        "三相誘導電動機",
        "インバータ省エネ",
        "電気安全・インバータ",
        "保護機器",
        "安全",
        "電気",
      ],
    },
  },
};

const LESSON_BY_ID = new Map(ALL_LESSONS.map((l) => [l.id, l]));

/** 漢字・カタカナ・英数字の2文字以上の連なりを検索語にする。 */
function terms(text: string): string[] {
  return [...new Set(text.match(/[A-Za-z0-9]{2,}|[ァ-ヶー]{2,}|[一-龠々]{2,}/g) ?? [])];
}

function matchByScore(q: MappableQuestion, candidates: Lesson[]): Lesson | null {
  const topicTerms = terms(q.topic ?? "");
  const bodyTerms = terms(`${q.question} ${q.explanation}`);
  let best: Lesson | null = null;
  let bestScore = 3; // これ以下は偶然の一致とみなして第1講に任せる

  for (const lesson of candidates) {
    const headings = lesson.sections.map((s) => s.heading ?? "").join(" ");
    const keyPoints = (lesson.keyPoints ?? []).join(" ");
    const weigh = (term: string) =>
      (lesson.title.includes(term) ? 4 : 0) +
      (headings.includes(term) ? 2 : 0) +
      (keyPoints.includes(term) ? 1 : 0);
    const score =
      topicTerms.reduce((sum, t) => sum + weigh(t) * 3, 0) +
      bodyTerms.reduce((sum, t) => sum + weigh(t), 0);
    if (score > bestScore) {
      best = lesson;
      bestScore = score;
    }
  }
  return best;
}

export function getLessonForQuestion(q: MappableQuestion): Lesson | null {
  const candidates = ALL_LESSONS.filter(
    (l) => l.grade === q.grade && l.category === q.category
  ).sort((a, b) => a.order - b.order);
  if (candidates.length === 0) return null;

  const rules = RULES[`${q.grade}/${q.category}`];
  const topic = q.topic ?? "";
  const lessonId =
    rules?.overrides?.find(
      ([, pattern, topics]) => (!topics || topics.includes(topic)) && pattern.test(q.question)
    )?.[0] ??
    Object.entries(rules?.topics ?? {}).find(([, topics]) => topics.includes(topic))?.[0];

  const mapped = lessonId ? candidates.find((l) => l.id === lessonId) : undefined;
  return mapped ?? matchByScore(q, candidates) ?? candidates[0];
}

export function getLessonById(lessonId: string): Lesson | null {
  return LESSON_BY_ID.get(lessonId) ?? null;
}

export function getLessonHref(lesson: Pick<Lesson, "grade" | "category" | "id">): string {
  return `/learn/${lesson.grade}/${lesson.category}/${lesson.id}`;
}

let questionIndex: Map<string, BankQuestion[]> | null = null;

function getQuestionIndex(): Map<string, BankQuestion[]> {
  if (questionIndex) return questionIndex;
  const index = new Map<string, BankQuestion[]>();
  for (const q of QUESTION_BANK) {
    const lesson = getLessonForQuestion(q);
    if (!lesson) continue;
    const list = index.get(lesson.id);
    if (list) list.push(q);
    else index.set(lesson.id, [q]);
  }
  questionIndex = index;
  return index;
}

/** 逆引き。戻り値は呼び出し側で並べ替えてよいコピー。 */
export function getQuestionsForLesson(lessonId: string): BankQuestion[] {
  return [...(getQuestionIndex().get(lessonId) ?? [])];
}

export function getQuestionCountForLesson(lessonId: string): number {
  return getQuestionIndex().get(lessonId)?.length ?? 0;
}
