# SongBattle roadmap

Goal: a polished, working version at `songbattle.jurijfricke.me`, showcased on
jurijfricke.me. Based on a review on 2026-12-19: code read, checks run, and one
full 16-song bracket played locally on a copy of the database.

## Spotify policy

The [Spotify Developer Policy](https://developer.spotify.com/policy) restricts
games built on Spotify. The app stays private, behind a login.

## Milestones, most important first

### M1. Fix what visitors see broken (done 2026-12-19)

- [x] Contenders sit side by side on desktop; menu and winner layouts work.
- [x] Hall of Fame follows dark mode and is readable on phones.
- [x] Errors are plain sentences with "Try again" and "Back to menu".
- [x] Compact header during a battle.

### M2. Every menu option works (done 2026-12-19)

- [x] All nine genres, six decades and random fill a 256-song bracket.
      Alternative and German are built from combined searches in
      `apps/backend/src/services/song-pools.ts`.
- [x] Decade and genre can be combined.
- [x] "Random" no longer includes other visitors' playlists.
- [x] Playlist share links with a locale and `spotify:playlist:` URIs work, and
      podcasts or local files in a playlist are skipped.

### M3. Safe to expose

- [x] Per-visitor rate limits behind Cloudflare and Caddy.
- [x] Internal error messages stay on the server.
- [x] Security headers, session retention, daily database backup and restore.
- [x] No server or personal details in the repository.
- [x] Accept web traffic only from Cloudflare (VM firewall).
- [x] Copy backups off the VM automatically (daily pull, `infra/README.md`).

### M4. Deploy

- [x] Services running on the VM behind a login (`config/users.txt` there),
      daily backup timer enabled, ports 80 and 443 open.
- [x] DNS record for `songbattle.jurijfricke.me`, HTTPS through Cloudflare.
- [x] Mocked browser tests and coverage thresholds in CI.
- [x] Build both images in CI.
- [x] Playback works (checked by hand, 2026-12-20).

### M5. Better to play

- [x] A reload keeps the bracket.
- [x] "New bracket" button, round names (Quarter-final, Final), stable transition between
      matchups.
- [x] Keyboard voting, focus handling and announcements between matchups.
- [x] Shareable result.

### M6. Presentation

- [x] Add a screenshot and the live link to the README.
- [x] Own icons and manifest (still "Create React App Sample"), link preview
      tags.
- [x] Licence (MIT).
- [x] Project card on jurijfricke.me.

### M7. More variety (done 2026-12-27)

- [x] Thirteen more genres and deutschrap; the biggest bracket is now 128.
- [x] Deeper pools from two markets, with a few random years at each rebuild.
- [x] Five battles in a row share no songs.
- [x] One song per artist and album where the source allows it.
- [x] Genre and decade pairs with too few songs are greyed out.
- [x] pnpm, Vite, Vitest and TypeScript upgraded; Dependabot set up.

### M8. Android app (planned)

A private app for a few people, not on the Play Store. It is the existing web
app, installable, then packaged as a Trusted Web Activity (TWA), which runs in
Chrome. No rewrite and no second code base.

Offline covers opening the app, continuing and finishing a bracket already
started, and reading the last Hall of Fame. Playback and new battles need a
connection.

- [ ] Check on the phone first: the site in Chrome, signed in to Spotify, plays
      full songs, also after "Add to Home screen".
- [ ] Installable web app: check the manifest, add maskable icons and a service
      worker (`vite-plugin-pwa` if it supports the current Vite).
- [ ] Cache the app shell. Keep Spotify content only temporarily, as the
      developer terms require.
- [ ] Offline play: say clearly that there is no playback, queue votes and the
      bracket result, and send them when back online.
- [ ] Make sending a vote twice harmless in the API.
- [ ] Offer "update available" instead of swapping versions mid-bracket.
- [ ] Package with Bubblewrap, serve `/.well-known/assetlinks.json`, and keep
      the signing key and its password outside the repository, with a backup.
- [ ] Build a signed APK in CI and install it directly; friends get the file
      and a login.
- [ ] Tests: Vitest for the offline queue, API tests for repeated votes,
      Playwright offline and reload runs, and a manual checklist on the phone.

## Ideas, not planned

- Build favourite pools overnight, so that no first battle is slow.
- Keep a partly built pool briefly, so a rate limit does not rebuild it on
  every battle.
- Check for and report an outage (no uptime monitoring yet).
- Restore a pulled backup once as a test.
