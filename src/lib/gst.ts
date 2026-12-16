import type { GSTBreakdownDTO, GSTBreakdownItemDTO } from "@/contracts";
import { assertSafeMinorInt, type SupportedCurrencyCode } from "./currency";

/**
 * CBIC Notification 9/2025-CT(R) GST 2.0 constants (integer paise).
 * Stitched garments <= ₹2,500 taxable (₹2,625.00 incl. 5% GST) attract 5% GST (500 bps).
 * Above ₹2,500 taxable, stitched garments attract 18% GST (1800 bps) from ₹1.
 * Net revenue recovery break-even starts at ₹2,950.01 (295001 paise), creating the
 * ₹2,626–₹2,950 pricing dead zone.
 */
export const GST_STITCHED_THRESHOLD_TAXABLE_PAISE = 250000;
export const GST_STITCHED_MAX_5PCT_INCL_PAISE = 262500;
export const GST_CLIFF_MIN_INCL_PAISE = 262600;
export const GST_CLIFF_MAX_INCL_PAISE = 295000;
export const FREE_DOMESTIC_SHIPPING_THRESHOLD_PAISE = 149900;
export const STANDARD_DOMESTIC_SHIPPING_FEE_PAISE = 9900;
export const SELLER_STATE_CODE_RAJASTHAN = "08";
export const SELLER_GSTIN_JAIPUR = "08AAACP2710K1Z5";
export const FINAL_SALE_PROMO_CODE = "NORETURN5";
export const WELCOME_PROMO_CODE = "WELCOME10";

export interface LineGstInput {
  unitSaleInclPaise: number;
  qty: number;
  isFabricFlat5Pct: boolean;
  isHandicraftShawl5Pct: boolean;
  sellerStateCode: string;
  placeOfSupplyCode: string;
  isExport?: boolean;
}

export interface LineGstResult {
  gstRateBps: 0 | 500 | 1800;
  unitTaxablePaise: number;
  lineTotalInclPaise: number;
  lineTaxablePaise: number;
  lineTaxPaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  inGstCliffDeadZone: boolean;
}

export interface CartGstLineInput {
  variant_id: string;
  sku_code: string;
  hsn_code: string;
  qty: number;
  unit_mrp_paise: number;
  unit_selling_price_paise: number;
  is_fabric_flat_5pct: boolean;
  is_handicraft_shawl_5pct: boolean;
}

export interface BuildCartGstBreakdownParams {
  items: ReadonlyArray<CartGstLineInput>;
  couponCode: string | null;
  voucherRedeemedPaise: number;
  storeCreditUsedPaise: number;
  placeOfSupplyCode: string;
  sellerStateCode?: string;
  isExport?: boolean;
}

export interface InternationalDdpPreview {
  currencyCode: SupportedCurrencyCode;
  isDomesticInr: boolean;
  convertedSubtotalMinor: number;
  ddpDutiesTaxesMinor: number;
  grandTotalMinor: number;
  indicativeDutyPct: number;
}

/**
 * Detects if a stitched apparel SKU selling price falls inside the
 * ₹2,626–₹2,950 GST 2.0 pricing dead zone where 18% GST erodes net realization.
 */
export function isPriceInGstCliff(
  sellingPricePaise: number,
  isFlat5Pct: boolean
): boolean {
  assertSafeMinorInt(sellingPricePaise, "sellingPricePaise");
  if (isFlat5Pct) {
    return false;
  }
  return (
    sellingPricePaise >= GST_CLIFF_MIN_INCL_PAISE &&
    sellingPricePaise <= GST_CLIFF_MAX_INCL_PAISE
  );
}

/**
 * Resolves deterministic GST 2.0 rate in basis points (0, 500, 1800)
 * evaluated per piece after pre-supply invoice discounts.
 */
export function resolveGstRateBps(params: {
  unitSaleInclPaise: number;
  isFabricFlat5Pct: boolean;
  isHandicraftShawl5Pct: boolean;
  isExport?: boolean;
}): 0 | 500 | 1800 {
  assertSafeMinorInt(params.unitSaleInclPaise, "unitSaleInclPaise");

  if (params.isExport) {
    return 0;
  }
  if (params.isFabricFlat5Pct || params.isHandicraftShawl5Pct) {
    return 500;
  }

  // Evaluate taxable value assuming 5% first: net_unit_incl / 1.05 <= 2500.00
  const impliedTaxableAt5Pct = Math.round((params.unitSaleInclPaise * 100) / 105);
  return impliedTaxableAt5Pct <= GST_STITCHED_THRESHOLD_TAXABLE_PAISE
    ? 500
    : 1800;
}

/**
 * Calculates exact integer-paise CGST/SGST (intrastate) or IGST (interstate)
 * breakdown matching PostgreSQL `order_items` invariants.
 */
