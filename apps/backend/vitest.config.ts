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
    setupFiles: "./src/test/setup.ts",
    env: {
      TEST_DATABASE_DIRECTORY: databaseDirectory.replace(/\\/g, "/"),
    },
  },
});
