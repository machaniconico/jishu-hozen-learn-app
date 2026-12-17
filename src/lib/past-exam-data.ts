import type { Grade } from "@/lib/lessons-data";

export interface OfficialExamMeta {
  id: string;
  grade: Grade;
  setIndex: 1 | 2 | 3;
  title: string;
  subtitle: string;
  description: string;
}

export function officialExamId(grade: Grade, setIndex: 1 | 2 | 3): string {
  return `g${grade}-official-${setIndex}`;
}

export const OFFICIAL_EXAMS: readonly OfficialExamMeta[] = [
  {
    id: officialExamId("2", 1),
    grade: "2",
    setIndex: 1,
    title: "2級 予想模擬試験 第1回",
    subtitle: "基礎〜標準バランス構成",
    description: "5科目から各10問（計50問）を均等出題。2級合格に必須の基礎知識と計算力を総合チェックします。",
  },
  {
    id: officialExamId("2", 2),
    grade: "2",
    setIndex: 2,
    title: "2級 予想模擬試験 第2回",
    subtitle: "実戦力強化セット",
    description: "第1回と重複ゼロの完全別問題50問。設備保全・自主保全・改善解析のひっかけ対策に最適です。",
  },
  {
    id: officialExamId("2", 3),
    grade: "2",
    setIndex: 3,
    title: "2級 予想模擬試験 第3回",
    subtitle: "直前総仕上げセット",
    description: "第1・2回と重複ゼロの50問。計測・図面・油空圧・OEE計算まで総仕上げできる直前模試。",
  },
  {
    id: officialExamId("1", 1),
    grade: "1",
    setIndex: 1,
    title: "1級 予想模擬試験 第1回",
    subtitle: "リーダー基礎〜応用",
    description: "5科目から各10問（計50問）。TPM8本柱・16大ロス・ステップ展開・PM分析・設備診断を網羅。",
  },
  {
    id: officialExamId("1", 2),
    grade: "1",
    setIndex: 2,
    title: "1級 予想模擬試験 第2回",
    subtitle: "解析・計算重視セット",
    description: "第1回と重複ゼロの50問。MTBF/MTTR・TEEP・編成効率・FMEA/FTA・信頼性ブロック図を徹底演習。",
  },
  {
    id: officialExamId("1", 3),
    grade: "1",
    setIndex: 3,
    title: "1級 予想模擬試験 第3回",
    subtitle: "本試験直前ファイナル",
    description: "第1・2回と重複ゼロの50問。新QC七つ道具・電動機/インバータ・LOTO・精密診断まで総チェック。",
  },
];

export function getOfficialExam(id: string): OfficialExamMeta | null {
  return OFFICIAL_EXAMS.find((exam) => exam.id === id) ?? null;
}

export function getOfficialExams(grade?: Grade): OfficialExamMeta[] {
  return OFFICIAL_EXAMS.filter((exam) => grade === undefined || exam.grade === grade);
}
