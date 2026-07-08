import { db } from "@/lib/db";
import { CollectionView } from "@/components/CollectionView";
import type { SpeciesCardData } from "@/components/SpeciesCard";
import type { SpeciesCategory } from "@/lib/species/lookup";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface CatalogRow {
  species_id: string;
  name: string;
  scientific_name: string;
  category: SpeciesCategory;
  rarity_tier: string;
  tags: string | null;
  description: string;
  distribution: string | null;
  history: string | null;
  fun_fact: string;
  discovery_id: string | null;
  observed_image_path: string | null;
  stylized_image_path: string | null;
  observed_at: string | null;
}

export default async function CollectionPage({
  searchParams,
}: {
  searchParams: Promise<{ cat?: string }>;
}) {
  const sp = await searchParams;
  const raw = sp.cat;
  const filter: SpeciesCategory | "ALL" =
    raw && raw.length === 1 && /^[BVTSDGF]$/.test(raw)
      ? (raw as SpeciesCategory)
      : "ALL";

  const rows = db
    .prepare(
      `SELECT s.id AS species_id, s.name, s.scientific_name,
              s.category, s.rarity_tier, s.tags,
              s.description, s.distribution, s.history, s.fun_fact,
              d.id AS discovery_id, d.observed_image_path, d.stylized_image_path, d.observed_at
         FROM species s
         LEFT JOIN discoveries d ON d.species_id = s.id
         ORDER BY s.id`,
    )
    .all() as CatalogRow[];

  const catalog: SpeciesCardData[] = rows.map((r) => {
    const discovered = r.discovery_id !== null;
    return {
      speciesId: r.species_id,
      category: r.category,
      rarityTier: r.rarity_tier,
      name: r.name,
      scientificName: r.scientific_name,
      description: r.description,
      distribution: r.distribution,
      history: r.history,
      funFact: r.fun_fact,
      tags: r.tags ? (JSON.parse(r.tags) as string[]) : null,
      discoveryId: r.discovery_id,
      observedImageUrl: r.observed_image_path,
      stylizedImageUrl: r.stylized_image_path,
      observedAt: r.observed_at,
      locked: !discovered,
    };
  });

  return <CollectionView discoveries={catalog} filter={filter} />;
}
