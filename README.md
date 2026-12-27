# Song Battle

A song tournament in the browser. Pick a pool of songs, listen to two at a time
through Spotify's embedded player, vote, and repeat until one is left. A Hall of
Fame keeps score across all battles.

**Live:** <https://songbattle.jurijfricke.me> (behind a login, as
[Spotify's developer policy](https://developer.spotify.com/policy) restricts
games built on Spotify).

![Two songs from the 1980s facing off, each with a Spotify player and a Vote button](docs/screenshot.jpg)

## Features

- Brackets of 16, 32, 64 or 128 songs.
- Songs from a random mix, a genre, a decade, a genre within a decade, or a
  public Spotify playlist.
- Variety rules: no duplicate releases of a song, and one song per artist and
  album. A small source loosens this step by step.
- A pool is rebuilt after a day and then also searches a few random years, so
  it keeps changing.
- Genre and decade pairs with too few songs are greyed out.
- Match and bracket statistics per song, plus a top ten.
- Songs from the last four battles are only used again when a source has
  nothing else left, so five battles in a row share no songs.
- A reload continues the bracket; "New bracket" starts over.
- Voting by keyboard (1 and 2, or the arrow keys), and a shareable result.
- Optional login, with users kept in a plain text file.

## Where the songs come from

Spotify has no usable genre filter for some styles, so a genre is one or more
searches, listed in
[`song-pools.ts`](apps/backend/src/services/song-pools.ts). German and
deutschrap keep only recordings registered in Germany, Austria or Switzerland
(from the ISRC code), and alternative combines neighbouring searches. Each pool
searches the German and then the US market until it holds about 2000 songs or
the searches run out, and is cached for a day.

## Run it locally

