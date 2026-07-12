import { db } from "../src/lib/db";
import seedData from "../src/lib/data/seed-species.json";

type SeedEntry = (typeof seedData)[number];

const insertSpecies = db.prepare(`
  INSERT INTO species (id, name, scientific_name, category, rarity_tier, description, history, distribution, fun_fact, tags, text_status)
  VALUES (@id, @name, @scientific_name, @category, @rarity_tier, @description, @history, @distribution, @fun_fact, @tags, 'complete')
  ON CONFLICT(id) DO UPDATE SET
    name = @name,
    scientific_name = @scientific_name,
    category = @category,
    rarity_tier = @rarity_tier,
    description = @description,
    history = @history,
    distribution = @distribution,
    fun_fact = @fun_fact,
    tags = @tags,
    text_status = 'complete'
`);

const insertStage = db.prepare(`
  INSERT INTO species_stages (id, species_id, stage_name)
  VALUES (@id, @species_id, @stage_name)
  ON CONFLICT(id) DO UPDATE SET stage_name = @stage_name
`);

const insertForm = db.prepare(`
  INSERT INTO species_forms (id, species_id, form_name)
  VALUES (@id, @species_id, @form_name)
  ON CONFLICT(id) DO UPDATE SET form_name = @form_name
`);

const deleteStages = db.prepare(`DELETE FROM species_stages WHERE species_id = ?`);
const deleteForms = db.prepare(`DELETE FROM species_forms WHERE species_id = ?`);

function seed(): void {
  const tx = db.transaction((entries: SeedEntry[]) => {
    for (const entry of entries) {
      insertSpecies.run({
        id: entry.id,
        name: entry.name,
        scientific_name: entry.scientificName,
        category: entry.category,
        rarity_tier: entry.rarityTier,
        description: entry.description,
        history: entry.history ?? null,
        distribution: entry.distribution ?? null,
        fun_fact: entry.funFact,
        tags: JSON.stringify(entry.tags ?? []),
      });

      deleteStages.run(entry.id);
      for (const stageName of entry.stages ?? []) {
        insertStage.run({
          id: `${entry.id}:${stageName}`,
          species_id: entry.id,
          stage_name: stageName,
        });
      }

      deleteForms.run(entry.id);
      for (const formName of entry.forms ?? []) {
        insertForm.run({
          id: `${entry.id}:${formName}`,
          species_id: entry.id,
          form_name: formName,
        });
      }
    }
  });

  tx(seedData);

  const counts = {
    species: db.prepare(`SELECT COUNT(*) AS n FROM species`).get() as { n: number },
    stages: db.prepare(`SELECT COUNT(*) AS n FROM species_stages`).get() as { n: number },
    forms: db.prepare(`SELECT COUNT(*) AS n FROM species_forms`).get() as { n: number },
    byCategory: db
      .prepare(`SELECT category, COUNT(*) AS n FROM species GROUP BY category ORDER BY category`)
      .all() as { category: string; n: number }[],
  };

  console.log("Seed complete:");
  console.log(`  species: ${counts.species.n}`);
  console.log(`  species_stages: ${counts.stages.n}`);
  console.log(`  species_forms: ${counts.forms.n}`);
  console.log("  by category:");
  for (const row of counts.byCategory) {
    console.log(`    ${row.category}: ${row.n}`);
  }
}

seed();
