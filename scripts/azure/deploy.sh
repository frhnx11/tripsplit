#!/usr/bin/env bash
# Build the committed HEAD on Linux, upload it to the Azure web app, and wait
# until the site answers /api/health with that release.
#
#   bash scripts/azure/deploy.sh          (Git Bash on Windows, with WSL Ubuntu)
#
# Only committed code is deployed: the source is `git archive HEAD`, so local
# edits and .env.local never leave this machine.
set -euo pipefail
cd "$(dirname "$0")/../.."
export MSYS_NO_PATHCONV=1
az() { command az "$@" | tr -d '\r'; }

RG=rg-tripsplit
APP=tripsplit-app
SITE="https://$APP.azurewebsites.net"

[ -z "$(git status --porcelain)" ] || { echo "Uncommitted changes: commit first (only HEAD is deployed)" >&2; exit 1; }
RELEASE="$(git rev-parse --short=12 HEAD)"
mkdir -p dist
rm -f dist/src.tar dist/app.zip
git archive -o dist/src.tar HEAD
WIN_DIST="$(wsl.exe -d Ubuntu -- wslpath -a "$(pwd -W)/dist" | tr -d '\r')"

echo "== Build and package $RELEASE on Linux"
wsl.exe -d Ubuntu -- bash -c "set -euo pipefail
  B=\$HOME/tripsplit-build; rm -rf \"\$B\"; mkdir -p \"\$B\"
  tar -xf '$WIN_DIST/src.tar' -C \"\$B\"
  cd \"\$B\" && bash scripts/azure/package.sh '$RELEASE' '$WIN_DIST/app.zip'"

echo "== Upload to $APP"
az webapp deploy -g "$RG" -n "$APP" --src-path dist/app.zip --type zip --restart true --async true --output none

echo "== Wait for $SITE/api/health to report $RELEASE"
for i in $(seq 1 60); do
  body="$(curl -s -m 15 "$SITE/api/health" || true)"
  echo "attempt $i: ${body:-no answer}"
  case "$body" in *"\"release\":\"$RELEASE\""*'"ok":true'*|*'"ok":true'*"\"release\":\"$RELEASE\""*) echo "Live: $SITE ($RELEASE)"; exit 0 ;; esac
  sleep 10
done
echo "The site did not report $RELEASE as healthy in 10 minutes. Logs: az webapp log tail -g $RG -n $APP" >&2
exit 1