You need Node.js 24–26, pnpm 12.31.0 and a
[Spotify app](https://developer.spotify.com/dashboard) (client ID and secret).

```bash
pnpm install
cp apps/backend/.env.example apps/backend/.env # add the Spotify credentials
pnpm dev
```

Open <http://localhost:5173>. The API listens on port 3001, and the web dev
server forwards `/api` to it. The database is created on first start.

## Commands

| Command                                            | Does                       |
| -------------------------------------------------- | -------------------------- |
| `pnpm dev`                                         | Run API and web app        |
| `pnpm test`                                        | Unit and integration tests |
| `pnpm test:coverage`                               | Tests with coverage limits |
| `pnpm lint` / `pnpm typecheck`                     | Static checks              |
| `pnpm format`                                      | Apply Prettier             |
| `pnpm build`                                       | Production build           |
| `pnpm --filter @songbattle/frontend test:e2e:mock` | Browser tests, mocked API  |
| `pnpm --filter @songbattle/frontend test:e2e`      | Browser test, real Spotify |

Before the first browser test:
`pnpm --filter @songbattle/frontend exec playwright install chromium`.
The real-Spotify test expects login to be off.

CI runs formatting, lint, type checks, tests with coverage thresholds (95 % of
lines, 85 % of branches), the build, the mocked browser tests and both container images.

## How it fits together

```text
browser ── Caddy ──┬── static React app
                   └── /api ── Express API ──┬── SQLite
                                             └── Spotify Web API
```

```text
apps/backend/       API: Express, Drizzle, SQLite
apps/frontend/      web app: React, Vite, CSS modules
packages/contracts/ Zod schemas and types used by both
infra/              server setup (Caddy, Quadlet, backup timer)
scripts/            repository helpers
```

Backend, in `apps/backend/src`:

| Path        | Responsibility                                              |
| ----------- | ----------------------------------------------------------- |
| `server.ts` | Process start, shutdown, daily cleanup                      |
| `app.ts`    | Wires the parts into an Express app                         |
| `config.ts` | The only reader of environment variables                    |
| `http/`     | Routes, input validation, rate limits, error handling       |
| `auth/`     | Users file, signed session cookie                           |
| `services/` | Turns a source (playlist or curated pool) into cached songs |
| `domain/`   | Drawing a bracket from a pool                               |
| `database/` | Schema and queries, one module per table group              |
| `spotify/`  | API client and conversion of tracks into songs              |

Frontend, in `apps/frontend/src`: `domain/` holds the tournament as pure
functions, `hooks/` and `components/battle/useTournament.ts` hold state,
`services/api.ts` talks to the server, and `components/` render.

## API

All routes need a session when login is on, except health and `/api/auth/*`.

| Route                             | Purpose                                  |
| --------------------------------- | ---------------------------------------- |
| `GET /api/songs`                  | Start a battle: `count`, plus either     |
|                                   | `playlistUrl` or `decade` and/or `genre` |
| `POST /api/votes`                 | Record one matchup                       |
| `POST /api/sessions/:id/complete` | Record the bracket winner                |
| `GET /api/stats`                  | Top ten                                  |
| `GET /api/stats/:songId`          | One song's record                        |
| `GET /api/health`                 | Status of API, database and Spotify      |
| `GET /api/auth/session`           | Whether login is needed, and who you are |
| `POST /api/auth/login`, `logout`  | Start and end a session                  |

Errors have the form `{ "error": { "code", "message" } }`.

## Configuration

Environment variables, all optional except the Spotify credentials.
[`apps/backend/.env.example`](apps/backend/.env.example) is the local starting point,
[`infra/production.env.example`](infra/production.env.example) the server one.

| Variable                                                  | Meaning                                                   |
| --------------------------------------------------------- | --------------------------------------------------------- |
| `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET`              | Spotify app credentials                                   |
| `SPOTIFY_MARKET`                                          | Country for results (`DE`)                                |
| `SPOTIFY_EXTRA_MARKETS`                                   | Also searched for song pools (`US`)                       |
| `USERS_FILE`                                              | Turns login on; required in                               |
|                                                           | production                                                |
| `SESSION_SECRET`                                          | Signs cookies; without it a restart                       |
|                                                           | logs everyone out                                         |
| `DATABASE_URL`                                            | SQLite file                                               |
| `PORT`, `CORS_ORIGIN`, `TRUST_PROXY_HOPS`                 | HTTP setup                                                |
| `RATE_LIMIT_*`, `SONG_RATE_LIMIT_*`                       | Requests allowed per visitor                              |
| `SESSION_RETENTION_DAYS`, `SONG_*`                        | How long data and caches are kept                         |
| `DATABASE_AUTH_TOKEN`                                     | Only for a remote libSQL database                         |
| `BACKUP_DIRECTORY`                                        | Backup target (`backups` beside the database)             |
| `SPOTIFY_MAX_ATTEMPTS`, `SPOTIFY_MAX_RETRY_DELAY_SECONDS` | Retries when Spotify is busy                              |
| `NODE_ENV`                                                | `production` turns on secure cookies and same-origin only |
| `SONGBATTLE_DOMAIN`, `API_UPSTREAM`                       | Caddy: public domain and API address                      |
| `VITE_API_PROXY_TARGET`                                   | API used by the web dev server                            |

The users file has one `username:password` per line. Changes apply immediately;
removing a user or changing a password ends their sessions. Sessions last 30
days, and ten failed logins within a minute block further attempts for a while. Passwords are stored
as written, so protect the file and use long random ones.

## Deployment and backups

One ARM64 Ubuntu VM running rootless Podman, with Caddy handling HTTPS. The server runs `main`, updated with
`infra/deploy.sh`. Setup,
updates, backups and restore are described in [`infra/README.md`](infra/README.md).

## Limits

- Spotify's own editorial playlists cannot be read by other apps.
- Playlists are read up to 1000 tracks.
- The first battle from a pool can take 10 to 25 seconds while it is built.
- Some stray songs slip into genres that are searched by keywords.
- Some genre and decade pairs are greyed out because Spotify returns too few
  songs for them, such as hip-hop from the 1970s.
- A decade means the release date of the version Spotify returns, so a song
  known only from a later remaster can be missing.
- Players show a preview unless you are signed in to Spotify in the browser.

Planned work is listed in [`ROADMAP.md`](ROADMAP.md).

## Licence

[MIT](LICENSE). Song data, artwork and playback come from Spotify and are not
covered by it.
