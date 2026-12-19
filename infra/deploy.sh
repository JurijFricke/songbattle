#!/usr/bin/env bash
# Run on the server: builds and restarts what is on main.
set -euo pipefail

build() {
  local name=$1 app=$2 image="localhost/songbattle-$1:latest"
  if podman image exists "$image"; then
    podman tag "$image" "localhost/songbattle-$name:previous"
  fi
  podman build -f "apps/$app/Dockerfile" -t "$image" .
}

# A function is read completely before it runs, so pulling a new version of
# this script cannot change it half way through.
main() {
  cd "$(dirname "$0")/.."
  git switch main
  git pull --ff-only
  build api backend
  build web frontend
  systemctl --user restart songbattle-api.service songbattle-web.service
  curl --fail --silent --show-error --retry 10 --retry-delay 2 \
    --retry-all-errors http://127.0.0.1:3001/api/health
  echo
  git log --oneline -1
  exit
}

main "$@"
