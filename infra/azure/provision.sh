#!/usr/bin/env bash
# TripSplit on Azure — every resource, created or brought up to date (8 Dec 2026).
# Re-runnable: what exists is updated, what is missing is made.
#
#   bash infra/azure/provision.sh
#
# Needs `az login`, and two files that are never committed:
#   - $SECRETS (default ../tripsplit-secrets/azure.env): DB_ADMIN_PASSWORD, AUTH_SECRET
#   - .env.local: AUTH_GOOGLE_ID, AUTH_GOOGLE_SECRET, ANTHROPIC_API_KEY (each optional)
# No secret is printed: every command that could echo one runs with --output none.
#
# Resources (rg-tripsplit; the resources themselves in India South Central, Hyderabad):
#   - PostgreSQL Flexible Server 18 (Burstable B1ms) and its database. The firewall
#     admits only the web app's outbound addresses, never "all Azure services".
#   - An App Service plan (Linux B1, one instance: live presence is kept in memory)
#     and the web app: Node 24, Always On, HTTPS only, FTP and password publishing
#     off, health check /api/health, started by scripts/azure/startup.sh, which
#     migrates the database and then runs the server.
set -euo pipefail
cd "$(dirname "$0")/../.."
# Git Bash would rewrite resource ids ("/subscriptions/…") into Windows paths.
export MSYS_NO_PATHCONV=1
# On Windows the CLI ends lines with a carriage return; strip it from everything.
az() { command az "$@" | tr -d '\r'; }

SUBSCRIPTION="${SUBSCRIPTION:-9f1432a8-85d6-4150-b5f6-7c25bfdba3c1}"
# The database and the web app must share a region (a page runs many queries).
# Central India refused every new small database on 8 Dec 2026 ("SkuNotAvailable",
# in all three zones), so both live in India South Central. The group itself was
# made in Central India first, and a group cannot change region, so it stays there.
LOCATION="${LOCATION:-indiasouthcentral}"
RG_LOCATION=centralindia
RG=rg-tripsplit
APP=tripsplit-app
PLAN=asp-tripsplit
PG=pg-tripsplit-hyd
DB=tripsplit
DB_ADMIN=tripsplitadmin
TAGS=(app=tripsplit env=production)

SECRETS="${SECRETS:-../tripsplit-secrets/azure.env}"
[ -f "$SECRETS" ] || { echo "Missing $SECRETS (DB_ADMIN_PASSWORD, AUTH_SECRET)" >&2; exit 1; }
set -a; . "$SECRETS"; set +a
: "${DB_ADMIN_PASSWORD:?missing from $SECRETS}" "${AUTH_SECRET:?missing from $SECRETS}"

# One value from .env.local, without quotes; empty when absent.
local_env() { [ -f .env.local ] && sed -n "s/^$1=//p" .env.local | tail -1 | tr -d '\r' | sed 's/^"\(.*\)"$/\1/' || true; }

az account set --subscription "$SUBSCRIPTION"
step() { echo; echo "== $*"; }

step "Resource group $RG"
az group create -n "$RG" -l "$RG_LOCATION" --tags "${TAGS[@]}" --output none

step "PostgreSQL $PG"
if ! az postgres flexible-server show -g "$RG" -n "$PG" --output none 2>/dev/null; then
  az postgres flexible-server create -g "$RG" -n "$PG" -l "$LOCATION" \
    --tier Burstable --sku-name Standard_B1ms --version 18 \
    --storage-size 32 --storage-auto-grow Enabled --backup-retention 7 \
    --admin-user "$DB_ADMIN" --admin-password "$DB_ADMIN_PASSWORD" \
    --public-access None --tags "${TAGS[@]}" --yes --output none
