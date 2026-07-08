"use client";

import { useState } from "react";
import type { SpeciesCardData } from "@/components/SpeciesCard";

const RARITY_LABEL: Record<string, string> = {
  Common: "Vanlig",
  Uncommon: "Ovanlig",
  Rare: "Sällsynt",
  Elusive: "Legendarisk",
};

interface DetailSheetProps {
  discovery: SpeciesCardData;
  onClose: () => void;
  onDeleteSuccess: (discoveryId: string) => void;
}

export function DetailSheet({
  discovery,
  onClose,
  onDeleteSuccess,
}: DetailSheetProps) {
  const [isDeleting, setIsDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleDelete() {
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }

    setIsDeleting(true);
    setError(null);
    try {
      const res = await fetch(`/api/discoveries/${discovery.discoveryId}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Misslyckades att ta bort arten.");
      }
      onDeleteSuccess(discovery.discoveryId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Nätverksfel");
      setIsDeleting(false);
      setConfirmDelete(false);
    }
  }

  return (
    <div className="absolute inset-0 z-30 flex flex-col justify-end bg-black/60 backdrop-blur-sm">
      {/* Click outside to close (backdrop) */}
      <button
        type="button"
        onClick={onClose}
        className="absolute inset-0 -z-10 size-full cursor-default"
        aria-label="Stäng detaljvy"
      />

      <div
        className="max-h-[88vh] overflow-y-auto rounded-t-2xl border-t-2 border-neon/40 bg-obsidian-800 p-4 pb-6 shadow-2xl"
        role="dialog"
        aria-label={`Detaljer för ${discovery.name}`}
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-slate-600" />

        {error && (
          <div className="mb-3 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
            {error}
          </div>
        )}

        <div className="flex gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={discovery.observedImageUrl}
            alt={`Fotka av ${discovery.name}`}
            className="size-20 shrink-0 rounded-lg border border-white/10 bg-obsidian-700 object-cover"
          />
          <div className="min-w-0 flex-1">
            <div className="font-mono text-[10px] text-slate-500">
              {discovery.speciesId} · {RARITY_LABEL[discovery.rarityTier] ?? discovery.rarityTier}
            </div>
            <h2 className="truncate text-lg font-bold text-neon-300">
              {discovery.name}
            </h2>
            <p className="truncate text-xs italic text-slate-400">
              {discovery.scientificName}
            </p>
          </div>
        </div>

        {discovery.stylizedImageUrl && (
          <div className="mt-4 overflow-hidden rounded-xl border border-neon/20 bg-gradient-to-b from-obsidian-700 to-obsidian-900">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={discovery.stylizedImageUrl}
              alt={`Porträtt av ${discovery.name}`}
              className="mx-auto max-h-64 object-contain p-2"
            />
          </div>
        )}

        <dl className="mt-4 space-y-3 text-sm">
          <Field label="Beskrivning">{discovery.description}</Field>
          {discovery.distribution && (
            <Field label="Utbredning">{discovery.distribution}</Field>
          )}
          {discovery.history && (
            <Field label="Historia">{discovery.history}</Field>
          )}
          <Field label="Kuriosa">{discovery.funFact}</Field>

          {discovery.tags && discovery.tags.length > 0 && (
            <Field label="Taggar">
              <div className="flex flex-wrap gap-1">
                {discovery.tags.map((t) => (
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

        <div className="mt-6 flex flex-col gap-2">
          <div className="flex gap-3">
            <button
              type="button"
              disabled={isDeleting}
              onClick={handleDelete}
              className={`flex-1 rounded-lg border px-4 py-2.5 text-xs font-semibold transition-colors ${
                confirmDelete
                  ? "border-destructive bg-destructive text-white hover:bg-destructive-dark animate-pulse"
                  : "border-destructive/40 bg-destructive/10 text-destructive hover:bg-destructive/20"
              }`}
            >
              {isDeleting
                ? "Tar bort..."
                : confirmDelete
                  ? "Bekräfta borttagning"
                  : "Ta bort ur samling"}
            </button>
            <button
              type="button"
              disabled={isDeleting}
              onClick={onClose}
              className="flex-1 rounded-lg bg-neon px-4 py-2.5 text-xs font-semibold text-obsidian transition-colors hover:bg-neon-300"
            >
              Stäng
            </button>
          </div>
          {confirmDelete && (
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              className="w-full text-center text-[10px] font-mono text-slate-500 hover:text-slate-400"
            >
              Avbryt
            </button>
          )}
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
