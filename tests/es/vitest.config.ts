// ct3's own config so the Spanish tests run without touching the shared vitest.config.ts.
// (ct1: add "tests/es/unit/**/*.test.ts" to the shared include when you next edit it.)
import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  root: path.resolve(__dirname, "../.."),
  resolve: { alias: { "@": path.resolve(__dirname, "../..") } },
  test: { include: ["tests/es/unit/**/*.test.ts"], environment: "node" },
});
