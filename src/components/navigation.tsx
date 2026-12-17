"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { ThemeToggle } from "@/components/theme-toggle";
import { SearchModal } from "@/components/search-modal";
import {
  BookIcon,
  ChartIcon,
  ChevronDownIcon,
  CloseIcon,
  MenuIcon,
  PencilIcon,
  SearchIcon,
  TodayIcon,
  WrenchIcon,
} from "@/components/icons";
import { notifyProgressChange, useTargetGrade } from "@/lib/client-state";
import { setTargetGrade } from "@/lib/progress";
import { CATEGORIES, type Grade } from "@/lib/lessons-data";

interface NavItem {
  href: string;
  label: string;
}

const PRACTICE_ITEMS: NavItem[] = [
  { href: "/exam", label: "本番モード（学科模試）" },
  { href: "/past-exam", label: "予想模擬試験（全6回）" },
  { href: "/quiz", label: "一問一答・ランダムクイズ" },
  { href: "/calc-drill", label: "計算ドリル" },
  { href: "/practical", label: "実技（記述）対策" },
  { href: "/review", label: "今日の点検・復習" },
];

const RESOURCE_ITEMS: NavItem[] = [
  { href: "/glossary", label: "用語集" },
  { href: "/flashcards", label: "フラッシュカード" },
  { href: "/cheatsheet", label: "直前まとめ" },
  { href: "/syllabus", label: "出題範囲" },
];

function textItems(grade: Grade): NavItem[][] {
  const other: Grade = grade === "2" ? "1" : "2";
  return [
    [
      { href: `/grade/${grade}`, label: `${grade}級テキスト目次` },
      ...CATEGORIES.map((c) => ({ href: `/learn/${grade}/${c.id}`, label: c.name })),
    ],
    RESOURCE_ITEMS,
    [{ href: `/grade/${other}`, label: `${other}級テキスト目次` }],
  ];
}

type Section = "today" | "text" | "practice" | "record";

const SECTION_PATHS: Record<Exclude<Section, "today">, string[]> = {
  text: ["/grade", "/learn", "/glossary", "/flashcards", "/cheatsheet", "/syllabus"],
  practice: ["/exam", "/past-exam", "/quiz", "/calc-drill", "/practical", "/review"],
  record: ["/dashboard"],
};

function sectionOf(pathname: string): Section | null {
  if (pathname === "/") return "today";
  const entry = Object.entries(SECTION_PATHS).find(([, paths]) =>
    paths.some((p) => pathname === p || pathname.startsWith(`${p}/`))
  );
  return (entry?.[0] as Section | undefined) ?? null;
}

const topClass = (active: boolean) =>
  `inline-flex min-h-11 items-center gap-1 px-3 rounded-lg text-sm font-bold whitespace-nowrap ${
    active ? "bg-primary/15 text-ink" : "text-muted hover:text-ink hover:bg-raised"
  }`;

const itemClass = (active: boolean) =>
  `flex min-h-11 items-center px-3 text-sm ${
    active ? "bg-primary/15 text-ink font-bold" : "text-ink hover:bg-raised"
  }`;

