import { db } from "@/lib/db";
import { CollectionView } from "@/components/CollectionView";
import type { SpeciesCardData } from "@/components/SpeciesCard";
import type { SpeciesCategory } from "@/lib/species/lookup";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface DiscoveryRow {
  id: string;
  observed_image_path: string;
  stylized_image_path: string | null;
  observed_at: string;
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
}

export default function CollectionPage() {
  const rows = db
    .prepare(
      `SELECT d.id, d.observed_image_path, d.stylized_image_path, d.observed_at,
              s.id AS species_id, s.name, s.scientific_name,
              s.category, s.rarity_tier, s.tags,
              s.description, s.distribution, s.history, s.fun_fact
         FROM discoveries d
         JOIN species s ON d.species_id = s.id
         ORDER BY d.observed_at DESC`,
    )
    .all() as DiscoveryRow[];

  const discoveries: SpeciesCardData[] = rows.map((r) => ({
    discoveryId: r.id,
    speciesId: r.species_id,
    name: r.name,
    scientificName: r.scientific_name,
    category: r.category,
    rarityTier: r.rarity_tier,
    imageUrl: r.stylized_image_path ?? r.observed_image_path,
    observedImageUrl: r.observed_image_path,
    stylizedImageUrl: r.stylized_image_path,
    observedAt: r.observed_at,
    tags: r.tags ? (JSON.parse(r.tags) as string[]) : null,
    description: r.description,
    distribution: r.distribution,
    history: r.history,
    funFact: r.fun_fact,
  }));

  return <CollectionView discoveries={discoveries} />;
}
