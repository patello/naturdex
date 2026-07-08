"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FaBookBookmark, FaCameraRetro } from "react-icons/fa6";

const TABS = [
  { href: "/", label: "Samling", Icon: FaBookBookmark },
  { href: "/scanner", label: "Kamera", Icon: FaCameraRetro },
] as const;

export function BottomNav() {
  const pathname = usePathname();
  return (
    <nav className="sticky bottom-0 z-10 flex h-16 shrink-0 items-center justify-around border-t border-slate-200 bg-white/95 backdrop-blur-md">
      {TABS.map(({ href, label, Icon }) => {
        const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            className={`flex h-full flex-1 flex-col items-center justify-center transition ${
              active ? "text-emerald-800" : "text-slate-400 hover:text-emerald-800"
            }`}
          >
            <Icon className="mb-1 text-xl" />
            <span className="text-[10px] font-bold">{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
