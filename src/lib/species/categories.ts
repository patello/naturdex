import type { SpeciesCategory } from "./lookup";

export interface CategoryMeta {
  label: string;
  emoji: string;
  color: string;
}

export const CATEGORY_META: Record<SpeciesCategory, CategoryMeta> = {
  I: { label: "Insekter", emoji: "🪲", color: "bg-amber-700" },
  V: { label: "Växter", emoji: "🌸", color: "bg-teal-700" },
  T: { label: "Träd", emoji: "🌳", color: "bg-emerald-800" },
  S: { label: "Svampar", emoji: "🍄", color: "bg-stone-600" },
  B: { label: "Fåglar", emoji: "🐦", color: "bg-orange-700" },
  D: { label: "Däggdjur", emoji: "🦊", color: "bg-amber-800" },
  G: { label: "Groddjur", emoji: "🐸", color: "bg-green-800" },
  F: { label: "Fiskar", emoji: "🐟", color: "bg-cyan-800" },
};

export const CATEGORY_ORDER: SpeciesCategory[] = ["B", "V", "T", "S", "D", "G", "F", "I"];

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
