# Production deployment artifacts for NaturDex

These files are reference copies. Install them on the VPS as described below.

## nginx site

```bash
sudo cp deploy/nginx.conf /etc/nginx/sites-available/naturdex
sudo ln -sf /etc/nginx/sites-available/naturdex /etc/nginx/sites-enabled/naturdex
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx
```

## systemd service (Next.js production server on port 3000)

```bash
sudo cp deploy/naturdex.service /etc/systemd/system/naturdex.service
sudo systemctl daemon-reload
sudo systemctl enable --now naturdex
sudo systemctl status naturdex
```

## SSL (deferred until a domain is pointed at the VPS)

Once DNS for the domain resolves to this server:

```bash
sudo apt-get install -y certbot python3-certbot-nginx
sudo certbot --nginx -d YOUR_DOMAIN -d www.YOUR_DOMAIN
```

Certbot rewrites the nginx site to listen on 443 and sets up auto-renewal. `getUserMedia` (camera) requires HTTPS on non-localhost hosts, so this is a hard requirement for real-device mobile testing — not optional.

## Environment

Copy `.env.example` to `.env.local` and fill in real values, then restart the service:

```bash
cp .env.example .env.local
# edit .env.local
sudo systemctl restart naturdex
```

## Operations

- View logs: `journalctl -u naturdex -f`
- Deploy (build + reload unit + restart): `sudo ./deploy/deploy.sh`
- Re-seed DB: `npm run seed` (idempotent)

### Why the service fails fast on a missing build

`naturdex.service` declares an `ExecStartPre` guard that checks for
`.next/BUILD_ID` before `next start` is allowed to run. Next writes that file
last, so its absence means the build was interrupted or is half-written.
Without the guard, the service would loop `Restart=on-failure` forever against
a broken `.next` directory (as happened on 2026-07-11). Run `npm run build` —
or just `sudo ./deploy/deploy.sh`, which does it for you — then restart.
