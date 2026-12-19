# SongBattle roadmap

Goal: a polished, working version at `songbattle.jurijfricke.me`, showcased on
jurijfricke.me. Based on a review on 2026-12-19: code read, checks run, and one
full 16-song bracket played locally on a copy of the database.

## Decide first: Spotify policy

The [Spotify Developer Policy](https://developer.spotify.com/policy) says not to
create a game, including trivia quizzes, on the Spotify platform. A song
tournament could be read as a game, so a public deployment risks losing API
access. Options: accept the risk, ask Spotify, or move to another music source
(its terms would need the same check).

## Milestones, most important first

### M1. Fix what visitors see broken (done 2026-12-19)

- [x] Contenders sit side by side on desktop; menu and winner layouts work.
- [x] Hall of Fame follows dark mode and is readable on phones.
- [x] Errors are plain sentences with "Try again" and "Back to menu".
- [x] Compact header during a battle.

### M2. Every menu option works (done 2026-12-19)

- [x] All nine genres, six decades and random fill a 256-song bracket.
      Hip-hop, alternative and German are built from curated artist lists in
      `apps/backend/src/services/song-pools.ts`.
- [x] "Random" no longer includes other visitors' playlists.
- [x] Playlist share links with a locale and `spotify:playlist:` URIs work, and
      podcasts or local files in a playlist are skipped.

### M3. Safe to expose

- [x] Per-visitor rate limits behind Cloudflare and Caddy.
- [x] Internal error messages stay on the server.
- [x] Security headers, session retention, daily database backup and restore.
- [x] Server notes moved out of the public `CONTEXT.md`; root SSH login off.
- [ ] Copy backups off the VM automatically (manual command in
      `infra/README.md`).

### M4. Deploy

- [ ] DNS record for `songbattle.jurijfricke.me` (none today).
- [x] Images rebuilt on the VM and unit files installed (2026-12-19).
- [ ] Create `production.env`, start the units, verify HTTPS through
      Cloudflare, enable the backup timer.
- [ ] Build and start both images in CI, so a broken image is caught.
- [ ] Run the mocked browser test in CI, then deploy from `main`.
- [ ] Check playback logged out (embeds showed "Preview"), Free and Premium, on
      a real phone and in Safari.

### M5. Better to play

- [ ] A reload keeps the bracket.
- [ ] Quit button, round names (Quarter-final, Final), stable transition between
      matchups.
- [ ] Keyboard voting, focus handling and announcements between matchups.
- [ ] Shareable result.

### M6. Presentation

- [ ] README with screenshot, live link, architecture and setup (currently
      outdated).
- [ ] Own icons and manifest (still "Create React App Sample"), link preview
      tags.
- [ ] Licence, tidy `CONTEXT.md`, remove stale `dev` branch handling in
      `scripts/resume.mts`.
- [ ] Project card on jurijfricke.me.
