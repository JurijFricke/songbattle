import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { defineConfig } from "vitest/config";

// Every test run gets a throwaway directory so tests never touch the developer
// or production database. src/test/setup.ts creates one database per file in it.
const databaseDirectory = mkdtempSync(join(tmpdir(), "songbattle-vitest-"));

process.on("exit", () => {
  try {
    rmSync(databaseDirectory, { recursive: true, force: true });
  } catch {
    // Cleanup is best effort; leftover temp directories are harmless.
  }
});

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    passWithNoTests: false,
    coverage: {
      include: ["src/**/*.ts"],
      // Tests and the command-line entry points, which run as own processes.
      exclude: [
        "src/**/*.test.ts",
        "src/test/**",
        "src/server.ts",
        "src/database/migrate.ts",
      ],
      thresholds: { lines: 95, functions: 90, statements: 95, branches: 85 },
    },
    setupFiles: "./src/test/setup.ts",
    env: {
      TEST_DATABASE_DIRECTORY: databaseDirectory.replace(/\\/g, "/"),
    },
  },
});
