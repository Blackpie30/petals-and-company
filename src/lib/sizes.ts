export const STANDARD_SIZES = [
  "S - 36",
  "M - 38",
  "L - 40",
  "XL - 42",
  "XXL - 44",
  "3XL - 46",
  "4XL - 48",
  "5XL - 50",
] as const;

export const FREE_SIZE_CODE = "FREE_SIZE" as const;

export const ALL_SIZE_CODES = [...STANDARD_SIZES, FREE_SIZE_CODE] as const;

export type StandardSizeCode = (typeof STANDARD_SIZES)[number];
export type AnyIndianSizeCode = (typeof ALL_SIZE_CODES)[number];

const LEGACY_SIZE_MAP: Record<string, AnyIndianSizeCode> = {
  // Exact new codes
  "s - 36": "S - 36",
  "m - 38": "M - 38",
  "l - 40": "L - 40",
  "xl - 42": "XL - 42",
  "xxl - 44": "XXL - 44",
  "3xl - 46": "3XL - 46",
  "4xl - 48": "4XL - 48",
  "5xl - 50": "5XL - 50",
  free_size: "FREE_SIZE",
  "free size": "FREE_SIZE",
  free: "FREE_SIZE",
  unstitched: "FREE_SIZE",
  // Legacy Indian bust-dual codes -> standardized 8-size scale
  "30/xs": "S - 36",
  xs: "S - 36",
  "32/s": "S - 36",
  s: "S - 36",
  "34/m": "M - 38",
  m: "M - 38",
  "36/l": "L - 40",
  l: "L - 40",
  "38/xl": "XL - 42",
  xl: "XL - 42",
  "40/2xl": "XXL - 44",
  "2xl": "XXL - 44",
  xxl: "XXL - 44",
  "42/3xl": "3XL - 46",
  "3xl": "3XL - 46",
  "44/4xl": "4XL - 48",
  "4xl": "4XL - 48",
  "46/4xl": "5XL - 50",
  "46/5xl": "5XL - 50",
  "5xl": "5XL - 50",
};

const SIZE_SORT_ORDER: Record<AnyIndianSizeCode, number> = {
  "S - 36": 1,
  "M - 38": 2,
  "L - 40": 3,
  "XL - 42": 4,
  "XXL - 44": 5,
  "3XL - 46": 6,
  "4XL - 48": 7,
  "5XL - 50": 8,
  FREE_SIZE: 9,
};

const SIZE_BUST_INCHES: Record<StandardSizeCode, number> = {
  "S - 36": 36,
  "M - 38": 38,
  "L - 40": 40,
  "XL - 42": 42,
  "XXL - 44": 44,
  "3XL - 46": 46,
  "4XL - 48": 48,
  "5XL - 50": 50,
};

export function normalizeSizeCode(
  raw: string | null | undefined
): AnyIndianSizeCode {
  if (!raw) return "M - 38";
  const key = raw.trim().toLowerCase().replace(/\s+/g, " ");
  return LEGACY_SIZE_MAP[key] ?? "M - 38";
}

export function getSizeSortOrder(code: string): number {
  const normalized = normalizeSizeCode(code);
  return SIZE_SORT_ORDER[normalized] ?? 99;
}

export function getShortSizeLabel(code: string): string {
  const normalized = normalizeSizeCode(code);
  if (normalized === "FREE_SIZE") return "Free";
  return normalized.split(" - ")[0] ?? normalized;
}

export function getDualBustInches(code: StandardSizeCode): number {
  return SIZE_BUST_INCHES[code];
}

export function formatSizeDisplay(
  code: string,
  locale: "en" | "hi" = "en"
): string {
  const normalized = normalizeSizeCode(code);
  if (normalized === "FREE_SIZE") {
    return locale === "hi" ? "फ़्री साइज़ (अनस्टिच्ड)" : "Free Size / Unstitched";
  }
  return normalized;
}
