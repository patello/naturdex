"use client";

import { useEffect, useRef, useState } from "react";
import {
  FaArrowLeft,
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
import { Toast } from "./Toast";

type Phase = "mystery" | "revealing" | "open";

export interface SpeciesSheetProps {
  data: SpeciesCardData;
  mode: "reveal" | "view";
  onClose: () => void;
  /** reveal mode: newly discovered species (starts hidden, tap-to-reveal). */
  isNewSpecies?: boolean;
  /** reveal mode: existing species re-photographed. */
  reObserved?: boolean;
  /** reveal mode: keep the discovery. */
  onSave?: () => void;
  /** reveal mode: discard the discovery (also wired to the back button). */
  onDiscard?: () => void;
  /** view mode: delete the discovery from the collection. */
  onDelete?: (discoveryId: string) => void;
}

export function SpeciesSheet({
  data,
  mode,
  onClose,
  isNewSpecies,
  reObserved,
  onSave,
  onDiscard,
  onDelete,
}: SpeciesSheetProps) {
  const startAsMystery = mode === "reveal" && isNewSpecies;
  const [phase, setPhase] = useState<Phase>(startAsMystery ? "mystery" : "open");
  const [toast, setToast] = useState(false);

  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const headerRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [collapsed, setCollapsed] = useState(false);

  const meta = CATEGORY_META[data.category];
  const index = indexFromSpeciesId(data.speciesId);
  const portrait = data.stylizedImageUrl ?? data.observedImageUrl;
  const icon = data.stylizedImageUrl;

  const mystery = phase !== "open";
  const lockedView = mode === "view" && data.locked;
  const hideIdentity = mystery || lockedView;
  const headerBg = hideIdentity ? "bg-slate-800" : meta.color;

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [phase]);

  function handleReveal() {
    if (phase !== "mystery") return;
    setPhase("revealing");
    window.setTimeout(() => {
      setPhase("open");
      if (isNewSpecies) {
        setToast(true);
        window.setTimeout(() => setToast(false), 4000);
      }
    }, 650);
  }

  function handleScroll() {
    const scroller = scrollRef.current;
    const header = headerRef.current;
    if (!scroller || !header) return;
    if (mystery || lockedView) {
      if (scroller.scrollTop > 0) scroller.scrollTop = 0;
      return;
    }
    const scrollTop = scroller.scrollTop;
    header.style.height = `${Math.max(76, 280 - scrollTop)}px`;
    setCollapsed(scrollTop > 60);
  }

  async function handleDelete() {
    if (!data.discoveryId || !onDelete) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    setIsDeleting(true);
    setError(null);
    try {
      const res = await fetch(`/api/discoveries/${data.discoveryId}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Misslyckades att ta bort arten.");
      onDelete(data.discoveryId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Nätverksfel");
      setIsDeleting(false);
      setConfirmDelete(false);
    }
  }

  const emojiBoxStyle: React.CSSProperties = collapsed
    ? { top: "13px", left: "calc(100% - 58px)", transform: "translateX(0)", width: "50px", height: "50px" }
    : { top: "155px", left: "50%", transform: "translateX(-50%)", width: "100px", height: "100px" };

  const textBoxStyle: React.CSSProperties = collapsed
    ? { top: "12px", left: "60px", transform: "translateX(0)", width: "calc(100% - 130px)", textAlign: "left" }
    : { top: "50px", left: "50%", transform: "translateX(-50%)", width: "90%", textAlign: "center" };

  return (
    <div className="absolute inset-0 z-40 flex flex-col bg-white">
      <Toast
        show={toast}
        emoji={meta.emoji}
        portrait={data.stylizedImageUrl ?? undefined}
        message={`${data.name} registrerad i din NaturDex!`}
      />

      {/* Tap-anywhere interceptor during mystery (above content, below header/back) */}
      {mystery && (
        <div
          onClick={handleReveal}
          className="absolute inset-0 z-20 cursor-pointer"
          aria-label="Avslöja art"
        />
      )}

      {/* Collapsible header */}
      <div
        ref={headerRef}
        className={`ss-header absolute inset-x-0 top-0 z-30 overflow-hidden text-white ${headerBg} ${
          collapsed ? "ss-collapsed" : ""
        }`}
        style={{ height: 280 }}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute left-4 top-5 z-50 flex size-9 items-center justify-center rounded-full bg-black/25 text-white transition hover:bg-black/45"
          aria-label="Stäng"
        >
          <FaArrowLeft className="text-sm" />
        </button>

        <div
          className="ss-emoji-box absolute z-10 flex items-center justify-center"
          style={emojiBoxStyle}
        >
          {icon && !hideIdentity ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={icon}
              alt={data.name}
              className="size-full object-contain"
            />
          ) : (
            <span
              className={`ss-emoji select-none ${collapsed ? "text-3xl" : "text-5xl"} ${
                hideIdentity ? "silhouette" : ""
              } ${mystery ? "animate-pulse" : ""}`}
            >
              {meta.emoji}
            </span>
          )}
        </div>

        <div
          className="ss-text-box absolute z-10 flex flex-col justify-center"
          style={textBoxStyle}
        >
          <span className="w-max rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-bold tracking-widest">
            {index}
          </span>
          <h2
            className={`mt-1 truncate font-extrabold tracking-tight ${
              collapsed ? "text-xl" : "text-3xl"
            }`}
          >
            {hideIdentity ? "???" : data.name}
          </h2>
          <p
            className={`mt-0.5 truncate italic ${
              collapsed ? "text-xs" : "text-xs"
            } ${mystery ? "font-extrabold text-amber-300 animate-pulse" : "opacity-90"}`}
          >
            {mystery
              ? "Tryck var som helst för att identifiera"
              : lockedView
                ? "Oupptäckt art"
                : data.scientificName}
          </p>
          {mode === "reveal" && reObserved && !isNewSpecies && !mystery && (
            <p className="mt-1 text-[10px] uppercase tracking-wider text-white/70">
              (uppdaterad)
            </p>
          )}
        </div>

        <div className="pointer-events-none absolute inset-0 z-0 bg-gradient-to-t from-black/50 via-transparent to-black/20" />
      </div>

      {/* Scrollable content */}
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="relative z-10 flex-1 space-y-5 overflow-y-auto bg-slate-50 px-6 pb-6"
      >
        {/* Reserves the expanded header's 280px footprint */}
        <div className="h-[280px] w-full shrink-0" />

        {lockedView ? (
          <div className="rounded-2xl border border-slate-100 bg-white p-6 text-center shadow-sm">
            <div className="mx-auto mb-3 flex size-16 items-center justify-center rounded-full bg-slate-100 text-4xl silhouette">
              {meta.emoji}
            </div>
            <p className="text-sm leading-relaxed text-slate-600">
              Denna art har inte upptäckts ännu. Fotografera den med kameran för att
              lägga till den i din samling.
            </p>
          </div>
        ) : (
          <div
            className={`space-y-5 pt-4 ${
              mystery ? "pointer-events-none select-none blur-[2.5px]" : ""
            }`}
          >
            {portrait && (
              <div className="overflow-hidden rounded-2xl border border-slate-100 bg-slate-100 shadow-sm">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={portrait}
                  alt={data.name}
                  className={`mx-auto max-h-56 ${
                    data.stylizedImageUrl ? "object-contain p-2" : "object-cover"
                  }`}
                />
              </div>
            )}

            <div className="grid grid-cols-3 gap-3">
              <FactStat label="Kategori" value={meta.label} valueClass="text-emerald-800" />
              <FactStat
                label="Sällsynthet"
                value={RARITY_LABEL[data.rarityTier] ?? data.rarityTier}
                valueClass={RARITY_COLOR[data.rarityTier] ?? "text-slate-700"}
              />
              <FactStat label="Metod" value="Fotoanalys" valueClass="text-slate-700" />
            </div>

            <Section icon={<FaFeatherPointed />} title="Beskrivning" accent="text-emerald-700">
              {data.description}
            </Section>

            {data.history && (
              <Section icon={<FaScroll />} title="Historik & Mytologi" accent="text-slate-500">
                {data.history}
              </Section>
            )}

            {data.distribution && (
              <Section icon={<FaScroll />} title="Utbredning" accent="text-slate-500">
                {data.distribution}
              </Section>
            )}

            <Section icon={<FaLightbulb />} title="Rolig Kuriosa" accent="text-orange-600" tone="amber">
              {data.funFact}
            </Section>

            {mode === "view" && data.observedImageUrl && (
              <div className="flex items-center gap-3 rounded-2xl border border-slate-100 bg-white p-3 shadow-sm">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={data.observedImageUrl}
                  alt={`Fotka av ${data.name}`}
                  className="size-12 shrink-0 rounded-lg border border-slate-100 object-cover"
                />
                <div className="text-xs text-slate-500">
                  <FaCamera className="mb-0.5 mr-1.5 inline text-slate-400" />
                  Originalfotografi
                </div>
              </div>
            )}

            {!mystery && (
              <>
                {error && (
                  <div className="rounded-2xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-600">
                    {error}
                  </div>
                )}
                {mode === "reveal" ? (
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
                ) : (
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
                )}
                {mode === "view" && confirmDelete && (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="w-full text-center text-[10px] text-slate-500 hover:text-slate-700"
                  >
                    Avbryt
                  </button>
                )}
              </>
            )}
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
        tone === "amber" ? "border-amber-200/50 bg-amber-50/50" : "border-slate-100 bg-white"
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
