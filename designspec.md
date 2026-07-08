## "Codex for Swedish Nature" Progressive Web App (PWA)

This document serves as a complete technical specification and blueprint for an AI Agent to build **NaturDex**, a mobile-first, lightweight PWA that enables users to photograph Swedish flora and fauna, identify species using a multimodal LLM, and build a local database collection organized with a field-guide-inspired category, evolutionary stage, and biological form variation system.

## 0. MVP Scope & Non-Goals

**In scope for MVP:**
- 8 categories selectable; simple portrait + name cards only (no stage/form lock-slot UI for any category — see ROADMAP.md).
- Camera observation via `getUserMedia` with file-upload fallback.
- One discovery per `species_id` (deduped via UNIQUE index).
- Offline library browsing via service worker.
- Env-driven LLM provider (OpenAI-compatible). Default: Gemini 2.0 Flash.

**Explicitly out of scope (tracked in `ROADMAP.md`):**
- All stage/form taxonomies for ALL categories (including insects). The Zod schema, DB columns, and lock-slot UI are stubbed/empty in MVP.
- AI-rendered stylized species portraits (`stylized_image_path` stays NULL in MVP).
- Data export / backup / multi-device sync.
- GPS map view of past discoveries.
- Seed list beyond ~30 curated species.
- LLM-driven dynamic species research (Wikipedia/Artdatabanken enrichment).

## 1. System Architecture & Tech Stack

To ensure rapid "vibecoding" development, zero external system dependencies (except the LLM API), and local-first data storage, the application is built on a unified Next.js TypeScript stack.

```
+------------------------------------------------------------+
|                     Client (PWA Mobile UI)                 |
|       [Scanner & Camera Feed]     [My Collection Grid]     |
+---------------------+-------------------+------------------+
                      |                   ^
      Post Image Data |                   | Query Local Collections
                      v                   |
+---------------------+-------------------+------------------+
|                     Next.js Backend Server                 |
|   - API Routes / Server Actions                            |
|   - Vercel AI SDK (structured LLM inference)                |
|   - SQLite (Local Database File storage)                   |
|   - Local Filesystem Storage (photos & stylized images)    |
+---------------------+--------------------------------------+
                      |
                      | Invoke Chat Completion (Structured Vision JSON)
                      v
+---------------------+--------------------------------------+
|              Multimodal Vision LLM (env-driven)            |
|  Default: Gemini 2.0 Flash  |  Swap via OPENAI_BASE_URL    |
+------------------------------------------------------------+
```

### Stack Specifications:

- **Frontend Framework:** Next.js (App Router) with TypeScript.
    
- **Styling:** Tailwind CSS (Dark-themed, neon accent colors mimicking a sci-fi field codex).
    
- **Database:** SQLite via Better-SQLite3 (local file-based storage, zero-config).
    
- **AI SDK:** Vercel AI SDK (`ai` package) with `zod` for strict structured output validation.
    
- **Image Observation:** Native browser HTML5 `MediaDevices.getUserMedia()` (Camera API).
    
- **PWA Wrapper:** Service Workers and `manifest.json` for offline asset caching, standalone display, and add-to-homescreen capabilities.
    

## 2. Database Schema (SQLite)

The database must support the separation of a globally identified species index and the user's specific collection entries, accounting for evolutionary stages and biological variations (such as dimorphisms or castes).

