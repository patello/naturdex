# NaturDex

A mobile-first, local-first PWA for photographing, identifying, and collecting
Swedish flora and fauna. Point the camera at a plant, insect, bird, or mushroom;
a multimodal LLM identifies the species and generates a stylized transparent
portrait for your collection.

Offline-capable, self-hostable, and local-data-first (SQLite). No account, no
cloud sync — your collection lives in a single file on your device.

## Features

- **AI species identification** — submit a photo and get back the common Swedish
  name, scientific name, category, rarity, tags, description, distribution,
  folklore, and a fun fact, all via structured LLM output validated against a
  Zod schema.
- **Stylized portraits** — each first-encounter species gets a transparent-
  background WebP portrait generated through a triangulation-matting pipeline
  (white-background + black-background LLM passes → per-pixel alpha).
- **8 taxonomic categories** — insects, plants, trees, mushrooms, birds, mammals,
  amphibians/reptiles, and fish. Each carries its own colour tint.
- **~30 seed species** pre-loaded with stable IDs; the LLM names new encounters
  and the backend assigns auto-IDs.
- **Offline-first PWA** — installable to the home screen, with a stale-while-
  revalidate service worker for flaky rural connections.
- **Local-first storage** — SQLite via `better-sqlite3`; photos and portraits on
  the local filesystem.

## Tech stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16 (App Router, Turbopack) |
| Language | TypeScript |
| Styling | Tailwind CSS v4 |
| Database | SQLite via `better-sqlite3` (raw SQL, no ORM) |
| AI | Vercel AI SDK (`ai` + `@ai-sdk/openai`) with Zod structured output |
| Imaging | `sharp` (resize/WebP encode) + LLM image-edit (triangulation matte) |
| Icons | `react-icons` (FontAwesome), bundled for offline |
| Fonts | Plus Jakarta Sans (body) + Playfair Display (titles) via `next/font` |

The LLM provider is OpenAI-compatible, so the model can be swapped without code
changes via environment variables. The default config targets OpenRouter with a
Gemini Flash model.

## Prerequisites

- **Node.js** 20+ and npm
- **build-essential** — `better-sqlite3` requires native compilation:
  `sudo apt-get install -y build-essential` (Linux)

## Setup

```bash
git clone <repo-url> naturdex && cd naturdex
npm install
cp .env.example .env.local   # then edit .env.local with your API key
npm run seed                 # load ~30 species into SQLite
npm run dev                  # http://localhost:3000
```

## Environment variables

Copy `.env.example` to `.env.local` and fill in real values. All database/route
handlers that touch SQLite declare `runtime = 'nodejs'` (better-sqlite3 is a
native module and cannot run in the Edge runtime).

| Variable | Purpose |
|---|---|
| `OPENAI_BASE_URL` | OpenAI-compatible endpoint base (OpenRouter, Gemini proxy, OpenAI, local LLM, …) |
| `OPENAI_API_KEY` | Auth token for the endpoint |
| `OPENAI_MODEL` | Multimodal text/vision model for structured identification |
| `OPENAI_IMAGE_MODEL` | Image-editing model for the stylized-portrait pipeline (defaults to `OPENAI_MODEL`) |
| `APP_URL` / `APP_NAME` | Optional OpenRouter attribution headers |
| `DB_PATH` | SQLite file location (default `./naturdex.db`) |
| `UPLOAD_DIR` | Observed image storage (default `./public/uploads`) |
| `STYLIZED_DIR` | Stylized portrait storage (default `./public/stylized`) |

## Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` | Production build |
| `npm run start` | Run the production server |
| `npm run seed` | Load/refresh seed species into SQLite (idempotent) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint |

## How it works

**Identification** (`src/lib/ai/identify.ts`): the uploaded photo is sent to the
multimodal model with a Swedish field-biologist system prompt. The response is
validated against a Zod schema (`src/lib/schemas/extraction.ts`) that covers
name, scientific name, category, rarity, tags, and four descriptive text fields.
The backend resolves a stable species ID via a seed-list match or a per-category
auto-counter (`src/lib/species/lookup.ts`).

**Stylized portraits** (`src/lib/ai/stylize.ts`): on first encounter with a
species, two image-editing LLM calls isolate the subject on pure white, then pure
black. A per-pixel triangulation matte (`α = 1 − (W − B)/255`) composites the
two into an alpha-transparent WebP. A 70/30 black/white foreground blend
stabilizes edges; α floor/ceiling snaps suppress LLM-drift noise.

## Project structure

```
src/
  app/                # App Router pages + API routes
    api/discoveries/  # POST (upload→identify→store) + DELETE
    api/identify/test/# Mock identify endpoint (no DB writes)
    scanner/          # Camera viewport + observation workflow
  components/         # Header, CollectionView, SpeciesSheet, ScannerCamera, …
  lib/
    ai/               # identify.ts, stylize.ts, provider.ts
    data/             # seed-species.json (~30 curated Swedish species)
    schemas/          # extraction.ts (Zod schema)
    species/          # categories.ts, lookup.ts (ID resolution)
    db.ts             # Singleton SQLite connection (cached on globalThis)
    discoveries.ts    # Insert/lookup orchestration
    upload.ts         # File upload + sharp resize/WebP
public/
  manifest.json, sw.js, icons/, offline.html
deploy/
  nginx.conf, naturdex.service  # Reference deployment artifacts
```

## Deployment

Production artifacts (nginx site config, systemd service) live in `deploy/`.
See [`deploy/README.md`](deploy/README.md) for the install steps. Note that
`getUserMedia` (camera access) requires **HTTPS** on non-localhost hosts, so SSL
(via certbot/Let's Encrypt) is a hard requirement for mobile-device testing.
