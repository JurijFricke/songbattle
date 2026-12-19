/** Process helpers shared by the repository scripts. */
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";

// Anchor to the repository root so the scripts behave identically whether they
// are started from inside the repo, via `pnpm -C <repo>`, or by absolute path.
export const enterRepositoryRoot = (): void => {
  process.chdir(resolve(import.meta.dirname, "../.."));
};

const execute = (
  command: string,
  args: readonly string[],
  stdio: "inherit" | "pipe",
): string => {
  try {
    const output = execFileSync(command, [...args], {
      encoding: "utf8",
      stdio: stdio === "pipe" ? ["ignore", "pipe", "pipe"] : "inherit",
    });
    return output?.trim() ?? "";
  } catch {
    throw new Error(`Command failed: ${command} ${args.join(" ")}`);
  }
};

/** Runs a command and returns its output. */
export const capture = (command: string, args: readonly string[]): string =>
  execute(command, args, "pipe");

/** Runs a command, showing its output. */
export const run = (command: string, args: readonly string[]): void => {
  execute(command, args, "inherit");
};

export const succeeds = (command: string, args: readonly string[]): boolean => {
  try {
    capture(command, args);
    return true;
  } catch {
    return false;
  }
};

export const git = (...args: string[]): string => capture("git", args);

// Node 24+ refuses to spawn .cmd shims without a shell on Windows. Calling
// cmd.exe directly avoids both that restriction and the DEP0190 warning that
// `shell: true` produces.
export const pnpmInvocation = (
  args: readonly string[],
): [command: string, args: string[]] =>
  process.platform === "win32"
    ? ["cmd.exe", ["/d", "/s", "/c", "pnpm.cmd", ...args]]
    : ["pnpm", [...args]];
