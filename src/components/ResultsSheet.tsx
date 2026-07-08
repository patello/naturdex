"use client";

import { useState } from "react";
import type { IdentificationResult } from "@/components/ScannerView";
import type { SpeciesCategory } from "@/lib/species/lookup";
import {
  CATEGORY_META,
  RARITY_LABEL,
  RARITY_COLOR,
  indexFromSpeciesId,
} from "@/lib/species/categories";
import { Toast } from "./Toast";

type RevealState = "mystery" | "revealing" | "revealed";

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
  const isNew = discovery.isNewSpecies;
  const [state, setState] = useState<RevealState>(isNew ? "mystery" : "revealed");
  const [toast, setToast] = useState(false);

  const category = species.category as SpeciesCategory;
  const meta = CATEGORY_META[category];
  const index = indexFromSpeciesId(species.id);
  const revealed = state === "revealed";
  const mystery = state !== "revealed";

  function handleReveal() {
    setState("revealing");
    window.setTimeout(() => {
      setState("revealed");
      if (isNew) {
        setToast(true);
        window.setTimeout(() => setToast(false), 4000);
      }
    }, 650);
  }

  return (
    <div className="fixed inset-0 z-40 flex flex-col overflow-y-auto bg-white">
      <Toast
        show={toast}
        emoji={meta.emoji}
        message={`${species.name} registrerad i din NaturDex!`}
      />

      {/* Banner */}
      <div
        className={`relative flex h-48 shrink-0 flex-col justify-end p-6 text-white transition-colors duration-700 ${
          mystery ? "bg-slate-800" : meta.color
        }`}
      >
        <div className="relative z-10">
          <span className="rounded-full bg-white/20 px-2 py-0.5 text-xs font-bold tracking-widest">
            {index}
          </span>
          <h2 className="serif-title mt-1 text-3xl font-extrabold">
            {revealed ? species.name : "???"}
          </h2>
          <p className="mt-0.5 text-sm italic opacity-90">
            {revealed
              ? species.scientificName
              : "Klicka på rutan för att identifiera"}
          </p>
          {revealed && discovery.reObserved && !isNew && (
            <p className="mt-1 text-[10px] uppercase tracking-wider text-white/70">
              (uppdaterad)
            </p>
          )}
        </div>
        <div className="absolute inset-0 z-0 bg-gradient-to-t from-black/50 to-transparent" />
      </div>

      {/* Pedestal — only for new discoveries */}
      {isNew && (
        <div
          className="pointer-events-auto absolute z-30 flex w-48 flex-col items-center justify-center gap-1.5 rounded-[32px] p-4 shadow-2xl transition-all duration-700 ease-[cubic-bezier(0.25,1,0.5,1)]"
          style={{
            top: revealed ? "30px" : "180px",
            left: revealed ? "calc(100% - 70px)" : "50%",
            transform: revealed
              ? "translate(0, 0) scale(0.4)"
              : "translateX(-50%) scale(1)",
            backgroundColor: revealed ? "transparent" : undefined,
            boxShadow: revealed ? "none" : undefined,
          }}
          onClick={() => !revealed && handleReveal()}
        >
          {!revealed && (
            <>
              <span className="select-none text-[10px] font-extrabold uppercase tracking-wider text-amber-300 drop-shadow">
                Ny art upptäckt!
              </span>
              <span
                className={`my-1 text-6xl text-white transition-all duration-500 ${
                  mystery ? "silhouette" : "scale-150"
                }`}
              >
                {meta.emoji}
              </span>
              <span className="select-none text-[11px] font-extrabold uppercase tracking-widest text-white opacity-90 animate-pulse">
                Identifiera
              </span>
            </>
          )}
          {revealed && (
            <span className="scale-150 text-6xl">{meta.emoji}</span>
          )}
        </div>
      )}

      {/* Content */}
      <div
        className={`flex-1 space-y-5 bg-slate-50 p-6 transition-all duration-500 ${
          mystery ? "pointer-events-none blur-[2.5px] select-none" : ""
        }`}
      >
        <div className="overflow-hidden rounded-2xl border border-slate-100 bg-slate-100 shadow-sm">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={image.url}
            alt={species.name}
            className="mx-auto max-h-56 object-cover"
          />
        </div>

        <div className="grid grid-cols-3 gap-3">
          <FactStat label="Kategori" value={meta.label} valueClass="text-emerald-800" />
          <FactStat
            label="Sällsynthet"
            value={RARITY_LABEL[species.rarityTier] ?? species.rarityTier}
            valueClass={RARITY_COLOR[species.rarityTier] ?? "text-slate-700"}
          />
          <FactStat label="Metod" value="Fotoanalys" valueClass="text-slate-700" />
        </div>

        <Section title="Beskrivning" accent="text-emerald-700">
          {species.description}
        </Section>
        <Section title="Historik & Mytologi" accent="text-slate-500">
          {species.history}
        </Section>
        <Section title="Utbredning" accent="text-slate-500">
          {species.distribution}
        </Section>
        <Section title="Rolig Kuriosa" accent="text-orange-600" tone="amber">
          {species.funFact}
        </Section>

        {revealed && (
          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onDiscard}
              className="flex-1 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-bold text-red-600 transition hover:bg-red-100"
            >
              Förkasta
            </button>
            <button
              type="button"
              onClick={onSave}
              className="flex-1 rounded-xl bg-emerald-800 px-4 py-3 text-sm font-bold text-white transition hover:bg-emerald-700"
            >
              Spara i samlingen
            </button>
          </div>
        )}
      </div>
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

function Section({
  title,
  accent,
  tone,
  children,
}: {
  title: string;
  accent: string;
  tone?: "amber";
  children: React.ReactNode;
}) {
  return (
    <div
      className={`space-y-2 rounded-2xl border p-4 shadow-sm ${
        tone === "amber" ? "border-amber-200/50 bg-amber-50/50" : "border-slate-100 bg-white"
      }`}
    >
      <h3
        className={`text-xs font-extrabold uppercase tracking-wider ${accent}`}
      >
        {title}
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
