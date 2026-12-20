#!/usr/bin/env bash
# macOS: runs pull-backups.sh daily, and after sleep if the time was missed.
# Usage: schedule-backup-pull.sh user@server
# Remove with: launchctl bootout gui/$(id -u)/me.songbattle.backup-pull
set -euo pipefail

server=$1
label=me.songbattle.backup-pull
home="$HOME/Library/Application Support/songbattle"
plist="$HOME/Library/LaunchAgents/$label.plist"

# A copy, so that switching branches does not change what runs.
mkdir -p "$home" "$HOME/Library/LaunchAgents"
cp "$(dirname "$0")/pull-backups.sh" "$home/"

cat >"$plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>$label</string>
  <key>ProgramArguments</key>
  <array>
    <string>/bin/bash</string>
    <string>$home/pull-backups.sh</string>
    <string>$server</string>
  </array>
  <key>StartCalendarInterval</key>
  <dict><key>Hour</key><integer>12</integer><key>Minute</key><integer>0</integer></dict>
  <key>RunAtLoad</key><true/>
  <key>StandardOutPath</key><string>$home/backup-pull.log</string>
  <key>StandardErrorPath</key><string>$home/backup-pull.log</string>
</dict>
</plist>
PLIST

launchctl bootout "gui/$(id -u)/$label" 2>/dev/null || true
launchctl bootstrap "gui/$(id -u)" "$plist"
echo "Scheduled. Log: $home/backup-pull.log"
