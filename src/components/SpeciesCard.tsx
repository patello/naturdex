import type { SpeciesCategory } from "@/lib/species/lookup";

export interface SpeciesCardData {
  discoveryId: string;
  speciesId: string;
  name: string;
  scientificName: string;
  category: SpeciesCategory;
  rarityTier: string;
  imageUrl: string;
  observedAt: string;
  tags: string[] | null;
}

const RARITY_COLOR: Record<string, string> = {
  Common: "border-slate-600",
  Uncommon: "border-neon",
  Rare: "border-purple-400",
  Elusive: "border-amber-400",
};

const CATEGORY_LABEL: Record<SpeciesCategory, string> = {
  I: "Insekt",
  V: "Växt",
  T: "Träd",
  S: "Svamp",
  B: "Fågel",
  D: "Däggdjur",
  G: "Groddjur",
  F: "Fisk",
};

export function SpeciesCard({ data }: { data: SpeciesCardData }) {
  const rarityClass = RARITY_COLOR[data.rarityTier] ?? "border-slate-600";
  return (
    <article
      className={`relative overflow-hidden rounded-lg border-2 bg-obsidian-800 ${rarityClass}`}
    >
      <div className="aspect-square w-full overflow-hidden bg-obsidian-700">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={data.imageUrl}
          alt={data.name}
          className="size-full object-cover"
          loading="lazy"
        />
      </div>
      <div className="p-2">
        <div className="flex items-center justify-between text-[10px] font-mono text-slate-500">
          <span>{data.speciesId}</span>
          <span className="text-neon-300">{CATEGORY_LABEL[data.category]}</span>
        </div>
        <h3 className="mt-0.5 truncate text-xs font-semibold leading-tight">
          {data.name}
        </h3>
        <p className="truncate text-[10px] italic text-slate-500">
          {data.scientificName}
        </p>
      </div>
    </article>
  );
}
