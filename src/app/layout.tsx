import type { Metadata, Viewport } from "next";
import { BIZ_UDPGothic, Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Navigation } from "@/components/navigation";
import { ThemeProvider } from "@/components/theme-provider";
import { SwRegister } from "@/components/sw-register";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const bizUdpGothic = BIZ_UDPGothic({
  variable: "--font-biz-udpgothic",
  weight: ["400", "700"],
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "自主保全士 1級・2級 検定対策テキスト＆問題集 | 自主保全士 Learn",
  description:
    "自主保全士検定 1級・2級の対策サイト（非公式）。図解テキスト全62講・解説付き問題バンク600問超・試験範囲準拠 オリジナル予想模試6回分・タイマー付き模試・計算ドリル・実技記述37事例・赤シート暗記・弱点復習。",
  keywords: [
    "自主保全士",
    "自主保全士1級",
    "自主保全士2級",
    "自主保全士 テキスト",
    "自主保全士 問題集",
    "自主保全士 模擬試験",
    "TPM",
    "JIPM",
    "設備保全",
    "プラントメンテナンス",
  ],
  manifest: "/manifest.json",
  icons: {
    icon: [{ url: "/icon.svg", type: "image/svg+xml" }],
    apple: [{ url: "/icon.svg" }],
  },
  appleWebApp: {
    capable: true,
    title: "自主保全士",
    statusBarStyle: "black-translucent",
  },
};

export const viewport: Viewport = {
  themeColor: "#f59e0b",
  viewportFit: "cover",
};

// 初回描画前に保存テーマを適用して FOUC を防ぐ（未設定はダークのまま）
const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem("jishu-hozen-theme");if(t==="light"||t==="dark"){var c=document.documentElement.classList;c.remove("dark","light");c.add(t);}if(localStorage.getItem("jishu-hozen-progress"))document.documentElement.setAttribute("data-returning","");}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="ja"
      className={`${geistSans.variable} ${geistMono.variable} ${bizUdpGothic.variable} h-full antialiased dark`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col bg-surface text-ink transition-colors">
        <ThemeProvider>
          <SwRegister />
          <Navigation />
          <main className="flex-1">{children}</main>
          <footer className="border-t border-line py-6 px-4 text-center text-xs text-muted">
            <p>
              自主保全士検定対策アプリ © 2026 ·
              <span className="ml-2">非公式の独立した学習サイト（受験前に JIPM 公式情報をご確認ください）</span>
            </p>
          </footer>
        </ThemeProvider>
      </body>
    </html>
  );
}
