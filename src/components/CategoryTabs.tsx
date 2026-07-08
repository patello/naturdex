"use client";

import { Suspense } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ALL_CATEGORY_ID, CATEGORY_TABS } from "@/lib/species/categories";

function CategoryTabsInner() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();

  if (pathname !== "/") return null;

  const active = searchParams.get("cat") || ALL_CATEGORY_ID;

  function select(id: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (id === ALL_CATEGORY_ID) params.delete("cat");
    else params.set("cat", id);
    const qs = params.toString();
    router.replace(qs ? `/?${qs}` : "/", { scroll: false });
  }

  return (
    <div className="relative z-20 px-3 pt-2">
      <div className="flex gap-0.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {CATEGORY_TABS.map((cat) => {
          const isActive = active === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => select(cat.id)}
              style={{
                backgroundColor: cat.sheetColor,
                ...(isActive ? { borderBottomColor: cat.sheetColor } : {}),
              }}
              className={`flex shrink-0 items-center gap-1.5 rounded-t-2xl rounded-b-none text-xs transition-all duration-300 ${
                isActive
                  ? "-mb-px z-10 border-x border-t border-b-transparent border-slate-400/30 px-3.5 pb-3 pt-2.5 font-bold text-slate-800"
                  : "mt-1 border border-slate-400/20 px-3 pb-1 pt-1.5 text-slate-600 opacity-70 hover:text-slate-800"
              }`}
            >
              <span>{cat.emoji}</span>
              <span>{cat.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function CategoryTabs() {
  return (
    <Suspense fallback={null}>
      <CategoryTabsInner />
    </Suspense>
  );
}
