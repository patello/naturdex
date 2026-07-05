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
  return db;
}

export const db = globalForDb.__naturdex_db ?? createDb();
if (process.env.NODE_ENV !== "production") {
  globalForDb.__naturdex_db = db;
}
