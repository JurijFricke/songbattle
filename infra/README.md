# Oracle Cloud deployment

The production target is one ARM64 Ubuntu 24.04 VM using rootless Podman,
systemd/Quadlet, Caddy, and persistent SQLite data.

## Build images locally or on the VM

Run from the repository root:

```bash
podman build -f apps/backend/Dockerfile -t localhost/songbattle-api:latest .
podman build -f apps/frontend/Dockerfile -t localhost/songbattle-web:latest .
```

Both Dockerfiles are multi-stage and target the ARM64-compatible official Node
and Caddy images used by the Oracle VM.

## VM layout

The repository lives at `~/projects/songbattle` on the VM. Runtime state lives
beside it so a `git pull` never touches data:

```text
~/projects/songbattle            # git checkout (deploys from here)
~/projects/songbattle/data       # SQLite database + WAL
~/projects/songbattle/production.env
~/projects/songbattle/caddy-data
~/projects/songbattle/caddy-config
```

Quadlet units reference these through `%h/projects/songbattle/...`, so the
checkout path and the state path must stay in sync.

## Install on the VM

You need Git, curl and rootless Podman with Quadlet (Podman 4.4 or newer).

```bash
git clone https://github.com/JurijFricke/songbattle.git ~/projects/songbattle
cd ~/projects/songbattle
mkdir -p ~/.config/containers/systemd ~/.config/systemd/user
mkdir -p data config caddy-data caddy-config
cp infra/quadlet/* ~/.config/containers/systemd/
cp infra/systemd/* ~/.config/systemd/user/
cp infra/production.env.example production.env
cp infra/users.example.txt config/users.txt
chmod 600 production.env config/users.txt
loginctl enable-linger "$USER"
```

Fill in `production.env` (Spotify credentials, domain, `SESSION_SECRET`) and add
logins to `config/users.txt`. Never commit either file.

The web container uses the host network, so allow unprivileged ports from 80:

```bash
echo 'net.ipv4.ip_unprivileged_port_start=80' | sudo tee /etc/sysctl.d/99-songbattle-ports.conf
sudo sysctl --system
```

Oracle's Ubuntu images reject everything but SSH before the `ufw` rules are
reached. Allow the web ports in `/etc/iptables/rules.v4`, directly after the
port 22 line, then load them with
`sudo iptables-restore < /etc/iptables/rules.v4` and `sudo ufw reload`:

```text
-A INPUT -p tcp -m state --state NEW -m multiport --dports 80,443 -j ACCEPT
```

Build the images (see above), then start. The units also start at boot:

```bash
systemctl --user daemon-reload
systemctl --user start songbattle-api.service songbattle-web.service
systemctl --user enable --now songbattle-backup.timer
curl http://127.0.0.1:3001/api/health
```

Once the domain is proxied through Cloudflare (below), close the web ports to
everyone else. The script takes the ranges from the Caddyfile and changes both
the running firewall and `rules.v4`:

```bash
sudo infra/cloudflare-only.sh infra/caddy/Caddyfile
```

## Server hardening

Use key-only SSH: set `PasswordAuthentication no` and `PermitRootLogin no` in a
file under `/etc/ssh/sshd_config.d/`, and confirm that a new session still logs
in before closing the current one. Open only ports 22, 80 and 443.

## Update

The server only ever runs `main`:

```bash
~/projects/songbattle/infra/deploy.sh
```

The script switches to `main`, pulls, builds both images and restarts the
services. It keeps the images it replaces, so to roll back:

```bash
for name in api web; do
  podman tag localhost/songbattle-$name:previous localhost/songbattle-$name:latest
done
systemctl --user restart songbattle-api.service songbattle-web.service
```

The script does not copy changes to `quadlet/` or `systemd/`; repeat the copy
commands above and run `systemctl --user daemon-reload`.

## Logins

Edit `~/projects/songbattle/config/users.txt`. Removing a line or changing a
password ends that person's sessions.

## Domain and HTTPS

Point an `A` record for `SONGBATTLE_DOMAIN` at the VM. With Cloudflare, create
it as **DNS only** first so Caddy can obtain its certificate, then switch to
**Proxied** with SSL mode **Full (strict)**. If the certificate is slow to
appear, restart `songbattle-web.service`.

## Visitor addresses

The API limits requests per visitor. Caddy takes the address from
`CF-Connecting-IP` only when the request comes from a Cloudflare range, and
passes that single address to the API (`TRUST_PROXY_HOPS=1`). Refresh the ranges
in `caddy/Caddyfile` from <https://www.cloudflare.com/ips/> if Cloudflare
changes them, run the firewall script again, and remove retired ranges from
`/etc/iptables/rules.v4`.

## Backups

The API writes a consistent copy of the database to `data/backups`, keeping the
newest 14. Enable the daily timer:

```bash
systemctl --user enable --now songbattle-backup.timer
```

Run one now with `systemctl --user start songbattle-backup.service`.

These copies are on the same disk as the database. On a Mac, copy them off the
VM every day to `~/Backups/songbattle` (it needs an SSH key that works without a
prompt):

```bash
infra/schedule-backup-pull.sh <user>@<vm>
```

Elsewhere, run `infra/pull-backups.sh <user>@<vm>` from a scheduler.

### Restore

```bash
systemctl --user stop songbattle-web.service songbattle-api.service
cd ~/projects/songbattle/data
cp backups/songbattle-<timestamp>.db songbattle.db
rm -f songbattle.db-wal songbattle.db-shm
systemctl --user start songbattle-api.service songbattle-web.service
```
