// ESLint v9 flat config。Next.js 公式の core-web-vitals + TypeScript ルールを適用する。
import coreWebVitals from "eslint-config-next/core-web-vitals";
import typescript from "eslint-config-next/typescript";

const config = [
  {
    ignores: [".next/**", "out/**", "node_modules/**", "next-env.d.ts", ".omc/**"],
  },
  ...coreWebVitals,
  ...typescript,
];

export default config;
