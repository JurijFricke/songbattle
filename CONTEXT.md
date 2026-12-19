# SongBattle Continuation Context

Living document, updated on every checkpoint. Last structural update
2026-12-09; the authoritative "where am I" marker is the `## Checkpoint log`
at the end of this file. It contains no secrets.

Current milestones are in `ROADMAP.md`.

## Resume immediately

The commands live in this repository's `package.json`, so they must run with the
repository as the package root. Three equivalent forms:

```bash
# 1. from inside the repo
cd ~/dev/songbattle && pnpm resume

# 2. from any directory, pointing pnpm at the repo
pnpm -C ~/dev/songbattle resume

# 3. from any directory, by absolute script path (no pnpm needed)
node ~/dev/songbattle/scripts/resume.mts
```

Windows paths are `C:\Users\jurij\projects\songbattle`.

### State at handoff

- `dev` was merged into `main` and deleted (both locally and on `origin`). The
  repository now uses **GitHub Flow** (`main` is the single long-lived branch;
  new work happens on short-lived `feat/*` / `fix/*` branches merged via PR).
- The full gate passes: format, lint, typecheck, 35 backend tests, 7 frontend
  unit tests, and build.
- Localhost verification passed (`http://localhost:5173/` and `/api/health`,
  `/api/stats` proxied to backend `:3001`).
- Both browser suites exist: the hermetic `test:e2e:mock` suite (no backend,
  `.env`, credentials, or network) and the live `test:e2e` suite.
- Windows and macOS resume identically. Only `apps/backend/.env` is
  machine-local; copy it once and never commit it.
- Next step in "Next steps, in order" is the manual Spotify Embed matrix,
  which needs a human browser session and cannot be completed by an agent
  alone.

**Workflow: GitHub Flow.** `main` is the primary branch and always stays
releasable. Create short-lived topic branches (`feat/...`, `fix/...`, `chore/...`)
from `main` and merge them back via pull request after CI passes.

### First clone on a new machine

`git clone` checks out `main`, which now has the full TypeScript monorepo and
`resume`/`checkpoint` tooling:

```bash
git clone git@github.com:JurijFricke/songbattle.git
cd songbattle
nvm install && nvm use   # macOS; .nvmrc pins 26.13.1
corepack enable          # provides pnpm@12.18.0
pnpm install
pnpm --filter @songbattle/frontend exec playwright install chromium  # browser binary, not part of install
pnpm resume
```

`apps/backend/.env` is machine-local and git-ignored by design: copy it from the
other machine once, never commit it. Every gate step except `test:e2e` passes on
a fresh clone with no `.env` at all — verified by cloning to a clean directory,
`pnpm install --frozen-lockfile`, then `typecheck`/`test`/`build`.

If you see:

```text
ERR_PNPM_RECURSIVE_EXEC_FIRST_FAIL
  × Command "resume" not found
```

check `pwd` (outside the repo? → use form 2 or 3 above) or `git branch --show-current`.

Both scripts `chdir` to the repository root themselves, so forms 2 and 3 work
regardless of the current directory. `pnpm checkpoint "..."` has the same
requirement; from elsewhere use `pnpm -C <repo> checkpoint "..."`.

Optional one-time shortcuts (add to your shell profile, not to the repo):

```powershell
# Windows: $PROFILE
function sb { pnpm -C C:\Users\jurij\projects\songbattle @args }
```

```bash
# macOS: ~/.zshrc
sb() { pnpm -C ~/dev/songbattle "$@"; }
```

Then `sb resume` and `sb checkpoint "feat: message"` work from anywhere.

`resume` fetches, refuses to continue on a dirty tree, fast-forwards `dev`, and
installs dependencies only when the lockfile changed. Manual equivalent:

```powershell
# Windows
cd C:\Users\jurij\projects\songbattle
nvm use 26.13.1          # .nvmrc pins 26.13.1
git pull --ff-only
pnpm install
git status --short --branch
```