```
-- 1. SPECIES TABLE
-- Contains cached data of every species ever encountered or pre-loaded.
CREATE TABLE IF NOT EXISTS species (
    id TEXT PRIMARY KEY,                       -- Format: 'I-001' (pre-loaded) or 'I-AUTO-532' (auto-generated)
    name TEXT NOT NULL,                        -- e.g., "Sjuprickig nyckelpiga"
    scientific_name TEXT NOT NULL,             -- e.g., "Coccinella septempunctata"
    category TEXT NOT NULL,                    -- Enum: 'I', 'V', 'T', 'S', 'B', 'D', 'G', 'F'
    rarity_tier TEXT NOT NULL,                 -- Enum: 'Common', 'Uncommon', 'Rare', 'Elusive'
    description TEXT NOT NULL,                 -- Evolutionary/biological summary (Markdown)
    history TEXT,                              -- Folklore, historical name roots, mythology (Markdown)
    distribution TEXT,                         -- Geographic presence in Sweden (Markdown)
    fun_fact TEXT NOT NULL,                    -- Pop culture or exciting fact
    tags TEXT NOT NULL,                        -- JSON stringified array (e.g., '["#kulturlandskap", "#predator"]')
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 2. SPECIES STAGES
-- Track possible development stages for a species (e.g., Egg -> Larva -> Pupa -> Imago)
CREATE TABLE IF NOT EXISTS species_stages (
    id TEXT PRIMARY KEY,
    species_id TEXT NOT NULL,
    stage_name TEXT NOT NULL,                  -- e.g., "Ägg", "Larv", "Puppa", "Fullvuxen"
    FOREIGN KEY(species_id) REFERENCES species(id) ON DELETE CASCADE
);

-- 3. SPECIES FORMS
-- Track physical forms / dimorphic variations (e.g., Male, Female, Queen, Worker, Normal)
CREATE TABLE IF NOT EXISTS species_forms (
    id TEXT PRIMARY KEY,
    species_id TEXT NOT NULL,
    form_name TEXT NOT NULL,                   -- e.g., "Hona", "Hane", "Arbetare", "Drottning", "Normal"
    FOREIGN KEY(species_id) REFERENCES species(id) ON DELETE CASCADE
);

-- 4. DISCOVERIES TABLE
-- Stores instances observed by the user, tracking specific stages and forms unlocked.
CREATE TABLE IF NOT EXISTS discoveries (
    id TEXT PRIMARY KEY,
    species_id TEXT NOT NULL,
    stage_name TEXT NOT NULL,                  -- Must match a value in species_stages
    form_name TEXT NOT NULL,                   -- Must match a value in species_forms
    observed_image_path TEXT NOT NULL,         -- Path to local original uploaded photo
    stylized_image_path TEXT,                  -- Optional stylized visual generated from prompt
    latitude REAL,                             -- Geolocation data
    longitude REAL,                            -- Geolocation data
    observed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(species_id) REFERENCES species(id) ON DELETE CASCADE
);
```

## 3. LLM Parsing & Structured Data Schema

When an image is submitted, the AI Server Action must use the Vercel AI SDK `generateObject` or `streamObject` function with a strict Zod validation schema. The prompt instructs the model to act as a **professional Swedish field biologist and field-guide narrator**.

### Category Code Mapping:

- `I` = Insects & Bugs (Insekter)
    
- `V` = Flowers & Plants (Växter & Blommor)
    
- `T` = Trees & Shrubs (Träd & Buskar)
    
- `S` = Mushrooms & Lichens (Svampar & Lavar)
    
- `B` = Birds (Fåglar - _Note: mapped as 'B' for Birds to leave 'F' for Fishes_)
    
- `D` = Mammals (Däggdjur)
    
- `G` = Amphibians & Reptiles (Groddjur & Kräldjur)
    
- `F` = Fishes & Aquatic Wildlife (Fiskar & Vattendjur)
    

### TypeScript Zod Schema (`/src/lib/schemas/extraction.ts`):

```
import { z } from 'zod';

export const SpeciesExtractionSchema = z.object({
  // Species identity. NO `id` field — backend assigns IDs deterministically (see §3.1).
  name: z.string().describe("Common Swedish name of the species. Correct capitalization."),
  scientificName: z.string().describe("Scientific Latin name. Used by the backend to match against the seed list."),
  isConfident: z.boolean().describe("Set to true ONLY if highly confident in name + scientificName + category. Backend uses this to decide whether to attempt seed lookup."),
  category: z.enum(['I', 'V', 'T', 'S', 'B', 'D', 'G', 'F']).describe("Taxonomic grouping code."),
  rarityTier: z.enum(['Common', 'Uncommon', 'Rare', 'Elusive']).describe("Rarity classification in Sweden based on natural abundance."),
  tags: z.array(z.string()).describe("Provide 3 to 5 classification tags starting with '#', such as #skogslevande, #predator, #giftig, #kulturlandskap, #nattaktiv, #fridlyst, #invasiv."),
  description: z.string().describe("A professional yet engaging summary of the species' physical traits, behaviors, and lifecycle. (Swedish, max 4 sentences)."),
  distribution: z.string().describe("Geographic distribution in Sweden, noting if they are southern, northern, or country-wide. (Swedish, max 2 sentences)."),
  history: z.string().describe("Etymology of names, Swedish folklore, mythological associations, or evolutionary history. (Swedish, max 3 sentences)."),
  funFact: z.string().describe("An ultra-specific, interesting evolutionary mechanism, behavior, or pop-culture fact about this species. (Swedish, max 2 sentences)."),
  
  // MVP NOTE: stage/form detection is disabled in MVP — see ROADMAP.md §1.
  // The fields below are kept in the schema so future prompts can opt back in
  // without a breaking change to the LLM contract, but the MVP system prompt
  // instructs the model to always return null / ["Normal"] / [] here, and the
  // backend ignores whatever it returns.
  detectedStage: z.enum(['Ägg', 'Larv', 'Puppa', 'Fullvuxen']).nullable().describe("ALWAYS null in MVP."),
  detectedForm: z.enum(['Hane', 'Hona', 'Arbetare', 'Drottning', 'Normal']).nullable().describe("ALWAYS 'Normal' in MVP."),

  allPossibleStages: z.array(z.string()).describe("ALWAYS [] in MVP."),
  allPossibleForms: z.array(z.string()).describe("ALWAYS ['Normal'] in MVP.")
});
```

