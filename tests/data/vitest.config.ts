import { defineConfig } from "vitest/config";
import path from "node:path";

// ct2's own config so the shared one (owned by ct1) stays untouched. Run: npx vitest run -c tests/data/vitest.config.ts
export default defineConfig({
  resolve: { alias: { "@": path.resolve(__dirname, "../..") } },
  test: { include: ["tests/data/**/*.test.ts"], environment: "node", root: path.resolve(__dirname, "../..") },
});
