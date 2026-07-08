import { FaSeedling } from "react-icons/fa6";
import { CategoryTabs } from "./CategoryTabs";

export function Header({ collected, total }: { collected: number; total: number }) {
  return (
    <header className="shrink-0 bg-emerald-900 text-white">
      <div className="flex items-center justify-between px-5 pb-4 pt-6">
        <div className="flex items-center gap-2">
          <span className="text-2xl leading-none">🌲</span>
          <div>
            <h1 className="flex items-center text-lg font-extrabold tracking-tight">
              Natur<span className="text-orange-500">Dex</span>
            </h1>
            <p className="text-[10px] uppercase tracking-widest text-emerald-100">
              Svensk Artidentifierare
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 rounded-full border border-emerald-700/30 bg-emerald-950/40 px-3 py-1 text-xs font-semibold">
          <FaSeedling className="text-orange-500" />
          <span className="tabular-nums">
            {collected} / {total}
          </span>
        </div>
      </div>
      <CategoryTabs />
    </header>
  );
}
