import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

const projectRoot = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig({
  resolve: {
    alias: { "@": projectRoot }
  },
  test: {
    include: ["tests/vitest/**/*.test.ts"],
    environment: "node",
    testTimeout: 15_000
  }
});