### 3.1 Species ID Resolution Flow (Backend)

The LLM does **not** assign species IDs. The backend resolves IDs deterministically:

1. **LLM emits** `name`, `scientificName`, `category`, and an `isConfident` flag.
2. **Backend lookup** (`src/lib/species/lookup.ts`):
   - If `isConfident === true`, match `scientificName` (case-insensitive) against `src/lib/data/seed-species.json`.
   - Match hit → use the seed's fixed ID (e.g. `I-001`).
   - Match miss OR `isConfident === false` → assign `[CAT]-AUTO-[NNN]` from a per-category counter table.
3. **First-encounter side effects** (only when the species row is newly inserted):
   - Insert into `species` with the resolved ID.
   - Insert each value of `allPossibleStages` into `species_stages`.
   - Insert each value of `allPossibleForms` into `species_forms`.
   - These tables are the source of truth for rendering locked sub-slots in the Collection Grid.

### 3.2 Seed Species File

`src/lib/data/seed-species.json` is a curated list of ~30 common Swedish species across categories. Each entry pre-assigns the stable ID and supplies canonical Swedish names so the LLM never has to invent one. Format:

```json
[
  {
    "id": "I-001",
    "name": "Sjuprickig nyckelpiga",
    "scientificName": "Coccinella septempunctata",
    "category": "I",
    "rarityTier": "Common",
    "stages": ["Ägg", "Larv", "Puppa", "Fullvuxen"],
    "forms": ["Normal"]
  }
]
```

## 4. UI/UX Interface Specifications (Mobile-First)

The design must fit mobile phone dimensions perfectly, omitting traditional browser frames when launched from the home screen. It uses a light "Naturalist field codex" visual language inspired by a classic field journal:

- **Page Backdrop (desktop gutters):** Deep Slate (`#0f172a`) — only visible outside the centered `max-w-md` app column on larger screens.

- **App Canvas:** Soft pale green-gray (`#e2e7e2`) — the base surface of the app column.

- **Header Band:** Emerald-900 (`#064e3b`) — the solid top brand strip.

- **Primary Accent:** Emerald-800 (`#065f46`) for active states, filter pills, and primary actions.

- **Brand Accent:** Orange-500 (`#f97316`) for the "Dex" wordmark segment and the seedling discovery indicator.

- **Rarity Accent:** Amber-600 (`#d97706`) for rarity callouts.

- **Cards:** White (`#ffffff`) with slate-100 (`#f1f5f9`) hairline borders.

- **Text:** Slate-800 (`#1e293b`) primary, slate-500 (`#64748b`) muted.

- **Warning/Destructive:** Red-600 (`#dc2626`) for cancellation or deletion.

- **Typography:** Plus Jakarta Sans (body) + Playfair Display (display/serif titles).

- **Icons:** `react-icons` (FontAwesome set) — bundled locally so the PWA stays offline-capable (no CDN).
    

### Component 1: The Global Header

- A persistent, sticky top bar displaying the **NaturDex** Logo, active GPS indicator dot, and current collection count relative to Sweden's known species database (e.g., `🏆 12 / 60 000 arter`).
    
- A bottom navigation bar with simple icon tabs: `[📸 Scanner]` and `[🎒 My Collection]`.
    

