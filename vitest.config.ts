import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const pkg = (name: string) =>
  fileURLToPath(new URL(`./packages/${name}/src/index.ts`, import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      "@vw/workdays": pkg("workdays"),
      "@vw/rules": pkg("rules"),
      "@vw/core": pkg("core"),
      "@vw/obligations": pkg("obligations"),
      "@vw/billing": pkg("billing"),
      "@vw/contracts": pkg("contracts"),
      "@vw/auth": pkg("auth"),
      "@vw/db": pkg("db"),
      "@": fileURLToPath(new URL("./apps/web", import.meta.url))
    }
  },
  test: {
    include: ["packages/**/src/**/*.test.ts", "apps/**/*.test.ts"],
    coverage: {
      provider: "v8",
      // The engine packages are the ones that cost real money when wrong.
      thresholds: {
        "packages/workdays/src/**":         { lines: 95, branches: 90, functions: 95, statements: 95 },
        "packages/obligations/src/**":      { lines: 90, branches: 85, functions: 90, statements: 90 },
        "packages/billing/src/vat.ts":      { lines: 95, branches: 90, functions: 95, statements: 95 },
        "packages/billing/src/metering.ts": { lines: 95, branches: 90, functions: 95, statements: 95 }
      }
    }
  }
});
