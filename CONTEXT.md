# Working notes

For whoever works on this next, human or model. [`README.md`](README.md)
explains the app, its architecture and its setup;
[`ROADMAP.md`](ROADMAP.md) lists what is left.

This repository is public: never add server addresses, account details,
passwords, keys or personal information. Put private notes in a `*.local.md`
file, which git ignores.

## Workflow

GitHub Flow: `main` is the only long-lived branch and is what the server runs.
Work on a short-lived branch and merge it through a pull request once CI passes.
The `archive/*` branches only preserve the history of the two repositories this
one replaced.

- `pnpm resume` fetches, fast-forwards and installs if needed.
- `pnpm checkpoint "type(scope): message"` runs the checks, logs below, commits
  and pushes.

## Rules

- Do not weaken TypeScript strictness, ESLint rules or coverage thresholds.
- No `!`, `any`, `@ts-ignore` or `@ts-expect-error`.
- Only `config.ts` reads environment variables; answer errors with `AppError`.
- Add tests with every change and keep the README true.

## Checkpoint log

- 2026-12-09 16:44 UTC — main — docs: add next-session suggestions to CONTEXT.md
- 2026-12-09 16:40 UTC — main — docs: document dev branch deletion and GitHub Flow
- 2026-12-09 16:33 UTC — main — chore: clean up workspace, fix HallOfFame/shutdown bugs, switch to GitHub Flow, merge dev to main
- 2026-11-19 00:32 UTC — dev — docs: add cross-machine resume handoff
- 2026-11-19 00:29 UTC — dev — test(e2e): add deterministic mocked battle flow
- 2026-11-19 00:23 UTC — dev — test(e2e): verify match and bracket records in live flow
- 2026-11-19 00:18 UTC — dev — feat(stats): track bracket wins separately from match records
- 2026-11-19 00:09 UTC — dev — fix(battle): number matchups globally across rounds
- 2026-11-18 23:56 UTC — dev — docs: document playwright browser install and fresh-clone verification
- 2026-11-18 23:52 UTC — dev — docs: fix new-clone instructions (clone lands on main)
- 2026-11-18 23:51 UTC — dev — fix(tooling): refuse resume on main branch
- 2026-11-18 23:46 UTC — dev — fix(tooling): make resume/checkpoint directory-independent
- 2026-11-18 23:31 UTC — dev — fix(tooling): avoid shell deprecation in checkpoint scripts
- 2026-11-18 23:31 UTC — dev — chore: add cross-machine checkpoint workflow
