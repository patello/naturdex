"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ScannerCamera } from "@/components/ScannerCamera";
import { SpeciesSheet } from "@/components/SpeciesSheet";
import type { SpeciesCardData } from "@/components/SpeciesCard";
import type { SpeciesCategory } from "@/lib/species/lookup";

export interface IdentificationResult {
  discovery: {
    discoveryId: string;
    speciesId: string;
    isNewSpecies: boolean;
    reObserved: boolean;
    observedAt: string;
  };
  species: {
    id: string;
    name: string;
    scientificName: string;
    category: string;
    rarityTier: string;
    description: string;
    distribution: string | null;
    history: string | null;
    funFact: string;
    tags: string[];
    textStatus?: string;
  };
  image: { url: string; mimeType: string; size: number };
  stylized?: { ok: boolean; url: string | null; error?: string };
}

function resultToSheetData(result: IdentificationResult): SpeciesCardData {
  const { species, discovery, image } = result;
  return {
    speciesId: species.id,
    name: species.name,
    scientificName: species.scientificName,
    category: species.category as SpeciesCategory,
    rarityTier: species.rarityTier,
    description: species.description,
    distribution: species.distribution,
    history: species.history,
    funFact: species.funFact,
    tags: species.tags,
    discoveryId: discovery.discoveryId,
    observedImageUrl: image.url,
    stylizedImageUrl: result.stylized?.url ?? null,
    observedAt: discovery.observedAt,
    locked: false,
  };
}

type Status = "idle" | "processing" | "results";

export function ScannerView() {
  const router = useRouter();
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<IdentificationResult | null>(null);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (status !== "processing") return;
    const start = Date.now();
    const id = window.setInterval(() => {
      const elapsed = Date.now() - start;
      const pct = Math.min(95, Math.round(elapsed / 100));
      setProgress(pct);
    }, 100);
    return () => window.clearInterval(id);
  }, [status]);

  async function handleSubmit(blob: Blob) {
    setStatus("processing");
    setProgress(0);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("image", blob, "observation.jpg");

      const res = await fetch("/api/discoveries", {
        method: "POST",
        body: fd,
      });
      const data = (await res.json()) as
        | IdentificationResult
        | { error: string };
      if (!res.ok || "error" in data) {
        setError("error" in data ? data.error : `HTTP ${res.status}`);
        setStatus("idle");
        return;
      }
      setResult(data);
      setProgress(100);
      setStatus("results");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Nätverksfel");
      setStatus("idle");
    }
  }

  async function handleDiscard() {
    if (result?.discovery.discoveryId) {
      try {
        await fetch(`/api/discoveries/${result.discovery.discoveryId}`, {
          method: "DELETE",
        });
      } catch {
        /* swallow — best-effort cleanup */
      }
    }
    setResult(null);
    setStatus("idle");
  }

  function handleClose() {
    router.push("/");
  }

  return (
    <div className="relative flex flex-1 flex-col">
      <ScannerCamera onObservation={handleSubmit} onError={setError} />

      {error && (
        <div className="pointer-events-none absolute inset-x-0 top-2 z-10 mx-auto max-w-md px-4">
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-600">
            {error}
          </div>
        </div>
      )}

      {status === "processing" && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-2 bg-black/85 p-6 text-center text-white backdrop-blur-sm">
          <div className="size-16 animate-spin rounded-full border-4 border-emerald-500 border-t-transparent" />
          <h3 className="mt-4 text-lg font-bold">GenAI Bildidentifiering</h3>
          <p className="text-xs text-slate-400">Analyserar arter i bilden…</p>
          <p className="font-mono text-[10px] text-emerald-400">{progress}%</p>
        </div>
      )}

      {status === "results" && result && (
        <SpeciesSheet
          data={resultToSheetData(result)}
          mode="reveal"
          isNewSpecies={result.discovery.isNewSpecies}
          reObserved={result.discovery.reObserved}
          onClose={handleClose}
          onDiscard={handleDiscard}
        />
      )}
    </div>
  );
}
