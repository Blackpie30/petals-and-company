export type SupportedCurrencyCode =
  | "INR"
  | "USD"
  | "GBP"
  | "SGD"
  | "AUD"
  | "AED"
  | "CAD";

interface CurrencyConfig {
  code: SupportedCurrencyCode;
  minorUnitName: "paise" | "cents" | "pence" | "fils";
  minorUnitsPerMajor: number;
  intlLocale: string;
}

export const CURRENCY_CONFIG: Record<SupportedCurrencyCode, CurrencyConfig> = {
  INR: {
    code: "INR",
    minorUnitName: "paise",
    minorUnitsPerMajor: 100,
    intlLocale: "en-IN",
  },
  USD: {
    code: "USD",
    minorUnitName: "cents",
    minorUnitsPerMajor: 100,
    intlLocale: "en-US",
  },
  GBP: {
    code: "GBP",
    minorUnitName: "pence",
    minorUnitsPerMajor: 100,
    intlLocale: "en-GB",
  },
  SGD: {
    code: "SGD",
    minorUnitName: "cents",
    minorUnitsPerMajor: 100,
    intlLocale: "en-SG",
  },
  AUD: {
    code: "AUD",
    minorUnitName: "cents",
    minorUnitsPerMajor: 100,
    intlLocale: "en-AU",
  },
  AED: {
    code: "AED",
    minorUnitName: "fils",
    minorUnitsPerMajor: 100,
    intlLocale: "en-AE",
  },
  CAD: {
    code: "CAD",
    minorUnitName: "cents",
    minorUnitsPerMajor: 100,
    intlLocale: "en-CA",
  },
};

/**
 * Validates that a monetary value is a finite safe integer in minor units.
 */
export function assertSafeMinorInt(
  amountMinor: number,
  fieldName = "amountMinor"
): number {
  if (!Number.isSafeInteger(amountMinor)) {
    throw new RangeError(
      `${fieldName} must be a safe integer in minor units, received ${String(amountMinor)}`
    );
  }
  return amountMinor;
}

/**
 * Formats an integer minor-unit monetary value (paise/cents/pence/fils)
 * using exact integer division and modulo to avoid IEEE-754 floating-point drift.
 */
export function formatMinorCurrency(
  amountMinor: number,
  currencyCode: SupportedCurrencyCode = "INR",
  options: { showZeroDecimals?: boolean } = {}
): string {
  assertSafeMinorInt(amountMinor, "amountMinor");
  const cfg = CURRENCY_CONFIG[currencyCode];
  const isNegative = amountMinor < 0;
  const absMinor = Math.abs(amountMinor);
  const whole = Math.floor(absMinor / cfg.minorUnitsPerMajor);
  const fraction = absMinor % cfg.minorUnitsPerMajor;

  const includeDecimals = options.showZeroDecimals ?? fraction !== 0;

  const formattedWhole = new Intl.NumberFormat(cfg.intlLocale, {
    style: "currency",
    currency: cfg.code,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(whole);

  const signedWhole = isNegative ? `-${formattedWhole}` : formattedWhole;
  if (!includeDecimals) {
    return signedWhole;
  }

  return `${signedWhole}.${String(fraction).padStart(2, "0")}`;
}

/**
 * Computes integer discount percentage from integer MRP and selling price minor units.
 */
export function computeDiscountPct(
  mrpMinor: number,
  sellingPriceMinor: number
): number {
  assertSafeMinorInt(mrpMinor, "mrpMinor");
  assertSafeMinorInt(sellingPriceMinor, "sellingPriceMinor");

  if (mrpMinor <= 0 || sellingPriceMinor >= mrpMinor) {
    return 0;
  }

  return Math.round(((mrpMinor - sellingPriceMinor) * 100) / mrpMinor);
}

/**
 * Converts integer paise/minor units (10^-2) to Google Merchant API v1 amountMicros (10^-6)
 * using BigInt so large amounts never suffer floating-point rounding.
 */
export function toGoogleAmountMicros(amountMinor: number): string {
  assertSafeMinorInt(amountMinor, "amountMinor");
  return (BigInt(amountMinor) * 10000n).toString();
}
