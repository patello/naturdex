const SWEDISH_SPECIES_TOTAL = 60000;

export function Header({ collectionCount }: { collectionCount: number }) {
  return (
    <header className="sticky top-0 z-20 border-b border-white/5 bg-obsidian/95 backdrop-blur supports-[backdrop-filter]:bg-obsidian/80">
      <div className="mx-auto flex max-w-md items-center justify-between px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="text-lg font-bold tracking-tight text-neon">◈</span>
          <h1 className="text-base font-semibold tracking-tight">
            Natur<span className="text-neon">Dex</span>
          </h1>
        </div>
        <div className="flex items-center gap-3 text-xs text-slate-400">
          <span className="flex items-center gap-1">
            <span className="inline-block size-1.5 animate-pulse rounded-full bg-neon" />
            <span className="hidden xs:inline">GPS</span>
          </span>
          <span className="tabular-nums">
            <span className="text-neon-300">🏆</span> {collectionCount} /{" "}
            {SWEDISH_SPECIES_TOTAL.toLocaleString("sv-SE")} arter
          </span>
        </div>
      </div>
    </header>
  );
}
