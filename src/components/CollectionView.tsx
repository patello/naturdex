"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { FaMagnifyingGlass, FaArrowRotateLeft } from "react-icons/fa6";
import { SpeciesCard, type SpeciesCardData } from "./SpeciesCard";
import { DetailSheet } from "./DetailSheet";
import { ResetConfirmModal } from "./ResetConfirmModal";
import type { SpeciesCategory } from "@/lib/species/lookup";
import { CATEGORY_META, CATEGORY_ORDER } from "@/lib/species/categories";

const FILTERS: { code: SpeciesCategory | "ALL"; label: string; emoji: string }[] = [
  { code: "ALL", label: "Alla", emoji: "" },
  ...CATEGORY_ORDER.map((c) => ({
    code: c,
    label: CATEGORY_META[c].label,
    emoji: CATEGORY_META[c].emoji,
  })),
];

export function CollectionView({ discoveries }: { discoveries: SpeciesCardData[] }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<SpeciesCategory | "ALL">("ALL");
  const [selected, setSelected] = useState<SpeciesCardData | null>(null);
  const [resetOpen, setResetOpen] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return discoveries.filter((d) => {
      if (filter !== "ALL" && d.category !== filter) return false;
      if (!q) return true;
      // Searching hides locked cards (prevents accidental name reveal).
      if (d.locked) return false;
      return (
        d.name.toLowerCase().includes(q) ||
        d.scientificName.toLowerCase().includes(q)
      );
    });
  }, [discoveries, query, filter]);

  function handleDeleteSuccess() {
    setSelected(null);
    router.refresh();
  }

  async function handleReset() {
    setResetting(true);
    setResetError(null);
    try {
      const res = await fetch("/api/discoveries", { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Nollställning misslyckades.");
      setResetOpen(false);
      router.refresh();
    } catch (err) {
      setResetError(err instanceof Error ? err.message : "Nätverksfel");
    } finally {
      setResetting(false);
    }
  }

  return (
    <div className="space-y-4 p-4">
      <div className="relative">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Sök djur, fåglar, växter..."
          className="w-full rounded-2xl border border-white/40 bg-white/85 py-2.5 pl-10 pr-4 text-sm shadow-sm backdrop-blur-md transition placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600"
        />
        <FaMagnifyingGlass className="absolute left-3.5 top-3 text-sm text-slate-500" />
      </div>

      <div className="-mx-4 flex gap-1 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {FILTERS.map((f) => (
          <button
            key={f.code}
            type="button"
            onClick={() => setFilter(f.code)}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold shadow-sm transition ${
              filter === f.code
                ? "bg-emerald-800 text-white"
                : "bg-white text-slate-700 hover:bg-slate-100"
            }`}
          >
            {f.emoji ? `${f.emoji} ${f.label}` : f.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState hasAny={discoveries.length > 0} />
      ) : (
        <div className="grid grid-cols-3 gap-3">
          {filtered.map((d) => (
            <SpeciesCard key={d.speciesId} data={d} onClick={() => setSelected(d)} />
          ))}
        </div>
      )}

      <div className="pb-2 pt-6 text-center">
        <button
          type="button"
          onClick={() => setResetOpen(true)}
          className="mx-auto flex items-center gap-1.5 text-xs font-semibold text-slate-500 transition hover:text-red-600"
        >
          <FaArrowRotateLeft /> Nollställ min samling
        </button>
      </div>

      {resetError && (
        <p className="text-center text-xs text-red-600">{resetError}</p>
      )}

      {selected && (
        <DetailSheet
          discovery={selected}
          onClose={() => setSelected(null)}
          onDeleteSuccess={handleDeleteSuccess}
        />
      )}

      <ResetConfirmModal
        open={resetOpen}
        onCancel={() => setResetOpen(false)}
        onConfirm={handleReset}
        resetting={resetting}
      />
    </div>
  );
}

function EmptyState({ hasAny }: { hasAny: boolean }) {
  return (
    <div className="mt-12 flex flex-col items-center justify-center gap-2 text-center text-slate-500">
      <div className="text-5xl opacity-40">🔍</div>
      <p className="text-sm">
        {hasAny ? "Inga träffar för denna sökning." : "Inga arter hittades."}
      </p>
    </div>
  );
}
