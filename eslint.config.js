import eslint from "@eslint/js";
import tseslint from "typescript-eslint";

export default tseslint.config(
  {
    ignores: [
      ".cloudflare/**",
      ".vinext/**",
      ".next/**",
      "types/cloudflare-env.d.ts",
      "node_modules/**",
      "dist/**",
      "migrations/meta/**",
    ],
  },
  eslint.configs.recommended,
  ...tseslint.configs.recommended,
  { files: ["**/*.{ts,tsx}"], rules: { "no-useless-assignment": "off" } },
  { files: ["components/liquid-glass/**/*.{ts,tsx}"], rules: { "prefer-const": "off" } },
);
