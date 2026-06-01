import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const ignores = [
  {
    ignores: [".next/**", "node_modules/**", "next-env.d.ts"]
  }
];

const eslintConfig = [...nextVitals, ...nextTs, ...ignores];

export default eslintConfig;
