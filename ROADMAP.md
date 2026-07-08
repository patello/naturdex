# NaturDex — Project Roadmap & Status

This document tracks active development priorities for the MVP, as well as deferred post-MVP features.

---

## MVP Scope (Active / High Priority)

_Nothing active. All MVP items are complete — see below._

---

## Post-MVP Features (Future Scope)

### 1. Expanded Seed List
Curate and expand the default list of species beyond the initial ~30 curated species:
* Import a broader list of common Swedish animals, plants, and fungi.
* Maintain stable IDs for seed species to prevent conflicts when auto-identifying.

### 2. Data Export & Backup
Provide users with a way to safeguard their local-first database:
* **JSON Export**: Download a full backup of the SQLite database (`species` and `discoveries`).
* **JSON Import**: Restore a backup on a new device.

### 3. GPS Map View
Visualize where discoveries were made:
* Add a `/map` route displaying a clustered pin map of past discoveries.
* Built using Leaflet and OpenStreetMap tiles, optimized for offline caching via the service worker.

### 4. Stages & Forms (Deferred Taxonomies)
Re-enable evolutionary development stages and biological form variations across categories (e.g., Egg -> Larva -> Pupa -> Adult). Note: the DB schema (`species_stages`, `species_forms`) is already populated during Phase 1 seeding — this is primarily UI work.

### 5. Background Queue for Stylization
Move stylized-portrait generation out of the synchronous `POST /api/discoveries` request path. First-encounter observations currently block for ~20–25 s while two LLM image-edit calls + matte computation run. The cache makes re-observations free, but the first encounter is painful on a mobile upload. Options: in-process worker thread, persisted job table polled by the client, or an external queue.

### 6. Cost / Latency Audit
Per-species stylization costs ~$0.14 (two `google/gemini-3.1-flash-image` calls on OpenRouter, observed ~$0.07 each) and ~20–25 s wall time. Track before wider rollout.

---

## Completed Features

### ✓ AI Stylized Portraits
Subject extraction and transparent-background portrait generation via the database's `discoveries.stylized_image_path` column. Pipeline implemented in `src/lib/ai/stylize.ts`, wired into `POST /api/discoveries` as a best-effort step (failures are swallowed — discovery still succeeds).

**Pipeline (per first encounter with a species):**
1. **Identify** — species extracted from the uploaded photo via the existing `identifySpeciesFromImage` path (Swedish/Latin names, category, etc.).
2. **Cache check** — `getStylizedPathForSpecies(species_id)` short-circuits if a portrait already exists. MVP dedup means one discovery row per species, so `species_id` is the canonical cache key.
3. **White-background isolation** — image-editing LLM (`google/gemini-3.1-flash-image` via OpenRouter by default) isolates the subject on pure white, preserving contact shadows.
4. **Black-background isolation** — the white-bg output is fed back with a pixel-identical preservation mandate; only the background color flips to pure black.
5. **Triangulation matting** — per-pixel alpha computed from the white/black pair, with LLM-drift-robustness patches:
   * **Pure-bg short-circuit**: `W ≥ 249 AND B ≤ 6` on all RGB channels → α=0 (skip the formula).
   * **Per-channel α**: $\alpha = 1 - \frac{W-B}{255}$, take the max across RGB to preserve edges.
   * **α floor/ceiling snaps**: `α < 0.05 → 0`, `α ≥ 0.85 → 1`. The ceiling is the critical fix for "swiss-cheese" subjects caused by the LLM slightly perturbing foreground pixels between the two passes.
   * **Weighted foreground recovery**: $F = 0.7 \cdot \frac{B}{\alpha} + 0.3 \cdot \frac{W - 255(1-\alpha)}{\alpha}$ — the white-derived term stabilizes the small-α edge band where `B/α` alone is noisy (technique from [Julien De Luca's nano-banana-2 packaging](https://jidefr.medium.com/nano-banana-2-with-transparency-4673640bb9e6)).
   * **3×3 median** on the composited result to kill isolated salt-and-pepper specks.
6. **Storage** — output is alpha-transparent WebP (≤800 px longest edge, quality 90, ~30–90 KiB typical) saved to `STYLIZED_DIR` and persisted to `discoveries.stylized_image_path`.

**Serving**: `/stylized/` is aliased directly to `STYLIZED_DIR` in nginx (mirroring `/uploads/`), bypassing Next.js so newly generated portraits are available immediately without a server restart.

**Verified end-to-end** on Brunört, Kantarell, and Smultron (Smultron via the live `/api/discoveries` production path). Typical wall time 20–25 s, ~$0.14/species on first encounter (free on cache hit).

### ✓ Clickable Collection Cards
The grid cards in the Collection View open a `DetailSheet` bottom-sheet modal displaying all saved database fields (common name, scientific name, rarity, category, description, distribution, folklore history, fun facts, tag chips, plus the stylized portrait as a hero and the original observation as a thumbnail). A two-tap `Ta bort ur samling → Bekräfta borttagning` action `DELETE`s the discovery via `/api/discoveries/[id]` and refreshes the collection.

### ✓ Optimize & Scale Observed Images
The observation pipeline (`src/lib/upload.ts`) resizes uploads to a maximum of 800px on the longest edge and re-encodes them as WebP (quality 80) via `sharp` before writing to disk. Storage footprint and mobile load times are both substantially improved over the raw-uploads path.

### ✓ Dynamic GenAI Research Enrichment
For non-seed species (AUTO-ID), all descriptive content (Swedish description, folklore, distribution, fun facts) is generated dynamically on first encounter using the vision LLM during observation and saved to the database. No third-party API integrations are required.
