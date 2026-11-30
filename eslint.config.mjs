import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Funzioni Supabase (Deno): non fanno parte del sito Next.
    "supabase/functions/**",
    // Pannello Decap CMS: codice di terzi già compilato, non va analizzato.
    "public/admin/decap/**",
  ]),
]);

export default eslintConfig;