function Dropdown({
  label,
  active,
  groups,
  pathname,
}: {
  label: string;
  active: boolean;
  groups: NavItem[][];
  pathname: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      buttonRef.current?.focus();
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div
      ref={ref}
      className="relative"
      onBlur={(e) => {
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={panelId}
        className={topClass(active)}
      >
        {label}
        <ChevronDownIcon className={`w-3.5 h-3.5 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      <div
        id={panelId}
        hidden={!open}
        className="absolute top-full left-0 mt-1 min-w-[15rem] max-h-[calc(100vh-var(--header-h)-1rem)] overflow-y-auto rounded-lg border border-line bg-panel py-1 shadow-xl z-50"
      >
        {groups.map((items, i) => (
          <ul key={i} className={i > 0 ? "border-t border-line mt-1 pt-1" : undefined}>
            {items.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={() => setOpen(false)}
                  aria-current={pathname === item.href ? "page" : undefined}
                  className={itemClass(pathname === item.href)}
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        ))}
      </div>
    </div>
  );
}

function GradeSwitcher({ target }: { target: Grade | null }) {
  const pick = (grade: Grade) => {
    if (!setTargetGrade(grade).ok) {
      window.alert("受験級を保存できませんでした。ブラウザの保存設定を確認してください。");
      return;
    }
    notifyProgressChange();
  };
  return (
    <div role="group" aria-label="受験級" className="flex shrink-0 rounded-lg border border-line overflow-hidden">
      {(["2", "1"] as Grade[]).map((g) => (
        <button
          key={g}
          type="button"
          onClick={() => pick(g)}
          aria-pressed={target === g}
          className={`min-h-11 min-w-11 px-2 text-sm font-bold tabular-nums ${
            target === g ? "bg-primary text-on-primary" : "text-muted hover:text-ink hover:bg-raised"
          }`}
        >
          {g}級
        </button>
      ))}
    </div>
  );
}

export function Navigation() {
  const pathname = usePathname();
  const target = useTargetGrade();
  const grade: Grade = target ?? "2";
  const section = sectionOf(pathname);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // デスクトップ幅（md 以上）になったらモバイルメニューを閉じる。
  // md:hidden で見えなくなっても開いたままだと、ショートカット抑止の印が残ってしまうため
  useEffect(() => {
    const mql = window.matchMedia("(min-width: 768px)");
    const onChange = (e: MediaQueryListEvent) => {
      if (e.matches) setMobileOpen(false);
    };
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, []);

  // 画面遷移したらメニューを閉じる（effect を使わず描画中に調整する）
  const [menuPath, setMenuPath] = useState(pathname);
  if (menuPath !== pathname) {
    setMenuPath(pathname);
    setMobileOpen(false);
  }

  const tabs = [
    { id: "today", href: "/", label: "今日", Icon: TodayIcon },
    { id: "text", href: `/grade/${grade}`, label: "テキスト", Icon: BookIcon },
    { id: "practice", href: "/exam", label: "演習", Icon: PencilIcon },
    { id: "record", href: "/dashboard", label: "記録", Icon: ChartIcon },
  ] as const;

  const menuGroups = [
    { title: "テキスト", items: textItems(grade).flat() },
    { title: "演習", items: PRACTICE_ITEMS },
    { title: "記録", items: [{ href: "/dashboard", label: "学習ダッシュボード" }] },
  ];

  return (
    <>
      <header className="sticky top-0 z-50 h-[var(--header-h)] pt-[env(safe-area-inset-top)] bg-panel border-b border-line">
        <div className="max-w-7xl mx-auto h-full px-2 sm:px-6 lg:px-8 flex items-center gap-1">
          <Link href="/" className="flex min-h-11 items-center gap-1.5 font-bold text-sm sm:text-base text-ink shrink-0">
            <WrenchIcon className="w-5 h-5 text-primary" />
            <span className="sr-only min-[360px]:not-sr-only">自主保全士</span>
          </Link>

          <nav aria-label="メイン" className="hidden md:flex items-center gap-1 ml-3">
            <Link href="/" className={topClass(section === "today")} aria-current={section === "today" ? "page" : undefined}>
              今日
            </Link>
            <Dropdown label="テキスト" active={section === "text"} groups={textItems(grade)} pathname={pathname} />
            <Dropdown label="演習" active={section === "practice"} groups={[PRACTICE_ITEMS]} pathname={pathname} />
            <Link href="/dashboard" className={topClass(section === "record")} aria-current={section === "record" ? "page" : undefined}>
              記録
            </Link>
          </nav>

          <div className="ml-auto flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 px-2 rounded-lg text-sm text-muted hover:text-ink hover:bg-raised"
              aria-label="テキスト・用語を検索"
              aria-keyshortcuts="Control+K Meta+K"
            >
              <SearchIcon />
              <span className="hidden lg:inline">検索</span>
              <kbd className="hidden lg:inline px-1.5 py-0.5 text-xs rounded border border-line">⌘K</kbd>
            </button>
            <GradeSwitcher target={target} />
            <ThemeToggle />
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              className="md:hidden inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-muted hover:text-ink hover:bg-raised"
              aria-label={mobileOpen ? "メニューを閉じる" : "メニューを開く"}
              aria-expanded={mobileOpen}
              aria-controls="mobile-menu"
            >
              {mobileOpen ? <CloseIcon /> : <MenuIcon />}
            </button>
          </div>
        </div>
      </header>

      {/* ヘッダーの高さを固定するため、メニューは別レイヤーに出す */}
      <div
        id="mobile-menu"
        hidden={!mobileOpen}
        data-shortcut-blocker={mobileOpen ? "true" : undefined}
        className="md:hidden fixed inset-x-0 top-[var(--header-h)] bottom-[calc(var(--tabbar-h)+env(safe-area-inset-bottom))] z-40 overflow-y-auto bg-panel px-3 py-3 space-y-4"
      >
        {menuGroups.map((group) => (
          <div key={group.title}>
            <p className="px-3 text-xs font-semibold text-muted mb-1">{group.title}</p>
            <ul>
              {group.items.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    aria-current={pathname === item.href ? "page" : undefined}
                    className={`${itemClass(pathname === item.href)} rounded-lg`}
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <nav
        aria-label="下部タブ"
        className="app-tabbar md:hidden print:hidden fixed inset-x-0 bottom-0 z-40 border-t border-line bg-panel pb-[env(safe-area-inset-bottom)]"
      >
        <ul className="grid grid-cols-4 h-[var(--tabbar-h)]">
          {tabs.map(({ id, href, label, Icon }) => (
            <li key={id} className="h-full">
              <Link
                href={href}
                onClick={() => setMobileOpen(false)}
                aria-current={section === id ? "page" : undefined}
                className={`flex h-full flex-col items-center justify-center gap-0.5 text-xs font-bold border-t-2 ${
                  section === id ? "border-primary text-primary" : "border-transparent text-muted"
                }`}
              >
                <Icon />
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <SearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
    </>
  );
}
