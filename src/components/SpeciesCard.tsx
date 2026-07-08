import type { SpeciesCategory } from "@/lib/species/lookup";
import { CATEGORY_META, indexFromSpeciesId } from "@/lib/species/categories";

export interface SpeciesCardData {
  speciesId: string;
  category: SpeciesCategory;
  rarityTier: string;
  name: string;
  scientificName: string;
  description: string;
  distribution: string | null;
  history: string | null;
  funFact: string;
  tags: string[] | null;
  /** Discovery-specific — null when locked (undiscovered). */
  discoveryId: string | null;
  observedImageUrl: string | null;
  stylizedImageUrl: string | null;
  observedAt: string | null;
  /** True when this species has not yet been discovered/photographed. */
  locked: boolean;
}

export function SpeciesCard({
  data,
  onClick,
}: {
  data: SpeciesCardData;
  onClick?: () => void;
}) {
  const meta = CATEGORY_META[data.category];
  const index = indexFromSpeciesId(data.speciesId);
  const portrait = data.stylizedImageUrl ?? data.observedImageUrl;

  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full text-left transition-transform active:scale-[0.98]"
    >
      {data.locked ? (
        <article className="relative flex w-full flex-col items-center justify-between rounded-3xl border border-dashed border-slate-300 bg-slate-50/50 p-3 text-center shadow-sm">
          <span className="absolute left-2 top-2 rounded-full bg-slate-200/50 px-1.5 py-0.5 text-[9px] font-bold text-slate-400">
            {index}
          </span>
          <div className="my-3 flex size-14 items-center justify-center rounded-full bg-slate-200/50 text-3xl silhouette">
            {meta.emoji}
          </div>
          <div className="w-full">
            <h4 className="truncate text-xs font-bold text-slate-400">???</h4>
            <p className="mt-0.5 text-[9px] font-bold uppercase tracking-wider text-slate-300">
              Oupptäckt
            </p>
          </div>
        </article>
      ) : (
        <article className="relative flex w-full flex-col items-center justify-between rounded-3xl border border-slate-100 bg-white p-3 text-center shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
          <span className="absolute left-2 top-2 rounded-full bg-slate-50 px-1.5 py-0.5 text-[9px] font-bold text-slate-400">
            {index}
          </span>
          <div
            className={`my-3 flex size-14 items-center justify-center overflow-hidden rounded-full text-3xl ${
              data.stylizedImageUrl
                ? `${meta.color} bg-gradient-to-b`
                : portrait
                  ? "bg-slate-100"
                  : "bg-slate-50"
            }`}
          >
            {portrait ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={portrait}
                alt={data.name}
                className={`size-full ${data.stylizedImageUrl ? "object-contain p-1" : "object-cover"}`}
                loading="lazy"
              />
            ) : (
              <span>{meta.emoji}</span>
            )}
          </div>
          <div className="w-full">
            <h4 className="truncate text-xs font-extrabold text-slate-800">{data.name}</h4>
            <p className="mt-0.5 truncate text-[9px] italic text-slate-400">
              {data.scientificName}
            </p>
          </div>
        </article>
      )}
    </button>
  );
}