fi
# Public endpoint on, but nothing gets in until a firewall rule names it.
az postgres flexible-server update -g "$RG" -n "$PG" --public-access Enabled --output none
az postgres flexible-server db show -g "$RG" --server-name "$PG" --name "$DB" --output none 2>/dev/null ||
  az postgres flexible-server db create -g "$RG" --server-name "$PG" --name "$DB" --output none

step "App Service plan $PLAN (B1, one instance)"
az appservice plan create -g "$RG" -n "$PLAN" -l "$LOCATION" --is-linux --sku B1 \
  --number-of-workers 1 --tags "${TAGS[@]}" --output none

step "Web app $APP"
az webapp show -g "$RG" -n "$APP" --output none 2>/dev/null ||
  az webapp create -g "$RG" -n "$APP" -p "$PLAN" --runtime "NODE:24-lts" --tags "${TAGS[@]}" --output none
az webapp config set -g "$RG" -n "$APP" \
  --linux-fx-version "NODE|24-lts" \
  --always-on true --http20-enabled true --min-tls-version 1.2 --ftps-state Disabled \
  --startup-file "sh /home/site/wwwroot/startup.sh" \
  --generic-configurations '{"healthCheckPath": "/api/health"}' --output none
az webapp update -g "$RG" -n "$APP" --https-only true --output none
# Deploys sign in with `az login`, never with a publishing password.
for kind in scm ftp; do
  az resource update -g "$RG" --namespace Microsoft.Web --resource-type basicPublishingCredentialsPolicies \
    --parent "sites/$APP" -n "$kind" --set properties.allow=false --output none
done
az webapp log config -g "$RG" -n "$APP" --docker-container-logging filesystem --output none

step "App settings (values not printed)"
HOST="$APP.azurewebsites.net"
SETTINGS=(
  "DATABASE_URL=postgresql://$DB_ADMIN:$DB_ADMIN_PASSWORD@$PG.postgres.database.azure.com:5432/$DB?sslmode=require"
  "AUTH_SECRET=$AUTH_SECRET"
  "AUTH_URL=https://$HOST"
  "NEXT_PUBLIC_APP_URL=https://$HOST"
  "SCM_DO_BUILD_DURING_DEPLOYMENT=false"
  "WEBSITES_CONTAINER_START_TIME_LIMIT=600"
)
for key in AUTH_GOOGLE_ID AUTH_GOOGLE_SECRET ANTHROPIC_API_KEY; do
  value="$(local_env "$key")"
  if [ -n "$value" ]; then SETTINGS+=("$key=$value"); else echo "  ($key not in .env.local — left unset)"; fi
done
az webapp config appsettings set -g "$RG" -n "$APP" --settings "${SETTINGS[@]}" --output none

step "Database firewall: the web app's outbound addresses"
IPS=$(az webapp show -g "$RG" -n "$APP" --query possibleOutboundIpAddresses -o tsv | tr ',' '\n' | grep -E '^[0-9]{1,3}(\.[0-9]{1,3}){3}$' | sort -u)
[ -n "$IPS" ] || { echo "The web app reported no outbound addresses" >&2; exit 1; }
EXISTING=$(az postgres flexible-server firewall-rule list -g "$RG" -s "$PG" --query "[?starts_with(name,'app-')].name" -o tsv)
for name in $EXISTING; do
  ip=$(echo "$name" | sed 's/^app-//; s/-/./g')
  echo "$IPS" | grep -qx "$ip" || az postgres flexible-server firewall-rule delete -g "$RG" -s "$PG" -n "$name" --yes --output none
done
for ip in $IPS; do
  name="app-${ip//./-}"
  echo "$EXISTING" | grep -qx "$name" ||
    az postgres flexible-server firewall-rule create -g "$RG" -s "$PG" -n "$name" \
      --start-ip-address "$ip" --end-ip-address "$ip" --output none
done
echo "$(echo "$IPS" | wc -l | tr -d ' ') addresses allowed"

echo
echo "Done: https://$HOST (deploy with: bash scripts/azure/deploy.sh)"
