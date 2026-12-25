import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    globals: false,
    restoreMocks: true,
    // The fuzz tests parse hundreds of programs, on a runner shared by all packages
    testTimeout: 30_000
  }
});