export function calculateLineGst(input: LineGstInput): LineGstResult {
  assertSafeMinorInt(input.unitSaleInclPaise, "unitSaleInclPaise");
  if (!Number.isSafeInteger(input.qty) || input.qty <= 0) {
    throw new RangeError(`qty must be a positive integer, received ${String(input.qty)}`);
  }

  const isFlat5Pct = input.isFabricFlat5Pct || input.isHandicraftShawl5Pct;
  const gstRateBps = resolveGstRateBps({
    unitSaleInclPaise: input.unitSaleInclPaise,
    isFabricFlat5Pct: input.isFabricFlat5Pct,
    isHandicraftShawl5Pct: input.isHandicraftShawl5Pct,
    isExport: input.isExport,
  });

  const lineTotalInclPaise = input.unitSaleInclPaise * input.qty;
  const divisor = 10000 + gstRateBps;
  const unitTaxablePaise =
    gstRateBps === 0
      ? input.unitSaleInclPaise
      : Math.round((input.unitSaleInclPaise * 10000) / divisor);
  const lineTaxablePaise =
    gstRateBps === 0
      ? lineTotalInclPaise
      : Math.round((lineTotalInclPaise * 10000) / divisor);
  const lineTaxPaise = lineTotalInclPaise - lineTaxablePaise;

  const isIntrastate =
    !input.isExport && input.sellerStateCode === input.placeOfSupplyCode;

  // Deterministic odd-paise split: CGST takes floor, SGST takes remainder so sum === lineTaxPaise
  const cgstPaise = isIntrastate ? Math.floor(lineTaxPaise / 2) : 0;
  const sgstPaise = isIntrastate ? lineTaxPaise - cgstPaise : 0;
  const igstPaise = isIntrastate || input.isExport ? 0 : lineTaxPaise;

  return {
    gstRateBps,
    unitTaxablePaise,
    lineTotalInclPaise,
    lineTaxablePaise,
    lineTaxPaise,
    cgstPaise,
    sgstPaise,
    igstPaise,
    inGstCliffDeadZone: isPriceInGstCliff(input.unitSaleInclPaise, isFlat5Pct),
  };
}

/**
 * Pure deterministic cart & checkout GST 2.0 aggregator with per-piece post-discount valuation,
 * CGST+SGST vs IGST Place of Supply splitting, zero hidden platform fees,
 * and closed-loop Gift Voucher + Store Credit split-tender deductions.
 */
