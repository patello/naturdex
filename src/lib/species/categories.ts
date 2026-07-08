import type { SpeciesCategory } from "./lookup";

export interface CategoryMeta {
  label: string;
  emoji: string;
  color: string;
  sheetColor: string;
}

export const CATEGORY_META: Record<SpeciesCategory, CategoryMeta> = {
  I: { label: "Insekter", emoji: "🪲", color: "bg-amber-700", sheetColor: "#f3eebd" },
  V: { label: "Växter", emoji: "🌸", color: "bg-teal-700", sheetColor: "#dcead5" },
  T: { label: "Träd", emoji: "🌳", color: "bg-emerald-800", sheetColor: "#cedbcd" },
  S: { label: "Svampar", emoji: "🍄", color: "bg-stone-600", sheetColor: "#ebd8c5" },
  B: { label: "Fåglar", emoji: "🐦", color: "bg-orange-700", sheetColor: "#d3e2f0" },
  D: { label: "Däggdjur", emoji: "🦊", color: "bg-amber-800", sheetColor: "#ebdcc5" },
  G: { label: "Groddjur", emoji: "🐸", color: "bg-green-800", sheetColor: "#d7e0cb" },
  F: { label: "Fiskar", emoji: "🐟", color: "bg-cyan-800", sheetColor: "#cee9ed" },
};

export const CATEGORY_ORDER: SpeciesCategory[] = ["B", "V", "T", "S", "D", "G", "F", "I"];

export const ALL_CATEGORY_ID = "all";
export const ALL_SHEET_COLOR = "#e2e7e2";

export interface CategoryTab {
  id: string;
  label: string;
  emoji: string;
  sheetColor: string;
}

export const CATEGORY_TABS: CategoryTab[] = [
  { id: ALL_CATEGORY_ID, label: "Alla", emoji: "✨", sheetColor: ALL_SHEET_COLOR },
  ...CATEGORY_ORDER.map((id) => ({
    id,
    label: CATEGORY_META[id].label,
    emoji: CATEGORY_META[id].emoji,
    sheetColor: CATEGORY_META[id].sheetColor,
  })),
];

export function sheetColorForCategory(id: string): string {
  if (id === ALL_CATEGORY_ID || id === "ALL") return ALL_SHEET_COLOR;
  const meta = CATEGORY_META[id as SpeciesCategory];
  return meta ? meta.sheetColor : ALL_SHEET_COLOR;
}

export const RARITY_LABEL: Record<string, string> = {
  Common: "Vanlig",
  Uncommon: "Ganska vanlig",
  Rare: "Sällsynt",
  Elusive: "Akut hotad",
};

export const RARITY_COLOR: Record<string, string> = {
  Common: "text-emerald-800",
  Uncommon: "text-emerald-800",
  Rare: "text-amber-600",
  Elusive: "text-red-600",
};

export function indexFromSpeciesId(id: string): string {
  const m = id.match(/(\d+)$/);
  return m ? `No. ${m[1].padStart(3, "0")}` : id;
}
