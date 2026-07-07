"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ScannerCamera } from "@/components/ScannerCamera";
import { ResultsSheet } from "@/components/ResultsSheet";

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
    distribution: string;
    history: string;
    funFact: string;
    tags: string[];
  };
  image: { url: string; mimeType: string; size: number };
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
        await fetch(
          `/api/discoveries/${result.discovery.discoveryId}`,
          { method: "DELETE" },
        );
      } catch {
        /* swallow — best-effort cleanup */
      }
    }
    setResult(null);
    setStatus("idle");
  }

  function handleSave() {
    router.push("/");
  }

  return (
    <div className="relative flex flex-1 flex-col">
      <ScannerCamera onObservation={handleSubmit} onError={setError} />

      {error && (
        <div className="pointer-events-none absolute inset-x-0 top-2 z-10 mx-auto max-w-md px-4">
          <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
            {error}
          </div>
        </div>
      )}

      {status === "processing" && (
        <div className="absolute inset-0 z-30 flex flex-1 flex-col items-center justify-center gap-6 bg-obsidian/95 p-6 text-center backdrop-blur-sm">
          <ProcessingSpinner progress={progress} />
        </div>
      )}

      {status === "results" && result && (
        <ResultsSheet
          result={result}
          onSave={handleSave}
          onDiscard={handleDiscard}
        />
      )}
    </div>
  );
}

function ProcessingSpinner({ progress }: { progress: number }) {
  return (
    <>
      <div className="relative size-20">
        <svg viewBox="0 0 80 80" className="size-full -rotate-90">
          <circle
            cx="40"
            cy="40"
            r="34"
            fill="none"
            stroke="currentColor"
            strokeWidth="4"
            className="text-obsidian-700"
          />
          <circle
            cx="40"
            cy="40"
            r="34"
            fill="none"
            stroke="currentColor"
            strokeWidth="4"
            strokeDasharray={2 * Math.PI * 34}
            strokeDashoffset={2 * Math.PI * 34 * (1 - progress / 100)}
            className="text-neon transition-[stroke-dashoffset] duration-200"
            strokeLinecap="round"
          />
        </svg>
        <span className="absolute inset-0 flex items-center justify-center font-mono text-xs text-neon-300">
          {progress}%
        </span>
      </div>
      <div className="space-y-1 font-mono text-xs">
        <p className="text-neon">[*] ANALYSERAR ART I FOTO…</p>
        <p className="text-slate-500">[*] Kör LLM…</p>
        <p className="text-slate-500">[*] Mappar biologiska data…</p>
      </div>
    </>
  );
}
