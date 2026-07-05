# NaturDex — Roadmap (Out-of-MVP)

Items deferred per §0 of `designspec.md`. Ordered roughly by user value, not by difficulty.

## 1. Stages & Forms (all categories — deferred from MVP)
**MVP ships without any stage/form UI** for any category. The Zod schema, DB columns, and lock-slot slot UI are stubbed/empty in MVP and re-enabled here.

Planned per-category vocabularies (sketch):

| Category | Stages | Forms |
|---|---|---|
| `I` Insects (holometabolous) | Ägg, Larv, Puppa, Fullvuxen | Hane, Hona, Arbetare, Drottning, Normal |
| `I` Insects (hemimetabolous — dragonflies, true bugs) | Ägg, Nymf, Fullvuxen | Hane, Hona |
| `V` Plants | Frö, Groddplanta, Vuxen, Blommande, Frösättande | — |
| `T` Trees | Plantor, Ung träd, Vuxet träd | — |
| `S` Mushrooms | Primordium, Ungt fruktkropp, Vuxet fruktkropp | — |
| `B` Birds | Ägg, Unge, Flygg, Vuxen | Hane, Hona, Juvenil |
| `D` Mammals | Ung, Vuxen | Hane, Hona |
| `G` Amphibians/Reptiles | Ägg, Yngel/Larv, Ung, Vuxen | Hane, Hona |
| `F` Fish | Ägg, Yngel, Ungfisk, Vuxen | Hane, Hona |

Implementation: populate `species_stages` / `species_forms` in the seed file, re-enable the lock-slot UI in the Collection Grid (gated per category), update the LLM system prompt to actually request `detectedStage` / `detectedForm`, and gate the discoveries dedupe index on `(species_id, stage_name, form_name)` instead of just `species_id`.

## 2. AI-rendered stylized species portraits
The `discoveries.stylized_image_path` column exists in the schema but is populated as `NULL` in MVP. Planned: a second LLM/image-model pass on observation that generates a stylized sci-fi field codex-style portrait from the original photo. Likely a separate `/api/stylize` route + async job (so the observation flow isn't blocked). Model TBD (Gemini image gen, DALL-E, or local SDXL).

## 3. Data export / backup
Local SQLite is a single point of failure. Planned:
- JSON export of full DB (`species`, `discoveries`, stage/form tables) as a single `.json` download.
- Optional re-import on a new device.
- Maybe optional WebDAV / S3 nightly backup hook.

## 4. Multi-device sync
Not in MVP — PWA is single-device local-first. Future options to evaluate: CRDT-backed sync, Supabase, or a self-hosted sync server. Out of scope until usage patterns justify it.

## 5. GPS map view
`discoveries.latitude` / `longitude` are observed but only shown as raw coords. Planned: a `/map` route with a clustered pin view (Leaflet + OpenStreetMap tiles, cacheable via SW for offline browse).

## 6. Expanded seed list
~30 curated species at MVP. Planned: extend to the SLU Artdatabanken "common species" subset (a few hundred), still hand-curated for stable IDs. Bulk import path TBD.

## 7. Dynamic LLM research enrichment
For non-seed AUTO-ID species, the description/history/fun_fact fields are LLM-generated at first encounter. Planned: optional enrichment pass that pulls from Wikipedia / Artdatabanken APIs to verify and supplement the LLM output, with a "verified" badge in the UI.

## 8. Accessibility pass
MVP targets functional mobile UI only. Planned: WCAG AA contrast audit, screen-reader labels for camera flow, keyboard navigation for the collection grid, reduced-motion variant of the scanner overlay animations.

## 9. Localization
UI text is Swedish-only. Planned: English locale toggle (descriptions stay Swedish since they come from the LLM seed prompt).
