import type { CatalogSearchQuery } from "@/contracts";

/**
 * Multi-way Indian ethnic wear Hinglish & craft synonym clusters
 * mirroring Typesense `petals_catalog_v1` configuration (03-BACKEND-SCHEMA.md §3).
 */
const ETHNIC_SYNONYM_CLUSTERS: ReadonlyArray<ReadonlyArray<string>> = [
  ["kurta", "kurti", "kameez", "tunic"],
  ["salwar suit", "suit set", "kurta set", "skd", "shalwar kameez"],
  ["unstitched", "dress material", "suit fabric", "unstitched suit", "2.5m"],
  ["gota patti", "gotta patti", "gota work", "gotta"],
  ["bandhani", "bandhej", "tie dye"],
  ["chikankari", "chikan", "lucknowi"],
  ["mulmul", "mul cotton", "malmal"],
  ["haldi", "yellow festive", "mehendi", "sangeet", "marigold"],
  ["chanderi", "zari", "silk cotton"],
  ["ajrakh", "block print", "sanganeri", "handblock"],
];

/**
 * Expands a user query against Indian ethnic-wear synonym clusters so
 * Hinglish queries (e.g. "chikan", "malmal", "gotta", "skd") match cleanly.
 */
export function expandEthnicSearchTerms(rawQuery: string): string[] {
  const normalized = rawQuery.trim().toLowerCase();
  if (!normalized) return [];

  const terms = new Set<string>([normalized]);
  for (const cluster of ETHNIC_SYNONYM_CLUSTERS) {
    if (cluster.some((syn) => normalized.includes(syn) || syn.includes(normalized))) {
      for (const syn of cluster) {
        terms.add(syn);
      }
    }
  }
  return Array.from(terms);
}

export const POPULAR_ETHNIC_SEARCHES: ReadonlyArray<{
  query: string;
  label_en: string;
  label_hi: string;
}> = [
  { query: "Chanderi", label_en: "Chanderi Suit Sets", label_hi: "चंदेरी सूट सेट" },
  { query: "Chikankari", label_en: "Lucknowi Chikankari", label_hi: "चिकनकारी कुर्ता" },
  { query: "Unstitched", label_en: "Unstitched 2.5m", label_hi: "अनस्टिच्ड 2.5m" },
  { query: "Gota Patti", label_en: "Haldi Gota Patti", label_hi: "गोटा पट्टी अनारकली" },
  { query: "Ajrakh", label_en: "Ajrakh Craft", label_hi: "अजरख शिल्प" },
];

export type PredictiveSearchParams = Pick<CatalogSearchQuery, "locale" | "q">;
