"use client";

import type { IdentificationResult } from "@/components/ScannerView";

const RARITY_LABEL: Record<string, string> = {
  Common: "Vanlig",
  Uncommon: "Ovanlig",
  Rare: "Sällsynt",
  Elusive: "Legendarisk",
};

export function ResultsSheet({
  result,
  onSave,
  onDiscard,
}: {
  result: IdentificationResult;
  onSave: () => void;
  onDiscard: () => void;
}) {
  const { species, discovery, image } = result;
  return (
    <div className="absolute inset-0 z-30 flex flex-col justify-end bg-black/60 backdrop-blur-sm">
      <div
        className="max-h-[88vh] overflow-y-auto rounded-t-2xl border-t-2 border-neon/40 bg-obsidian-800 p-4 pb-6 shadow-2xl"
        role="dialog"
        aria-label="Identifieringsresultat"
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-slate-600" />

        <div className="flex gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={image.url}
            alt={species.name}
            className="size-20 shrink-0 rounded-lg border border-white/10 object-cover"
          />
          <div className="min-w-0 flex-1">
            <div className="font-mono text-[10px] text-slate-500">
              {species.id} · {RARITY_LABEL[species.rarityTier] ?? species.rarityTier}
              {discovery.isNewSpecies && (
                <span className="ml-2 rounded-sm bg-neon/20 px-1 text-neon-300">
                  NY ART
                </span>
              )}
              {discovery.reObserved && (
                <span className="ml-2 text-slate-500">uppdaterad</span>
              )}
            </div>
            <h2 className="truncate text-lg font-bold text-neon-300">
              {species.name}
            </h2>
            <p className="truncate text-xs italic text-slate-400">
              {species.scientificName}
            </p>
          </div>
        </div>

        <dl className="mt-4 space-y-3 text-sm">
          <Field label="Beskrivning">{species.description}</Field>
          <Field label="Utbredning">{species.distribution}</Field>
          <Field label="Historia">{species.history}</Field>
          <Field label="Kuriosa">{species.funFact}</Field>
          {species.tags.length > 0 && (
            <Field label="Taggar">
              <div className="flex flex-wrap gap-1">
                {species.tags.map((t) => (
                  <span
                    key={t}
                    className="rounded-full bg-obsidian-700 px-2 py-0.5 text-[11px] text-neon-300"
                  >
                    {t}
                  </span>
                ))}
              </div>
            </Field>
          )}
        </dl>

        <div className="mt-5 flex gap-3">
          <button
            type="button"
            onClick={onDiscard}
            className="flex-1 rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm font-semibold text-destructive transition-colors hover:bg-destructive/20"
          >
            Förkasta
          </button>
          <button
            type="button"
            onClick={onSave}
            className="flex-1 rounded-lg bg-neon px-4 py-3 text-sm font-semibold text-obsidian transition-colors hover:bg-neon-300"
          >
            Spara i samlingen
          </button>
        </div>
      </div>
    </div>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <dt className="mb-0.5 font-mono text-[10px] uppercase tracking-widest text-slate-500">
        {label}
      </dt>
      <dd className="text-slate-200">{children}</dd>
    </div>
  );
}
