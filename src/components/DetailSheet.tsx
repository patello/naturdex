"use client";

import { useState } from "react";
import {
  FaXmark,
  FaFeatherPointed,
  FaScroll,
  FaLightbulb,
  FaCamera,
} from "react-icons/fa6";
import type { SpeciesCardData } from "@/components/SpeciesCard";
import {
  CATEGORY_META,
  RARITY_LABEL,
  RARITY_COLOR,
  indexFromSpeciesId,
} from "@/lib/species/categories";

interface DetailSheetProps {
  discovery: SpeciesCardData;
  onClose: () => void;
  onDeleteSuccess: (discoveryId: string) => void;
}

export function DetailSheet({ discovery, onClose, onDeleteSuccess }: DetailSheetProps) {
  const [isDeleting, setIsDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const locked = discovery.locked;
  const meta = CATEGORY_META[discovery.category];
  const index = indexFromSpeciesId(discovery.speciesId);
  const portrait = discovery.stylizedImageUrl ?? discovery.observedImageUrl;

  async function handleDelete() {
    if (!discovery.discoveryId) return;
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
      if (!res.ok) throw new Error(data.error || "Misslyckades att ta bort arten.");
      onDeleteSuccess(discovery.discoveryId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Nätverksfel");
      setIsDeleting(false);
      setConfirmDelete(false);
    }
  }

  return (
    <div className="fixed inset-0 z-40 flex flex-col overflow-y-auto bg-white">
      {/* Banner */}
      <div
        className={`relative flex h-48 shrink-0 flex-col justify-end p-6 text-white ${
          locked ? "bg-slate-800" : meta.color
        }`}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute right-5 top-5 z-50 flex size-9 items-center justify-center rounded-full bg-black/30 text-white transition hover:bg-black/55"
          aria-label="Stäng detaljvy"
        >
          <FaXmark className="text-lg" />
        </button>
        <div className="relative z-10">
          <span className="rounded-full bg-white/20 px-2 py-0.5 text-xs font-bold tracking-widest">
            {index}
          </span>
          <h2 className="serif-title mt-1 text-3xl font-extrabold">
            {locked ? "???" : discovery.name}
          </h2>
          <p className="mt-0.5 text-sm italic opacity-90">
            {locked ? "Oupptäckt art" : discovery.scientificName}
          </p>
        </div>
        <div className="absolute inset-0 z-0 bg-gradient-to-t from-black/50 to-transparent" />
      </div>

      {locked ? (
        <div className="flex-1 space-y-4 bg-slate-50 p-6">
          <div className="rounded-2xl border border-slate-100 bg-white p-6 text-center shadow-sm">
            <div className="mx-auto mb-3 flex size-16 items-center justify-center rounded-full bg-slate-100 text-4xl silhouette">
              {meta.emoji}
            </div>
            <p className="text-sm leading-relaxed text-slate-600">
              Denna art har inte upptäckts ännu. Fotografera den med kameran för att
              lägga till den i din samling.
            </p>
          </div>
        </div>
      ) : (
        <div className="flex-1 space-y-5 bg-slate-50 p-6">
          {portrait && (
            <div
              className={`overflow-hidden rounded-2xl border border-slate-100 shadow-sm ${
                discovery.stylizedImageUrl ? meta.color : "bg-slate-100"
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={portrait}
                alt={`Porträtt av ${discovery.name}`}
                className={`mx-auto max-h-56 ${
                  discovery.stylizedImageUrl ? "object-contain p-2" : "object-cover"
                }`}
              />
            </div>
          )}

          {/* 3-up fact cards */}
          <div className="grid grid-cols-3 gap-3">
            <FactStat label="Kategori" value={meta.label} valueClass="text-emerald-800" />
            <FactStat
              label="Sällsynthet"
              value={RARITY_LABEL[discovery.rarityTier] ?? discovery.rarityTier}
              valueClass={RARITY_COLOR[discovery.rarityTier] ?? "text-slate-700"}
            />
            <FactStat label="Metod" value="Fotoanalys" valueClass="text-slate-700" />
          </div>

          <RichCard icon={<FaFeatherPointed />} title="Beskrivning" accent="text-emerald-700">
            {discovery.description}
          </RichCard>

          {discovery.history && (
            <RichCard icon={<FaScroll />} title="Historik & Mytologi" accent="text-slate-500">
              {discovery.history}
            </RichCard>
          )}

          <RichCard
            icon={<FaLightbulb />}
            title="Rolig Kuriosa"
            accent="text-orange-600"
            tone="amber"
          >
            {discovery.funFact}
          </RichCard>

          {discovery.distribution && (
            <RichCard icon={<FaScroll />} title="Utbredning" accent="text-slate-500">
              {discovery.distribution}
            </RichCard>
          )}

          {discovery.observedImageUrl && (
            <div className="flex items-center gap-3 rounded-2xl border border-slate-100 bg-white p-3 shadow-sm">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={discovery.observedImageUrl}
                alt={`Fotka av ${discovery.name}`}
                className="size-12 shrink-0 rounded-lg border border-slate-100 object-cover"
              />
              <div className="text-xs text-slate-500">
                <FaCamera className="mb-0.5 mr-1.5 inline text-slate-400" />
                Originalfotografi
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-2xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-600">
              {error}
            </div>
          )}

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              disabled={isDeleting}
              onClick={handleDelete}
              className={`flex-1 rounded-xl px-4 py-2.5 text-xs font-bold transition ${
                confirmDelete
                  ? "animate-pulse bg-red-600 text-white"
                  : "border border-red-200 bg-red-50 text-red-600 hover:bg-red-100"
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
              className="flex-1 rounded-xl bg-emerald-800 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-emerald-700"
            >
              Stäng
            </button>
          </div>
          {confirmDelete && (
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              className="w-full text-center text-[10px] text-slate-500 hover:text-slate-700"
            >
              Avbryt
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function FactStat({
  label,
  value,
  valueClass,
}: {
  label: string;
  value: string;
  valueClass: string;
}) {
  return (
    <div className="rounded-2xl border border-slate-100 bg-white p-3 text-center shadow-sm">
      <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">{label}</p>
      <p className={`mt-1 text-xs font-bold ${valueClass}`}>{value}</p>
    </div>
  );
}

function RichCard({
  icon,
  title,
  accent,
  tone,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  accent: string;
  tone?: "amber";
  children: React.ReactNode;
}) {
  return (
    <div
      className={`space-y-2 rounded-2xl border p-4 shadow-sm ${
        tone === "amber"
          ? "border-amber-200/50 bg-amber-50/50"
          : "border-slate-100 bg-white"
      }`}
    >
      <h3
        className={`flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider ${accent}`}
      >
        {icon} {title}
      </h3>
      <p
        className={`text-sm leading-relaxed ${
          tone === "amber" ? "font-semibold text-amber-900" : "text-slate-600"
        }`}
      >
        {children}
      </p>
    </div>
  );
}