### Component 2: The Scanner View (`/scanner`)

- **Live Viewport:** An absolute-positioned camera box with overlayed neon bracket corners to guide framing.
    
- **Controls:**
    
    - A large center shutter button to observation images.
        
    - An alternate file-upload icon button to pick pre-existing images from local storage.
        
- **Processing Layer:** When uploading, a progress bar appears: `ANALYZING SPECIES IN PHOTO... (75%)`. Below, display log details like: `[*] Running ${OPENAI_MODEL}...` and `[*] Mapping biological stages...`.
    
- **Results Panel (Sheet modal sliding from the bottom):**
    
    - Shows the parsed metadata cleanly structured.
        
    - Highlights the newly detected `Stage` (e.g., `[Larv]`) and `Form` (e.g., `[Normal]`).
        
    - Features large action buttons:
        
        $$SPARA I SAMLINGEN$$
        
        (Green, triggers DB persistence and local storage saving) and
        
        $$FÖRKASTA$$
        
        (Red, cancels and returns to live viewfinder).
        

### Component 3: The Library Collection View (`/collection`)

- **Search and Filter Panel:**
    
    - A responsive text search bar: `Sök arter...`
        
    - A horizontal scrolling chip row for quick filters by category (Insects `I`, Plants `V`, Birds `B`, Fishes `F`, etc.) using minimalist custom icons.
        
- **Grid Layout:** A 3-column scrolling grid showing cards of discovered species.
    
    - Each card features a round portrait of the species, its designated ID tag (e.g. `I-001`), and its common name.
        
    - **Grayed-out/Locked Slots:** Visual indicators showing undiscovered forms/stages. For example, if the user has unlocked _Nässelfjäril (Fullvuxen)_, display small sub-circles for _(Ägg)_, _(Larv)_, and _(Puppa)_ greyed-out with a padlock icon to encourage completion. **DISABLED in MVP** — no lock sub-slots rendered for any category. See ROADMAP.md §1 for re-enablement plan.
        

## 5. PWA Configuration Requirements

To allow installation onto iOS/Android homescreens and enable offline library browsing, the agent must generate the following structural static assets:

### 1. `manifest.json` (`/public/manifest.json`)

```
{
  "name": "NaturDex",
  "short_name": "NaturDex",
  "description": "Fotografera, identifiera och samla arter i den svenska naturen.",
  "start_url": "/",
  "display": "standalone",
  "background_color": "#0B0F19",
  "theme_color": "#10B981",
  "orientation": "portrait-primary",
  "icons": [
    {
      "src": "/icons/icon-192x192.png",
      "sizes": "192x192",
      "type": "image/png"
    },
    {
      "src": "/icons/icon-512x512.png",
      "sizes": "512x512",
      "type": "image/png"
    }
  ]
}
```

### 2. Service Worker (`/public/sw.js`)

- Must intercept network fetch requests.
    
- **App-shell precache:** a small, static list of stable URLs (manifest, icons, offline fallback page) is precached on install. Do NOT precache hashed Next.js chunks — their names change per build.
    
- **Runtime caching (stale-while-revalidate):** navigation requests and static assets (`/_next/static/*`) are served from cache first, then revalidated in the background. Instant loads on flaky rural connections without the cache-poisoning risk of pure cache-first.
    
- Falls back to the cached app shell when no internet connection is detected.
    
- `/public/uploads/*` photos are already local files; no SW caching layer needed for them.
    

## 6. Execution Milestones for AI Agent

1. **Phase 1: Database & Core Server Actions Setup.** Set up the SQLite file connection, initialize tables, and test querying of species and discovery relational items.
    
2. **Phase 2: LLM Service Integration.** Implement the Vercel AI SDK wrapper using the `SpeciesExtractionSchema`. Write a robust, localized system prompt guiding the vision model to categorize Swedish wildlife properly.
    
3. **Phase 3: Camera Observation & Upload Pipeline.** Build the camera interface and upload API. Ensure pictures are written directly to local folder paths and logged inside the SQLite database.
    
4. **Phase 4: Responsive UI Build.** Implement the Tailwind CSS dark interface, incorporating the mobile-first layouts, filter views, and greyed-out lock metrics.
    
5. **Phase 5: PWA Deployment Hookups.** Inject the web app manifest and register the service worker for full offline loading support.