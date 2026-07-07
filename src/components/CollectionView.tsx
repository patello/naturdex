"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { SpeciesCard, type SpeciesCardData } from "./SpeciesCard";
import { DetailSheet } from "./DetailSheet";
import type { SpeciesCategory } from "@/lib/species/lookup";

const CATEGORIES: { code: SpeciesCategory | "ALL"; label: string }[] = [
  { code: "ALL", label: "Alla" },
  { code: "I", label: "Insekter" },
  { code: "V", label: "Växter" },
  { code: "T", label: "Träd" },
  { code: "S", label: "Svampar" },
  { code: "B", label: "Fåglar" },
  { code: "D", label: "Däggdjur" },
  { code: "G", label: "Groddjur" },
  { code: "F", label: "Fiskar" },
];

export function CollectionView({ discoveries }: { discoveries: SpeciesCardData[] }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<SpeciesCategory | "ALL">("ALL");
  const [selectedDiscovery, setSelectedDiscovery] = useState<SpeciesCardData | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return discoveries.filter((d) => {
      if (filter !== "ALL" && d.category !== filter) return false;
      if (!q) return true;
      return (
        d.name.toLowerCase().includes(q) ||
        d.scientificName.toLowerCase().includes(q)
      );
    });
  }, [discoveries, query, filter]);

  function handleDeleteSuccess() {
    setSelectedDiscovery(null);
    router.refresh();
  }

  return (
    <div className="mx-auto w-full max-w-md px-3 pb-4 pt-3">
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Sök arter…"
        className="w-full rounded-lg border border-white/10 bg-obsidian-800 px-3 py-2 text-sm placeholder:text-slate-500 focus:border-neon focus:outline-none"
      />

      <div className="-mx-3 mt-3 flex gap-1.5 overflow-x-auto px-3 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {CATEGORIES.map((c) => (
          <button
            key={c.code}
            type="button"
            onClick={() => setFilter(c.code)}
            className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium transition-colors ${
              filter === c.code
                ? "bg-neon text-obsidian"
                : "bg-obsidian-800 text-slate-400 hover:bg-obsidian-700"
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState totalCount={discoveries.length} />
      ) : (
        <div className="mt-4 grid grid-cols-3 gap-2">
          {filtered.map((d) => (
            <SpeciesCard
              key={d.discoveryId}
              data={d}
              onClick={() => setSelectedDiscovery(d)}
            />
          ))}
        </div>
      )}

      {selectedDiscovery && (
        <DetailSheet
          discovery={selectedDiscovery}
          onClose={() => setSelectedDiscovery(null)}
          onDeleteSuccess={handleDeleteSuccess}
        />
      )}
    </div>
  );
}

function EmptyState({ totalCount }: { totalCount: number }) {
  return (
    <div className="mt-12 flex flex-col items-center justify-center gap-2 text-center text-slate-500">
      <div className="text-5xl opacity-40">🎒</div>
      <p className="text-sm">
        {totalCount === 0
          ? "Din samling är tom. Gå till skannern och fotografera din första art!"
          : "Inga träffar för denna sökning."}
      </p>
    </div>
  );
}
