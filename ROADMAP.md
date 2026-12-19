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
      Hip-hop, alternative and German are built from curated artist lists in
      `apps/backend/src/services/pool-artists.ts`.
- [x] Decade and genre can be combined.
- [x] "Random" no longer includes other visitors' playlists.
- [x] Playlist share links with a locale and `spotify:playlist:` URIs work, and
      podcasts or local files in a playlist are skipped.

### M3. Safe to expose

- [x] Per-visitor rate limits behind Cloudflare and Caddy.
- [x] Internal error messages stay on the server.
- [x] Security headers, session retention, daily database backup and restore.
- [x] No server or personal details in the repository.
- [ ] Accept web traffic only from Cloudflare in the cloud firewall.
- [ ] Copy backups off the VM automatically (manual command in
      `infra/README.md`).

### M4. Deploy

- [x] Services running on the VM behind a login (`config/users.txt` there),
      daily backup timer enabled, ports 80 and 443 open.
- [x] DNS record for `songbattle.jurijfricke.me`, HTTPS through Cloudflare.
- [x] Mocked browser tests and coverage thresholds in CI.
- [ ] Build both images in CI.
- [ ] Check playback logged out of Spotify (embeds showed "Preview"), Free and
      Premium, on a real phone and in Safari.

### M5. Better to play

- [ ] A reload keeps the bracket.
- [ ] Quit button, round names (Quarter-final, Final), stable transition between
      matchups.
- [ ] Keyboard voting, focus handling and announcements between matchups.
- [ ] Shareable result.

### M6. Presentation

- [ ] Add a screenshot and the live link to the README.
- [ ] Own icons and manifest (still "Create React App Sample"), link preview
      tags.
- [ ] Licence.
- [ ] Project card on jurijfricke.me.
