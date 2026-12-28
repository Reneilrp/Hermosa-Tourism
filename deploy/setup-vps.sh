#!/usr/bin/env bash
set -euo pipefail

# VintaGo (Hermosa Tourism System) — Ubuntu 24.04 VPS Provisioning Script (1 GB - 2 GB RAM)
# Usage: sudo DOMAIN=vintago.ph EMAIL=admin@vintago.ph bash deploy/setup-vps.sh

DOMAIN="${DOMAIN:-vintago.ph}"
EMAIL="${EMAIL:-admin@vintago.ph}"
APP_DIR="/opt/vintago"

echo "==> 1/7 Configuring 2 GB swapfile for safe low-RAM builds..."
if [ ! -f /swapfile ]; then
  fallocate -l 2G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  echo '/swapfile none swap sw 0 0' >> /etc/fstab
  sysctl vm.swappiness=20
  echo 'vm.swappiness=20' >> /etc/sysctl.conf
fi

echo "==> 2/7 Installing base packages, PostgreSQL 16, Nginx, and Certbot..."
apt-get update -y
apt-get install -y curl git ca-certificates gnupg ufw nginx certbot python3-certbot-nginx postgresql postgresql-contrib

echo "==> 3/7 Installing Node.js 22 LTS and pnpm 10..."
if ! command -v node >/dev/null 2>&1 || [ "$(node -v | cut -d. -f1 | tr -d v)" -lt 22 ]; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -y nodejs
fi
corepack enable
corepack prepare pnpm@10 --activate

echo "==> 4/7 Tuning PostgreSQL 16 for 1-2 GB VPS RAM..."
PG_CONF="$(find /etc/postgresql/16/main -name postgresql.conf | head -n 1)"
if [ -n "$PG_CONF" ]; then
  cat <<'EOF' >> "$PG_CONF"

# VintaGo 1GB-2GB VPS Memory Tuning
shared_buffers = 128MB
work_mem = 4MB
maintenance_work_mem = 32MB
effective_cache_size = 384MB
max_connections = 40
EOF
  systemctl restart postgresql
fi

echo "==> 5/7 Creating vintago system user & directory..."
id -u vintago >/dev/null 2>&1 || useradd --system --create-home --shell /bin/bash vintago
mkdir -p "$APP_DIR" /var/cache/nginx/vintago_public /var/backups/vintago /var/www/certbot
chown -R vintago:vintago "$APP_DIR" /var/backups/vintago

echo "==> 6/7 Configuring UFW Firewall (SSH, HTTP, HTTPS)..."
ufw allow OpenSSH
ufw allow 'Nginx Full'
ufw --force enable

echo "==> 7/7 Installing systemd units & Nginx site config..."
cp "$APP_DIR/deploy/vintago-api.service" /etc/systemd/system/vintago-api.service
cp "$APP_DIR/deploy/vintago-web.service" /etc/systemd/system/vintago-web.service
sed "s/vintago\.ph/${DOMAIN}/g" "$APP_DIR/deploy/nginx/vintago.conf" > /etc/nginx/sites-available/vintago.conf
ln -sf /etc/nginx/sites-available/vintago.conf /etc/nginx/sites-enabled/vintago.conf
rm -f /etc/nginx/sites-enabled/default

systemctl daemon-reload
echo ""
echo "Setup complete! Next steps:"
echo "  1. Create database & user in PostgreSQL, copy deploy/.env.production.example to $APP_DIR/.env.production"
echo "  2. As user vintago: cd $APP_DIR && pnpm install --frozen-lockfile && pnpm --filter @vintago/api prisma:migrate && pnpm -r build"
echo "  3. Obtain TLS cert: certbot --nginx -d ${DOMAIN} -m ${EMAIL} --agree-tos --no-eff-email"
echo "  4. Start services: systemctl enable --now vintago-api vintago-web nginx"
echo "  5. Add daily backup cron: 0 3 * * * /opt/vintago/deploy/backup.sh"