```bash
# macOS (brew nvm or fnm; .nvmrc is read automatically)
cd ~/dev/songbattle
nvm install && nvm use   # or: fnm use
corepack enable          # provides the pinned pnpm@12.18.0
git pull --ff-only
pnpm install
git status --short --branch
```

Continue on `main` or a short-lived topic branch (GitHub Flow).

## Cross-machine workflow (Windows at home, macOS on the go)

Both machines are first-class checkouts following **GitHub Flow** (`main` +
short-lived feature/fix branches). The rules that keep them from diverging:

1. **Start** with `pnpm resume`. Never start work on a stale tree.
2. **End any work unit** with `pnpm checkpoint "type(scope): message"`. It runs
   the full gate (`format:check`, `lint`, `typecheck`, `test`, `build`), appends
   a timestamped entry to `## Checkpoint log` in this file, commits everything
   including that entry, pushes the current branch, and verifies the tree is
   clean and level with the remote.
3. **Never leave a session with an uncommitted or unpushed tree.** `pnpm resume`
   deliberately refuses a dirty checkout, which makes the rule observable.
4. `.gitattributes` normalizes every text file to LF. Without it, Windows
   `core.autocrlf` and macOS defaults produce phantom diffs on every file when
   switching machines.
5. `.nvmrc` pins Node `26.13.1`; `packageManager` pins `pnpm@12.18.0`, so both
   machines resolve identical toolchains via Corepack.
6. `apps/backend/.env` is machine-local and git-ignored by design; copy it once
   per machine, never commit it.

TokenEconomizer is installed globally for OpenCode at
`C:\Users\jurij\tools\TokenEconomizer` (Windows only), with
`microskills=envfacts` and `loopguard=nudge` enabled globally. OpenCode tool
pruning is currently unavailable on this host. The macOS checkout does not need
it.

## Model selection and switching

Chosen 2026-11-17 while the Copilot Student quota was exhausted (200 AI credits
reset on 2026-12-01, additional usage deliberately not enabled).

```text
primary     opencode/glm-5.3-flash-free
escalation  opencode/hy4-flash-free
vision      opencode/nemotron-3.5-super-vl-free
offline     ollama/gemma4:12b
```

