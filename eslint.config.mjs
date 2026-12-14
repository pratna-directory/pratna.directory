import nextVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";

const config = [
  // assets/ holds source material, such as the books, some of which come with scripts of their own; vendor/ holds
  // others' code as it came (the calligraphy tool's shaping engine).
  { ignores: [".next/**", "next-env.d.ts", "assets/**", "vendor/**"] },
  ...nextVitals,
  ...nextTypescript,
  // The React Compiler's rules, new with Next 16, flag patterns the site uses on purpose (state reset at the start of
  // an effect, a ref kept current during render). Shown, but not failing the lint, until the code moves to the compiler.
  {
    rules: {
      "react-hooks/set-state-in-effect": "warn",
      "react-hooks/refs": "warn",
      "react-hooks/purity": "warn",
      "react-hooks/use-memo": "warn",
      "react-hooks/preserve-manual-memoization": "warn",
    },
  },
  // Plain Node scripts, run directly rather than compiled.
  { files: ["scripts/**/*.js"], rules: { "@typescript-eslint/no-require-imports": "off" } },
];

export default config;
