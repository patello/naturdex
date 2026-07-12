import Database from "better-sqlite3";
import path from "node:path";

const globalForDb = globalThis as unknown as {
  __naturdex_db?: Database.Database;
};

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS species (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    scientific_name TEXT NOT NULL,
    category TEXT NOT NULL,
    rarity_tier TEXT NOT NULL,
    description TEXT NOT NULL,
    history TEXT,
    distribution TEXT,
    fun_fact TEXT NOT NULL,
    tags TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS species_stages (
    id TEXT PRIMARY KEY,
    species_id TEXT NOT NULL,
    stage_name TEXT NOT NULL,
    FOREIGN KEY(species_id) REFERENCES species(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS species_forms (
    id TEXT PRIMARY KEY,
    species_id TEXT NOT NULL,
    form_name TEXT NOT NULL,
    FOREIGN KEY(species_id) REFERENCES species(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS discoveries (
    id TEXT PRIMARY KEY,
    species_id TEXT NOT NULL,
    stage_name TEXT,
    form_name TEXT NOT NULL,
    observed_image_path TEXT NOT NULL,
    stylized_image_path TEXT,
    latitude REAL,
    longitude REAL,
    observed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(species_id) REFERENCES species(id) ON DELETE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_discoveries_dedup
    ON discoveries(species_id, IFNULL(stage_name, ''), form_name);
`;

function createDb(): Database.Database {
  const dbPath = process.env.DB_PATH
    ? path.resolve(process.env.DB_PATH)
    : path.resolve(process.cwd(), "naturdex.db");
  const db = new Database(dbPath);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.exec(SCHEMA_SQL);
  migrate(db);
  return db;
}

/**
 * Lightweight additive migrations. Each step is idempotent and guarded so it
 * only runs if the column/table is missing. The text_status column tracks
 * whether species prose has been generated successfully ('complete') or is
 * awaiting a manual retry ('pending' — see ROADMAP.md).
 */
function migrate(db: Database.Database): void {
  const speciesCols = db.pragma("table_info(species)") as { name: string }[];
  if (!speciesCols.some((c) => c.name === "text_status")) {
    db.exec(
      "ALTER TABLE species ADD COLUMN text_status TEXT NOT NULL DEFAULT 'complete'",
    );
  }
}

export const db = globalForDb.__naturdex_db ?? createDb();
if (process.env.NODE_ENV !== "production") {
  globalForDb.__naturdex_db = db;
}
