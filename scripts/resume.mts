/**
 * Prepares a checkout for work on any machine.
 *
 * Usage: pnpm resume
 *
 * Fetches, refuses to continue on a dirty tree, fast-forwards, and installs
 * dependencies only when the lockfile or node_modules is out of date.
 */
import { existsSync, statSync } from "node:fs";
import {
  capture,
  enterRepositoryRoot,
  git,
  pnpmInvocation,
  run,
  succeeds,
} from "./lib/shell.mts";

const assertCleanTree = (branch: string): void => {
  const dirty = git("status", "--porcelain");
  if (dirty === "") return;
  console.error(
    `\nWorking tree on ${branch} has uncommitted changes:\n${dirty}\n\n` +
      'Run `pnpm checkpoint "type(scope): message"` on the machine that made them, ' +
      "or stash them before resuming.",
  );
  process.exit(1);
};

const fastForward = (branch: string): void => {
  const remoteRef = `refs/remotes/origin/${branch}`;
  if (!succeeds("git", ["show-ref", "--verify", "--quiet", remoteRef])) {
    console.log(
      `\nLocal branch "${branch}" has no remote tracking branch yet; skipping pull.`,
    );
    return;
  }
  console.log(`\n=== git pull --ff-only (${branch}) ===`);
  run("git", ["pull", "--ff-only", "origin", branch]);
};

const installIfOutdated = (): void => {
  const marker = "node_modules/.modules.yaml";
  const outdated =
    !existsSync(marker) ||
    statSync("pnpm-lock.yaml").mtimeMs > statSync(marker).mtimeMs;
  if (!outdated) {
    console.log("\nDependencies already match the lockfile; skipping install.");
    return;
  }
  console.log("\n=== pnpm install --frozen-lockfile ===");
  run(...pnpmInvocation(["install", "--frozen-lockfile"]));
};

const printSummary = (branch: string): void => {
  console.log(
    [
      "",
      "=== ready ===",
      `branch: ${branch}`,
      `commit: ${git("rev-parse", "--short", "HEAD")}`,
      `node:   ${process.version}`,
      `pnpm:   ${capture(...pnpmInvocation(["--version"]))}`,
      "",
      "Read CONTEXT.md, then continue with the first incomplete item in",
      '"Next steps, in order".',
    ].join("\n"),
  );
};

const main = (): void => {
  enterRepositoryRoot();
  console.log("=== git fetch ===");
  run("git", ["fetch", "origin", "--prune"]);

  const branch = git("rev-parse", "--abbrev-ref", "HEAD");
  console.log(`branch: ${branch}`);
  assertCleanTree(branch);
  fastForward(branch);
  installIfOutdated();
  printSummary(branch);
};

main();
