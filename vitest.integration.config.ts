import { defineConfig } from "vitest/config";
import path from "node:path";

// Database tests (`bun run test:db`). The global setup refuses to continue unless a
// disposable local test database is positively verified; see docs/next-touch-beta.md.
export default defineConfig({
  test: {
    environment: "node",
    globals: true,
    globalSetup: ["./src/test/support/db-global-setup.ts"],
    include: [
      "src/test/next-touch-account-security.test.ts",
      "src/test/next-touch-catalog.test.ts",
      "src/test/next-touch-court-advanced.test.ts",
      "src/test/next-touch-court.test.ts",
      "src/test/next-touch-development.test.ts",
      "src/test/next-touch-family.test.ts",
      "src/test/next-touch-habits.test.ts",
      "src/test/next-touch-learn.test.ts",
      "src/test/next-touch-media.test.ts",
      "src/test/next-touch-owner-security.test.ts",
      "src/test/next-touch-progress.test.ts",
      "src/test/next-touch-strength.test.ts",
      "src/test/next-touch-team-security.test.ts",
      // Added after the pinned 13-suite baseline; counted apart (DB_ADDITIONS).
      "src/test/next-touch-match.test.ts",
    ],
    fileParallelism: false,
    retry: 0,
  },
  resolve: {
    alias: { "@": path.resolve(__dirname, "./src") },
  },
});
