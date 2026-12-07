#!/usr/bin/env bash
# Install / update UNIMarketplace on a fresh Ubuntu 22.04/24.04 VM.
#
#   SITE_URL=http://<public-ip-or-dns> bash deploy/setup-vm.sh
#
# Before the first run, copy your backend secrets to the VM:
#   scp backend/config/.env <user>@<vm>:/opt/unimarketplace/backend/config/.env
#
# Optional HTTPS (needs a DNS name, e.g. the free Azure one
# <label>.<region>.cloudapp.azure.com):
#   SITE_URL=https://<dns-name> CERTBOT_EMAIL=you@example.com bash deploy/setup-vm.sh
#
# Safe to re-run: it pulls the latest code, rebuilds and restarts.
set -euo pipefail

REPO_URL="${REPO_URL:-https://github.com/NITIYAHSELVAN/UNIMarketplace.git}"
BRANCH="${BRANCH:-master}"
APP_DIR="${APP_DIR:-/opt/unimarketplace}"
WEB_ROOT="/var/www/unimarketplace"
NODE_MAJOR="${NODE_MAJOR:-22}"
SITE_URL="${SITE_URL:?Set SITE_URL, e.g. SITE_URL=http://20.1.2.3}"
SITE_URL="${SITE_URL%/}"
SERVER_NAME="$(echo "$SITE_URL" | sed -E 's#^https?://##; s#[:/].*$##')"
RUN_USER="${SUDO_USER:-$USER}"

log() { echo -e "\n==> $*"; }

log "Swap (the small free-tier VM has 1 GB RAM; the React build needs more)"
if ! swapon --show | grep -q .; then
  sudo fallocate -l 2G /swapfile
  sudo chmod 600 /swapfile
  sudo mkswap /swapfile
  sudo swapon /swapfile
  echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab >/dev/null
fi

log "System packages"
sudo apt-get update -y
sudo apt-get install -y ca-certificates curl gnupg git nginx build-essential
if ! command -v node >/dev/null || [ "$(node -v | cut -d. -f1 | tr -d v)" != "$NODE_MAJOR" ]; then
  curl -fsSL "https://deb.nodesource.com/setup_${NODE_MAJOR}.x" | sudo -E bash -
  sudo apt-get install -y nodejs
fi
command -v pm2 >/dev/null || sudo npm install -g pm2

log "Code ($REPO_URL @ $BRANCH -> $APP_DIR)"
if [ ! -d "$APP_DIR/.git" ]; then
  sudo mkdir -p "$APP_DIR"
  sudo chown "$RUN_USER":"$RUN_USER" "$APP_DIR"
  git clone --branch "$BRANCH" "$REPO_URL" "$APP_DIR"
else
  git -C "$APP_DIR" fetch origin "$BRANCH"
  git -C "$APP_DIR" checkout "$BRANCH"
  git -C "$APP_DIR" reset --hard "origin/$BRANCH"
fi
cd "$APP_DIR"

ENV_FILE="backend/config/.env"
if [ ! -f "$ENV_FILE" ]; then
  mkdir -p backend/config
  echo "Missing $APP_DIR/$ENV_FILE - copy it from your PC with scp, then re-run." >&2
  exit 1
fi
[ -f socket/.env ] || echo "PORT=4000" > socket/.env

# upsert KEY=VALUE in the backend .env
set_env() {
  if grep -qE "^\s*$1\s*=" "$ENV_FILE"; then
    sed -i -E "s#^\s*$1\s*=.*#$1=$2#" "$ENV_FILE"
  else
    printf '\n%s=%s\n' "$1" "$2" >> "$ENV_FILE"
  fi
}
set_env CLIENT_URL "$SITE_URL"
if [[ "$SITE_URL" == https://* ]]; then set_env COOKIE_SECURE true; else set_env COOKIE_SECURE false; fi
sed -i 's/\r$//' "$ENV_FILE" socket/.env   # in case it came from Windows

log "Dependencies"
(cd backend && npm ci --omit=dev --no-audit --no-fund)
(cd socket && npm ci --omit=dev --no-audit --no-fund)
(cd frontend && npm ci --legacy-peer-deps --no-audit --no-fund)

log "Frontend production build"
(cd frontend && NODE_OPTIONS=--max-old-space-size=1536 npm run build)
sudo mkdir -p "$WEB_ROOT"
sudo rsync -a --delete frontend/build/ "$WEB_ROOT/" 2>/dev/null || { sudo rm -rf "$WEB_ROOT"/*; sudo cp -r frontend/build/. "$WEB_ROOT/"; }

log "Nginx"
sudo sed "s#__SERVER_NAME__#$SERVER_NAME#" deploy/nginx.conf | sudo tee /etc/nginx/sites-available/unimarketplace >/dev/null
sudo ln -sf /etc/nginx/sites-available/unimarketplace /etc/nginx/sites-enabled/unimarketplace
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t
sudo systemctl enable --now nginx
sudo systemctl reload nginx

log "App processes (PM2)"
pm2 startOrReload deploy/ecosystem.config.js --update-env
pm2 save
sudo env PATH="$PATH" pm2 startup systemd -u "$RUN_USER" --hp "$(eval echo ~"$RUN_USER")" >/dev/null

if [[ "$SITE_URL" == https://* ]]; then
  log "HTTPS certificate (Let's Encrypt)"
  : "${CERTBOT_EMAIL:?Set CERTBOT_EMAIL for the LetsEncrypt account}"
  sudo apt-get install -y certbot python3-certbot-nginx
  sudo certbot --nginx -d "$SERVER_NAME" --non-interactive --agree-tos -m "$CERTBOT_EMAIL" --redirect
fi

log "Done. Open $SITE_URL"
pm2 status
