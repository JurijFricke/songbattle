/**
 * Commits and pushes every change, including an updated CONTEXT.md entry.
 *
 * Usage: pnpm checkpoint "feat(scope): message"
 *
 * Runs the full quality gate first so a checkpoint can never publish a red
 * tree. Works on Windows and macOS/Linux without extra dependencies.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { addLogEntry } from "./lib/checkpoint-log.mts";
import {
  enterRepositoryRoot,
  git,
  pnpmInvocation,
  run,
  succeeds,
} from "./lib/shell.mts";

const contextPath = "CONTEXT.md";
const gateSteps = [
  "format:check",
  "lint",
  "typecheck",
  "test:coverage",
  "build",
];

const runGate = (): void => {
  for (const step of gateSteps) {
    console.log(`\n=== pnpm ${step} ===`);
    run(...pnpmInvocation(["run", step]));
  }
};

const updateContextLog = (branch: string, message: string): void => {
  const timestamp = new Date().toISOString().slice(0, 16).replace("T", " ");
  const entry = `- ${timestamp} UTC — ${branch} — ${message}`;
  const document = readFileSync(contextPath, "utf8");
  writeFileSync(contextPath, addLogEntry(document, entry), "utf8");
};

const hasUpstream = (): boolean =>
  succeeds("git", [
    "rev-parse",
    "--abbrev-ref",
    "--symbolic-full-name",
    "@{u}",
  ]);

const commitAndPush = (branch: string, message: string): boolean => {
  run("git", ["add", "-A"]);
  const tracked = hasUpstream();
  const staged = git("diff", "--cached", "--name-only") !== "";
  if (!staged && tracked && git("rev-list", "--count", "@{u}..HEAD") === "0") {
    return false;
  }
  if (staged) run("git", ["commit", "-m", message]);
  run("git", ["push", ...(tracked ? [] : ["-u"]), "origin", branch]);
  return true;
};

const reportResult = (branch: string): void => {
  const head = git("rev-parse", "HEAD");
  const clean =
    head === git("rev-parse", "@{u}") && git("status", "--porcelain") === "";
  console.log(
    `\nCheckpoint complete: ${branch} @ ${head.slice(0, 7)} (${clean ? "clean" : "NOT clean"}).`,
  );
  if (!clean) process.exit(1);
};

const main = (): void => {
  const message = process.argv.slice(2).join(" ").trim();
  if (!message) {
    console.error('Usage: pnpm checkpoint "type(scope): message"');
    process.exit(1);
  }
  enterRepositoryRoot();
  const branch = git("rev-parse", "--abbrev-ref", "HEAD");

  console.log(`Checkpoint on ${branch}: ${message}`);
  runGate();
  updateContextLog(branch, message);

  if (commitAndPush(branch, message)) reportResult(branch);
  else console.log("Nothing to commit and nothing unpushed. Already safe.");
};

main();
