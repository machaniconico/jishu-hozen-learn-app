import type { CategoryId } from "@/lib/lessons-data";

/** 装飾用の線アイコン。意味は必ず隣のテキストか aria-label で伝える。 */
function Icon({ className = "w-5 h-5", children }: { className?: string; children: React.ReactNode }) {
  return (
    <svg
      className={`shrink-0 ${className}`}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  );
}

type Props = { className?: string };

export const TodayIcon = (p: Props) => (
  <Icon {...p}><rect x="3.5" y="5" width="17" height="15.5" rx="2" /><path d="M8 3v4M16 3v4M3.5 10h17M9 15l2 2 4-4" /></Icon>
);
export const BookIcon = (p: Props) => (
  <Icon {...p}><path d="M12 6.5C10 5 7 4.5 3.5 5v13.5C7 18 10 18.5 12 20c2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5zM12 6.5V20" /></Icon>
);
export const PencilIcon = (p: Props) => (
  <Icon {...p}><path d="M4 20l1-4.5L16.5 4a2.1 2.1 0 013 3L8 18.5 4 20zM14 6.500l3.500 3.500" /></Icon>
);
export const ChartIcon = (p: Props) => (
  <Icon {...p}><path d="M4 4v16h16M8 16v-4M12.500 16V8M17 16v-6" /></Icon>
);
export const SearchIcon = (p: Props) => (
  <Icon {...p}><circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5L21 21" /></Icon>
);
export const MenuIcon = (p: Props) => (
  <Icon {...p}><path d="M4 6h16M4 12h16M4 18h16" /></Icon>
);
export const CloseIcon = (p: Props) => (
  <Icon {...p}><path d="M6 6l12 12M18 6L6 18" /></Icon>
);
export const FlagIcon = (p: Props) => (
  <Icon {...p}><path d="M5 21V4M5 4.500h12l-2.500 4 2.500 4H5" /></Icon>
);
/** エフ付け／エフ取りの荷札 */
export const TagIcon = (p: Props) => (
  <Icon {...p}><path d="M4 4h8l8 8-8 8-8-8V4z" /><circle cx="8.5" cy="8.5" r="1.3" /></Icon>
);
export const ClockIcon = (p: Props) => (
  <Icon {...p}><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></Icon>
);
export const GridIcon = (p: Props) => (
  <Icon {...p}><path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z" /></Icon>
);
export const ChevronLeftIcon = (p: Props) => <Icon {...p}><path d="M14.500 5l-7 7 7 7" /></Icon>;
export const ChevronRightIcon = (p: Props) => <Icon {...p}><path d="M9.500 5l7 7-7 7" /></Icon>;
export const ChevronDownIcon = (p: Props) => <Icon {...p}><path d="M5 9l7 7 7-7" /></Icon>;
export const CheckIcon = (p: Props) => <Icon {...p}><path d="M5 12.500l4.500 4.500L19 7.500" /></Icon>;
export const BoltIcon = (p: Props) => <Icon {...p}><path d="M13 3L5 13.500h6L10.500 21 19 10.500h-6L13 3z" /></Icon>;
export const CalculatorIcon = (p: Props) => (
  <Icon {...p}><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M8.500 7h7M8.500 12h.01M12 12h.01M15.500 12h.01M8.500 16.500h.01M12 16.500h.01M15.500 16.500h.01" /></Icon>
);
export const WrenchIcon = (p: Props) => (
  <Icon {...p}><path d="M14.500 6a4.500 4.500 0 00-5.800 5.800L3.500 17a2.100 2.100 0 003 3l5.200-5.200A4.500 4.500 0 0017.500 9l-2.800 2.500-2.200-2.200L15 6.500a4.500 4.500 0 00-.5-.5z" /></Icon>
);
export const CardsIcon = (p: Props) => (
  <Icon {...p}><rect x="3.5" y="7" width="13" height="13" rx="2" /><path d="M7.500 4h11a2 2 0 012 2v11" /></Icon>
);
export const DocumentIcon = (p: Props) => (
  <Icon {...p}><path d="M6 3h8l4 4v14H6V3zM14 3v4h4M9 12h6M9 16h6" /></Icon>
);
export const PrinterIcon = (p: Props) => (
  <Icon {...p}><path d="M7 8V3.500h10V8M7 17H4V8h16v9h-3M7 14h10v6.500H7V14z" /></Icon>
);
export const EyeOffIcon = (p: Props) => (
  <Icon {...p}><path d="M3 3l18 18M10 5.200A10 10 0 0121 12a12 12 0 01-2.200 3M6.500 6.800A12.500 12.500 0 003 12c2 4.500 5.500 7 9 7a9 9 0 003.500-.7M9.900 10a3 3 0 004.100 4.100" /></Icon>
);
export const BookmarkIcon = (p: Props) => <Icon {...p}><path d="M6 3.500h12v17l-6-4-6 4v-17z" /></Icon>;
export const AlertIcon = (p: Props) => (
  <Icon {...p}><path d="M12 4l9 16H3l9-16zM12 10v4M12 17h.01" /></Icon>
);

const CATEGORY_PATHS: Record<CategoryId, React.ReactNode> = {
  // 生産の基本: 工場
  "seisan-kihon": <path d="M3.500 20.500v-10l5.500 3.500v-3.500l5.500 3.500V4h4l2 16.500h-17zM7 17h2M12 17h2" />,
  // ロスと効率: 下向き推移
  "loss-efficiency": <path d="M4 5v15h16M7 9l4 4 3-2 5 5M19 12v4h-4" />,
  // 自主保全: 点検チェック
  "jishu-hozen": <><rect x="5" y="4.500" width="14" height="16.500" rx="2" /><path d="M9 3h6v3H9zM8.500 13l2.500 2.500 4.500-4.500" /></>,
  // 改善・解析: 虫眼鏡
  "kaizen-kaiseki": <><circle cx="10.500" cy="10.500" r="6.500" /><path d="M15.500 15.500L21 21M8 12v-2M10.500 12V8M13 12v-3" /></>,
  // 設備保全: 歯車
  "setsubi-hozen": <><circle cx="12" cy="12" r="3" /><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.600 5.600l2.100 2.100M16.300 16.300l2.100 2.100M18.400 5.600l-2.100 2.100M7.700 16.300l-2.100 2.100" /></>,
};

export function CategoryIcon({ id, className }: { id: CategoryId; className?: string }) {
  return <Icon className={className}>{CATEGORY_PATHS[id]}</Icon>;
}
