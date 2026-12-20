#!/usr/bin/env bash
# Run on your own machine: copies the server's database backups here.
# Usage: pull-backups.sh user@server [directory]
set -euo pipefail

server=$1
target=${2:-$HOME/Backups/songbattle}

mkdir -p "$target"
chmod 700 "$target"
rsync -a -e 'ssh -o BatchMode=yes -o ConnectTimeout=20' \
  "$server:projects/songbattle/data/backups/" "$target/"

# Keep the newest 14. The names sort by date.
find "$target" -name 'songbattle-*.db' | sort -r | tail -n +15 |
  while IFS= read -r old; do rm "$old"; done
echo "$(date '+%F %T') copied backups to $target"
