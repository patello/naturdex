import type { SpeciesCategory } from "@/lib/species/lookup";

export interface SpeciesCardData {
  discoveryId: string;
  speciesId: string;
  name: string;
  scientificName: string;
  category: SpeciesCategory;
  rarityTier: string;
  /** Display image — prefers stylized portrait when available. */
  imageUrl: string;
  /** Original user-observed photo. */
  observedImageUrl: string;
  /** Transparent-background stylized portrait, if generated. */
  stylizedImageUrl: string | null;
  observedAt: string;
  tags: string[] | null;
  description: string;
  distribution: string | null;
  history: string | null;
  funFact: string;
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

export function SpeciesCard({
  data,
  onClick,
}: {
  data: SpeciesCardData;
  onClick?: () => void;
}) {
  const rarityClass = RARITY_COLOR[data.rarityTier] ?? "border-slate-600";
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full text-left transition-transform active:scale-[0.98] focus:outline-none"
    >
      <article
        className={`relative flex flex-1 flex-col overflow-hidden rounded-lg border-2 bg-obsidian-800 ${rarityClass}`}
      >
        <div
          className={`aspect-square w-full overflow-hidden ${
            data.stylizedImageUrl
              ? "bg-gradient-to-b from-obsidian-700 to-obsidian-900"
              : "bg-obsidian-700"
          }`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={data.imageUrl}
            alt={data.name}
            className={`size-full ${
              data.stylizedImageUrl ? "object-contain p-1.5" : "object-cover"
            }`}
            loading="lazy"
          />
        </div>
        <div className="flex-1 p-2">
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
    </button>
  );
}
