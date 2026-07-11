#!/usr/bin/env bash
# Build NaturDex and atomically restart the systemd service.
# Usage: sudo ./deploy/deploy.sh
set -euo pipefail

cd "$(dirname "$0")/.."

echo "→ Building production bundle..."
npm run build

echo "→ Reloading systemd unit (picks up any deploy/naturdex.service changes)..."
cp deploy/naturdex.service /etc/systemd/system/naturdex.service
systemctl daemon-reload

echo "→ Restarting naturdex.service..."
systemctl restart naturdex

sleep 2
if systemctl is-active --quiet naturdex; then
  echo "✓ naturdex is active"
  exit 0
else
  echo "✗ naturdex failed to start — check: journalctl -u naturdex -n 40" >&2
  exit 1
fi