export function buildCartGstBreakdown(
  params: BuildCartGstBreakdownParams
): GSTBreakdownDTO {
  const sellerStateCode = params.sellerStateCode ?? SELLER_STATE_CODE_RAJASTHAN;
  const normalizedCoupon = params.couponCode?.trim().toUpperCase() ?? null;
  const isNoreturn5 = normalizedCoupon === FINAL_SALE_PROMO_CODE;
  const isWelcome10 = normalizedCoupon === WELCOME_PROMO_CODE;

  let totalMrpPaise = 0;
  let totalDiscountPaise = 0;
  let totalTaxablePaise = 0;
  let gst5TaxablePaise = 0;
  let gst18TaxablePaise = 0;
  let totalCgstPaise = 0;
  let totalSgstPaise = 0;
  let totalIgstPaise = 0;
  let totalSaleInclPaise = 0;

  const breakdownItems: GSTBreakdownItemDTO[] = params.items.map((item) => {
    assertSafeMinorInt(item.unit_mrp_paise, "unit_mrp_paise");
    assertSafeMinorInt(item.unit_selling_price_paise, "unit_selling_price_paise");

    const unitCouponDiscount = isWelcome10
      ? Math.round(item.unit_selling_price_paise * 0.1)
      : isNoreturn5
        ? Math.round(item.unit_selling_price_paise * 0.05)
        : 0;

    const unitSaleInclPaise = Math.max(
      100,
      item.unit_selling_price_paise - unitCouponDiscount
    );
    const unitMrpDiscount = Math.max(0, item.unit_mrp_paise - unitSaleInclPaise);

    const gst = calculateLineGst({
      unitSaleInclPaise,
      qty: item.qty,
      isFabricFlat5Pct: item.is_fabric_flat_5pct,
      isHandicraftShawl5Pct: item.is_handicraft_shawl_5pct,
      sellerStateCode,
      placeOfSupplyCode: params.placeOfSupplyCode,
      isExport: params.isExport,
    });

    totalMrpPaise += item.unit_mrp_paise * item.qty;
    totalDiscountPaise += unitMrpDiscount * item.qty;
    totalSaleInclPaise += gst.lineTotalInclPaise;
    totalTaxablePaise += gst.lineTaxablePaise;
    if (gst.gstRateBps === 500) gst5TaxablePaise += gst.lineTaxablePaise;
    if (gst.gstRateBps === 1800) gst18TaxablePaise += gst.lineTaxablePaise;
    totalCgstPaise += gst.cgstPaise;
    totalSgstPaise += gst.sgstPaise;
    totalIgstPaise += gst.igstPaise;

    return {
      variant_id: item.variant_id,
      sku_code: item.sku_code,
      hsn_code: item.hsn_code,
      qty: item.qty,
      unit_mrp_paise: item.unit_mrp_paise,
      unit_discount_paise: unitMrpDiscount,
      unit_sale_incl_paise: unitSaleInclPaise,
      unit_taxable_paise: gst.unitTaxablePaise,
      gst_rate_bps: gst.gstRateBps,
      cgst_paise: gst.cgstPaise,
      sgst_paise: gst.sgstPaise,
      igst_paise: gst.igstPaise,
      is_flat_5pct: item.is_fabric_flat_5pct || item.is_handicraft_shawl_5pct,
    };
  });

  const shippingFeePaise =
    params.items.length === 0 ||
    totalSaleInclPaise >= FREE_DOMESTIC_SHIPPING_THRESHOLD_PAISE
      ? 0
      : STANDARD_DOMESTIC_SHIPPING_FEE_PAISE;

  const grossPayable = totalSaleInclPaise + shippingFeePaise;
  const voucherApplied = Math.min(
    assertSafeMinorInt(params.voucherRedeemedPaise, "voucherRedeemedPaise"),
    grossPayable
  );
  const remainingAfterVoucher = grossPayable - voucherApplied;
  const storeCreditApplied = Math.min(
    assertSafeMinorInt(params.storeCreditUsedPaise, "storeCreditUsedPaise"),
    remainingAfterVoucher
  );

  return {
    place_of_supply_code: params.placeOfSupplyCode,
    seller_state_code: sellerStateCode,
    total_mrp_paise: totalMrpPaise,
    total_discount_paise: totalDiscountPaise,
    total_taxable_paise: totalTaxablePaise,
    gst_5pct_taxable_paise: gst5TaxablePaise,
    gst_18pct_taxable_paise: gst18TaxablePaise,
    total_cgst_paise: totalCgstPaise,
    total_sgst_paise: totalSgstPaise,
    total_igst_paise: totalIgstPaise,
    shipping_fee_paise: shippingFeePaise,
    free_shipping_threshold_paise: FREE_DOMESTIC_SHIPPING_THRESHOLD_PAISE,
    platform_fee_paise: 0,
    voucher_redeemed_paise: voucherApplied,
    store_credit_used_paise: storeCreditApplied,
    payable_paise: Math.max(
      0,
      grossPayable - voucherApplied - storeCreditApplied
    ),
    items: breakdownItems,
  };
}

/**
 * Pure integer DDP landed-cost preview helper for international storefronts.
 * Uses integer basis-point FX conversion + indicative destination duty/VAT bps.
 */
export function estimateInternationalDdpPreview(
  payablePaise: number,
  currencyCode: SupportedCurrencyCode
): InternationalDdpPreview {
  assertSafeMinorInt(payablePaise, "payablePaise");
  if (currencyCode === "INR") {
    return {
      currencyCode: "INR",
      isDomesticInr: true,
      convertedSubtotalMinor: payablePaise,
      ddpDutiesTaxesMinor: 0,
      grandTotalMinor: payablePaise,
      indicativeDutyPct: 0,
    };
  }

  // Minor-units per 10,000 paise (i.e., per ₹100) + indicative DDP duty/VAT pct
  const marketParams: Record<
    Exclude<SupportedCurrencyCode, "INR">,
    { minorPer100InrBps: number; dutyPct: number }
  > = {
    USD: { minorPer100InrBps: 118, dutyPct: 12 },
    GBP: { minorPer100InrBps: 93, dutyPct: 20 },
    AED: { minorPer100InrBps: 433, dutyPct: 10 },
    SGD: { minorPer100InrBps: 158, dutyPct: 9 },
    AUD: { minorPer100InrBps: 184, dutyPct: 10 },
    CAD: { minorPer100InrBps: 165, dutyPct: 15 },
  };

  const cfg = marketParams[currencyCode];
  const convertedSubtotalMinor = Math.round(
    (payablePaise * cfg.minorPer100InrBps) / 10000
  );
  const ddpDutiesTaxesMinor = Math.round(
    (convertedSubtotalMinor * cfg.dutyPct) / 100
  );

  return {
    currencyCode,
    isDomesticInr: false,
    convertedSubtotalMinor,
    ddpDutiesTaxesMinor,
    grandTotalMinor: convertedSubtotalMinor + ddpDutiesTaxesMinor,
    indicativeDutyPct: cfg.dutyPct,
  };
}