Rationale: the repository is 90 files, 41 TypeScript files, 2,523 TS LOC, and
the largest file is 405 lines. The entire source fits in a single context
window, so long-context capability is not the binding constraint. The binding
constraint is precision under the strict TypeScript configuration
(`noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `verbatimModuleSyntax`)
combined with the zero-escape-hatch lint invariant. GLM-5.3 is coding-tuned for
agentic repo editing and exposes the same low/high/max effort ladder, so prompts
transfer unchanged. `hy4-flash-free` is six weeks newer and is kept for design
and cross-layer debugging rather than routine edits.

### Handoff protocol for any model

Any model taking over must:

1. Read this file before touching code; it is the authoritative state record.
2. Follow GitHub Flow: keep `main` releasable and use short-lived topic branches
   merged via PR for new features/fixes.
3. Never weaken `tsconfig.base.json` strictness, ESLint rules, or the CI gate.
4. Never introduce `!`, `as any`, `@ts-ignore`, or `@ts-expect-error`; both
   rules are now CI-enforced errors.
5. Run `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, and
   `pnpm build` before every commit — or use `pnpm checkpoint "type(scope):
message"`, which runs all five, updates the checkpoint log here, commits, and
   pushes in one step. Never end a session with an unpushed tree.
6. Never commit `.env` or print Spotify credentials.
7. Update this file in the same commit as any meaningful state change.

### Optional A/B probe

To re-test the model choice, run the identical prompt on both candidates:

> Add `GET /api/stats/leaderboard?limit=N` returning the top N songs by vote
> count. Reuse the repository layer, add a Zod schema in `packages/contracts`,
> add a route test, and make `pnpm typecheck && pnpm test` pass. Do not modify
> existing tests.

Score: passes without human edit, tool calls used, and whether any escape
hatch was introduced.

## Server access

Host address and SSH user are kept in `infra/vm.local.md`, which is git-ignored
because this repository is public. Never place private keys, passwords, or
Spotify credentials in either file.

## User decisions and requirements

- Authoritative baseline: `origin/dev` from both original repositories.
- New GitHub repository: `git@github.com:JurijFricke/songbattle.git`.
- Git strategy: clean new `main` and `dev`; preserve original histories in archive branches.
- Deployment: Oracle Cloud VM, eventually replacing Netlify/Render.
- VM: Ubuntu 24.04 LTS Minimal, ARM64/aarch64, 1 CPU, ~6 GB RAM, ~100 GB disk.
- Domain: not obtained yet; user plans to find a free student domain in Germany.
- Production and staging: same VM, separate containers/databases/configuration; staging may wait until DNS exists.
- Toolchain: current stable LTS only; no alpha/beta. Local development uses Node `26.13.1` and pnpm `12.18.0`.
- Browser target: current Chrome, Firefox, Safari, and Edge.
- API compatibility: not required; API may be redesigned.
- Backend: strict TypeScript, ESM, Express, Drizzle, SQLite, Zod, native `fetch` Spotify client.
- Database: fresh persistent SQLite; old MongoDB/database data may be discarded.
- Persistent data: song/provider cache, playlist cache, battle sessions, votes, statistics.
- No SongBattle authentication. Spotify account behavior is delegated to the official Embed iframe.
- Spotify source modes: random, decade, genre, and playlist.
- Spotify player: official track Embed with playback controls; user-controlled Vote button below it.
- Cache policy: database-backed cache, bounded Spotify refresh, rate limits, and max cache size; hybrid threshold/periodic policy remains to be finalized.
- Package manager: pnpm workspaces.
- VM runtime: rootless Podman with systemd/Quadlet and Caddy; Docker was only temporary.
- CI preference: GitHub Flow (`pull_request` + `push` to `main`); quality-gate
  GitHub Actions CI is implemented, and deployment workflows remain.
- History archive branch names accepted:
  - `archive/frontend-main`
  - `archive/frontend-dev`
  - `archive/backend-main`
  - `archive/backend-dev`
- Anonymous history behavior: votes are global statistics while battle sessions identify individual anonymous games.
- Spotify test account: user has Premium and can test logged-in and private/logged-out browser cases.

## Repository state

Checkouts:

```text
macOS    /Users/jurij/dev/songbattle
Windows  C:\Users\jurij\projects\songbattle
```

Current branch is `main` (GitHub Flow); `dev` has been merged into `main` and
deleted locally and on `origin`.
The checkpoint log at the end of this file is the authoritative latest-commit
record. The VM is reachable over key-only SSH; fast-forward its checkout to
`main` before deployment. Nothing is running or exposed on the VM; no Quadlet
unit is started or enabled. The next session resumes at step 1 of "Next steps,
in order" below.

Branches:

```text
main                  primary branch (GitHub Flow)
archive/frontend-main original frontend main history
archive/frontend-dev  original frontend dev history
archive/backend-main  original backend main history
archive/backend-dev   original backend dev history
```

The original work and the first VM migration attempt are preserved outside the
active repository at:

```text
C:\Users\jurij\projects\songbattle_old
```

The new GitHub remote is configured and the current `main`, `dev`, and archive
branches have been pushed. Do not force-push or delete the original GitHub
repositories until production validation is complete.

## Completed work

### Infrastructure safety

- Oracle boot-volume backup created:
  - name: `Backup before songbattle migration`
  - status: completed
- Old VM checkout archived locally and removed from the VM.
- Oracle subnet Security List restricted to public TCP 22, 80, and 443; SSH is
  intentionally globally reachable for now because the user selected Option B.
- Ubuntu UFW enabled:
  - incoming denied by default
  - outgoing allowed by default
  - SSH rate-limited
  - ports 80/443 allowed
- `rpcbind` disabled; port 111 closed.
- 2 GB swap created and persisted; swappiness set to 10.
- Rootless Podman installed and verified.
- Docker and Docker data removed after Podman verification.
- SSH key access from macOS was re-verified on 2026-11-19. The VM reports
  `oracle-vm`, kernel `7.0.0-1013-oracle`, and Podman `4.9.3`; its checkout was
  fast-forwarded to `d581248`. No unit was enabled or started.

### Git/monorepo

- Clean monorepo structure:

```text
apps/frontend
apps/backend
packages/contracts
```

- Root pnpm workspace, strict shared TypeScript config, Prettier config, root
  README, and ignore rules added.
- Active migrations are on `dev`; `main` remains unchanged at the clean
  pre-migration baseline.

### Backend

- Backend application source is fully TypeScript; old backend JavaScript was
  removed from the active tree.
- Drizzle schema/migrations cover:
  - songs and structured Spotify Embed metadata
  - playlist cache
  - cache refresh state
  - battle sessions
  - battle votes
  - song statistics
- Shared `@songbattle/contracts` package uses Zod schemas and inferred types.
- Spotify client uses native `fetch`, client-credentials tokens, typed response
  parsing, and current playlist-items endpoint.
- Structured Embed data replaces arbitrary backend-generated HTML.
- API includes health, songs, votes, session completion, and stats endpoints.
- Helmet, JSON body limits, CORS, rate limiting, graceful shutdown, and
  structured error handling are present.
- Backend tests exist for Embed generation, normalization, bracket logic,
  validation, health, and API routes.
- Battle persistence is hardened with session membership, foreign keys,
  idempotent votes, transactional statistics, and duplicate cleanup during the
  `0002_tiny_lord_hawal.sql` migration.
- Spotify/cache hardening includes bounded 429 retries, Retry-After
  propagation, single-flight refreshes, cache TTL cleanup, and cache-size
  pruning.

### Frontend

- Create React App replaced with Vite.
- Strict TypeScript; no `allowJs`; no CRA runtime files remain.
- Official Spotify track Embed rendered through a controlled iframe with a
  descriptive title and playback permissions.
- Shared contracts/API client integrated.
- Random, decade, genre, and playlist source controls implemented.
- Responsive and accessible UI pass completed:
  - semantic landmarks and form structure
  - skip link
  - fieldsets/legends/labels/names
  - focus-visible styles
  - responsive grid/container queries
  - design tokens/cascade layers
  - light/dark and forced-colors support
  - reduced-motion handling
  - native progress element
- Frontend tests exist for the Spotify player, start form, and API response
  validation.
- Active Netlify configuration removed; old config remains in archive sources.
- Root ESLint flat configuration, Prettier enforcement, contracts typechecking,
  and GitHub Actions CI are active.
- Generated `pnpm-lock.yaml` is intentionally excluded from Prettier checks to
  avoid version-dependent cosmetic rewrites; dependency integrity remains
  enforced by `pnpm install --frozen-lockfile` and the audit step.
- Production dependency audit is clean after upgrading Drizzle ORM to the
  patched `>=0.45.2` line.
- GitHub Actions CI run `44064223408` passed the complete quality job after
  route tests were changed to initialize their own migrated database.
- ARM64 Podman deployment scaffolding is committed under `infra/`, including
  multi-stage Node/Caddy images, Caddy routing, production env template, and
  rootless Quadlet units. It is not activated on the VM yet.
- ARM64 image validation passed on the Oracle VM: `songbattle-api:dev` and
  `songbattle-web:dev` built successfully. The VM checkout is
  `~/projects/songbattle`; no services were started.
- VM checkout relocated from `~/songbattle` to
  `~/projects/songbattle`. Quadlet `EnvironmentFile`/`Volume`
  specifiers, `infra/README.md`, and `production.env.example` now use
  `%h/projects/songbattle/...`. Runtime state paths on the VM are
  `~/projects/songbattle/{data,caddy-data,caddy-config,production.env}`.
- Relocation verified on the VM: checkout fast-forwarded to `ad58b33`, the
  Quadlet units were copied to `~/.config/containers/systemd/` and
  `systemctl --user daemon-reload` expanded `%h/projects/songbattle/...`
  correctly in both generated units. No stale `~/songbattle`
  reference exists in `~/.config`, `~/.bashrc`, `~/.profile`, crontab, or
  `/etc/systemd/system`. No unit was enabled or started.
- Open gap closed: the VM images are now tagged both `:dev` and `:latest`, so
  the Quadlet references resolve. Units are installed and generated by the
  Quadlet generator but remain `inactive` and not `enabled`, so nothing starts
  on boot and nothing is exposed.
- CI run `44067149685` passed on `86e7af5` (35s) after the relocation.
- Strict-TypeScript escape hatches are now lint-enforced errors:
  `@typescript-eslint/no-non-null-assertion` and
  `@typescript-eslint/no-explicit-any`. This matters because free-tier models
  default to `!` and `as any` to silence `noUncheckedIndexedAccess` and
  `exactOptionalPropertyTypes`.
- The three pre-existing non-null assertions were removed properly:
  `domain/bracket.ts` uses a total `at()` accessor that throws `RangeError` on an
  impossible index, and `spotify/client.ts` narrows `retryAfterSeconds` with an
  explicit `!== undefined` check before `Number.isFinite`. No rule was
  suppressed, no assertion remains.
- `@typescript-eslint/no-unused-vars` now follows the codebase's `_`-prefix
  convention (`argsIgnorePattern`/`varsIgnorePattern`), needed for the mandatory
  fourth parameter of Express error middleware.
- Backend tests are fully isolated from real databases: `vitest.config.ts`
  creates a throwaway SQLite database per run via `test.env.DATABASE_URL` and
  deletes it on exit; `fileParallelism: false` keeps the shared run database
  consistent.
- Backend integration coverage now includes a real-SQLite suite
  (`repository.integration.test.ts`, 10 tests): song persistence roundtrips
  including optional fields, FK enforcement on session songs, unique
  `(session_id, matchup_number)` at the database level, transactional statistics
  with `wins + losses === appearances`, leaderboard ordering, precise
  `BattleVoteError` statuses (400/404/409), duplicate-vote idempotency,
  session-completion semantics, playlist-cache expiry, and cache pruning that
  protects session/statistics songs. HTTP-level lifecycle coverage in
  `routes.test.ts` (15 tests) exercises the full vote/complete/stats request
  path with a seeded session, no Spotify dependency.
- The suite is deterministic across runs (verified 5x) despite file-order
  variation: cross-file leaderboard assertions use dominant-record and ordering
  properties instead of exact membership.
- Production bug found and fixed by the new tests: `server.ts` declared the
  Express error handler with three parameters, so Express treated it as normal
  middleware and every thrown `BattleVoteError`/`SpotifyApiError` fell through
  to the default HTML error page. The JSON error contract
  (`{ error: { code, message } }`) never actually executed. The handler now has
  the required four-parameter arity and structured JSON errors are asserted.
- `completeBattleSession` semantics hardened: completing an already-complete
  session with the same winner stays idempotent (204), while a different winner
  now returns 409 instead of silently no-oping.
- Matchup numbering is now session-global instead of per-round. Previously
  round 2 and later reused matchup numbers `1..n`, and the vote idempotency
  check silently discarded those votes as duplicates: a 16-song bracket stored
  only 8 of its 15 votes, so winner statistics and the Hall of Fame were
  undercounted. `apps/frontend/src/domain/matchup.ts` computes the global
  number and has a regression test. `recordBattleVote` now returns 409 when a
  matchup number is reused with different songs instead of reporting a
  duplicate.
- Vote submission is awaited before advancing, and completion is awaited
  before the winner screen and statistics load. An in-flight ref prevents
  double submissions; a failed vote or completion leaves the current matchup
  in place so it can be retried.
- Statistics now distinguish match records from bracket records. `song_stats`
  has `bracket_wins` and `bracket_appearances`; completing a session increments
  the champion's bracket win and every session song's bracket appearance
  exactly once, in the same transaction as completion. Migration `0003`
  backfills completed sessions from `battle_sessions` and
  `battle_session_songs`. The leaderboard ranks by bracket wins, then match
  wins, then losses; the winner card and Hall of Fame label the two records
  separately.
- The live Playwright flow now asserts both records. It captures the song list
  and each song's pre-battle statistics through the API, plays all 15 matchups,
  and checks that the champion gained exactly one bracket win, one bracket
  appearance, four match wins, and four match appearances. The run passed on
  2026-11-19 in 17.4 seconds against the public playlist fixture.
- A deterministic mocked Playwright spec (`test:e2e:mock`) runs the same
  16-song flow with no backend, Spotify credentials, or network. It serves
  `/api/songs`, `/api/votes`, completion, and both stats routes from an
  in-memory fake that rejects duplicate matchup numbers, and fulfills Embed
  requests with local HTML. The spec asserts the exact 15 global matchup
  numbers, a single completion, the champion's 4/0/4 match record, the
  runner-up's 3/1/4 record, both bracket records, and the rendered labels. It
  passed in 13.7 seconds on 2026-11-19.

### Verified commands

These passed during the session:

```bash
pnpm --filter @songbattle/backend typecheck
pnpm --filter @songbattle/backend test
pnpm --filter @songbattle/backend build
pnpm --filter @songbattle/frontend typecheck
pnpm --filter @songbattle/frontend test
pnpm --filter @songbattle/frontend build
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm --filter @songbattle/frontend test:e2e
pnpm --filter @songbattle/frontend test:e2e:mock
```

Both Playwright specs need the machine-local browser binary: a fresh clone must
run `pnpm --filter @songbattle/frontend exec playwright install chromium` once.
`test:e2e:mock` is otherwise hermetic: it needs no backend, `.env`, credentials,
or network. `test:e2e` is the real-playlist spec and additionally needs
`apps/backend/.env` with Spotify credentials plus network access. Everything
else is hermetic.

Frontend modernization scan currently reports zero deterministic findings:

```text
38 guides checked, 52 rules checked, 0 findings
```

### Real Spotify integration

With local backend `.env` credentials configured (never commit or share them):

- random source returned 16 songs
- decade source returned 16 songs
- genre source returned 16 songs
- user playlist `3q9Fh1QK2OMBHh3FIHE7kV` returned 16 playable songs
- official Embed URLs were returned, e.g. `/embed/track/{id}`
- playlist cache was verified in SQLite with 387 cached tracks
- current Spotify endpoint is `/playlists/{id}/items`; `/tracks` is deprecated

## Architecture

Backend (`apps/backend/src`):

- `server.ts` starts and stops the process; `app.ts` is the composition root and
  builds the Express app without side effects (tests use it directly).
- `config.ts` is the only module that reads the environment.
- `http/` holds routers, input validation, rate limiting and the one error
  handler. Throw `AppError` (`errors.ts`) to answer with a status and message.
- `services/` turns a battle source into songs. A `SongSupply` (playlist or
  curated pool) is the strategy; `song-library.ts` caches all of them alike.
- `database/` has one module per table group; `domain/` is pure bracket logic;
  `spotify/` is the API client behind the `SpotifyGateway` interface.

Frontend (`apps/frontend/src`):

- `domain/bracket.ts` is the whole tournament as pure functions.
- `hooks/` (`useAsync`, `useSession`) and `components/battle/useTournament.ts`
  hold state; components only render.
- `components/ui/` holds the shared button, alert, card, field styles.

## Important known issues/caveats

- Spotify Embed behavior cannot be guaranteed for every account/track. Full
  playback, scrubbing, saving/liking, region availability, Premium behavior,
  and third-party cookie behavior must be tested in real browsers.
- The first repeated playlist request returns a different song order by design;
  bracket selection is randomized while source data is cached.
- Manual keyboard, screen-reader, mobile, and cross-browser testing remains.
- Vite builds emit non-fatal upstream Rollup warnings about annotation comments
  in Zod’s distributed source.
- The root build/test scripts currently use `--if-present`; the final CI gate
  should explicitly require every app/package to expose the required scripts.
- Backend vote idempotency, session ownership, foreign keys, completion
  semantics, and statistics aggregation are covered by real-SQLite integration
  tests. Remaining review item: vote completion is guarded by
  `completedAt IS NULL`, but two truly concurrent votes could interleave at
  await points; acceptable for the single-process deployment, revisit only if
  the API ever scales horizontally.
- `CORS_ORIGIN` and production security headers need final same-origin/Caddy
  configuration.
- SSH password/root-login hardening was planned but not yet performed; verify
  key-only login before production.
- Oracle Always Free status must be monitored in the OCI console. The design
  avoids paid managed services but cannot guarantee an Oracle billing outcome.
- Daily on-VM backups and the restore steps are in `infra/`. Copies off the VM
  are still manual.
- Battle sessions are pruned after `SESSION_RETENTION_DAYS` (30). Songs with
  statistics stay protected from cache pruning.

## Next steps, in order

The complete local frontend flow is covered twice: the live Playwright test
(`pnpm --filter @songbattle/frontend test:e2e`) uses the real playlist and
credentials, while `pnpm --filter @songbattle/frontend test:e2e:mock` runs
hermetically against an in-memory API. Both verify that a 16-song champion
gains four match wins and one bracket win.

1. Test official Spotify Embeds manually while logged out, logged into Free if
   available, and logged into Premium; verify playback, scrubbing, save/like
   behavior, and browser privacy behavior.
2. Images are already built and tagged `:latest` on the VM. Remaining: create
   `production.env` with real credentials, start the Quadlet units, verify Caddy
   persistence and the API health path, then test rollback.
3. Configure a free domain/DNS when available:

```text
example-domain → production
staging.example-domain → staging
```

4. Configure staging on the VM with separate SQLite/cache data, then validate
   deployment.
5. Harden SSH, verify OCI ingress/UFW after Caddy is ready, and configure
   scheduled SQLite backups plus a tested restore procedure.
6. Extend GitHub Actions with deployment workflows from `main` (GitHub Flow)
   after the VM deployment files are validated.
7. Retain old GitHub repositories until production validation is complete and
   the user explicitly approves retirement.

### Suggested starting points for next session

Start from an up-to-date `main` (`pnpm resume`) and create a topic branch
(`git switch -c feat/<topic>` or `fix/<topic>`) per GitHub Flow:

- **Quick E2E verification:** Run `pnpm --filter @songbattle/frontend test:e2e:mock`
  (and `test:e2e` with `.env`) to verify the full 16-song flow after the
  `HallOfFame` and `server.ts` updates.
- **Code/UX improvements (good `feat/*` PR candidates):**
  - Add session-retention / pruning logic so `SONG_POOL_MAX_SIZE` acts as a
    real bound instead of protecting every historical session song forever.
  - Finalize `CORS_ORIGIN` and production security headers for same-origin
    Caddy serving.
  - Manual/automated accessibility pass (keyboard navigation, focus management
    between matchups, `aria-live` status updates).
- **VM deployment & manual browser checks:**
  - Complete the manual Spotify Embed matrix (logged-out, Free, Premium).
  - Fast-forward the Oracle VM checkout (`~/projects/songbattle`) to
    `main`, rebuild/retag `:latest` images, create `production.env`, and start
    the Quadlet units.

## Latest commits on main

Run `git log --oneline -12`. The checkpoint log below is the authoritative
record of completed work units and is kept current by `pnpm checkpoint`.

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
