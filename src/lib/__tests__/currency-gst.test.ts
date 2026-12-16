import { describe, expect, it } from "vitest";
import {
  computeDiscountPct,
  formatMinorCurrency,
  toGoogleAmountMicros,
} from "../currency";
import {
  buildCartGstBreakdown,
  calculateLineGst,
  estimateInternationalDdpPreview,
  FINAL_SALE_PROMO_CODE,
  GST_STITCHED_THRESHOLD_TAXABLE_PAISE,
  isPriceInGstCliff,
} from "../gst";

describe("minor-unit currency formatters", () => {
  it("formats INR paise with Indian digit grouping and no decimal noise on whole rupees", () => {
    expect(formatMinorCurrency(499900, "INR")).toBe("₹4,999");
    expect(formatMinorCurrency(12499900, "INR")).toBe("₹1,24,999");
    expect(formatMinorCurrency(262550, "INR")).toBe("₹2,625.50");
    expect(formatMinorCurrency(499900, "INR", { showZeroDecimals: true })).toBe(
      "₹4,999.00"
    );
  });

  it("formats international diaspora minor units accurately", () => {
    expect(formatMinorCurrency(7900, "USD")).toBe("$79");
    expect(formatMinorCurrency(6450, "GBP")).toBe("£64.50");
    expect(formatMinorCurrency(25000, "AED")).toContain("250");
  });

  it("throws on non-integer floating-point monetary inputs", () => {
    expect(() => formatMinorCurrency(4999.5, "INR")).toThrow(RangeError);
  });

  it("computes Google Merchant amountMicros without float rounding", () => {
    expect(toGoogleAmountMicros(499900)).toBe("4999000000");
    expect(computeDiscountPct(549900, 499900)).toBe(9);
  });
});

describe("GST 2.0 deterministic per-piece tax engine", () => {
  it("applies 5% GST up to ₹2,625.00 incl. on stitched apparel and 18% from ₹2,626.00", () => {
    const atCliffMax5 = calculateLineGst({
      unitSaleInclPaise: 262500,
      qty: 1,
      isFabricFlat5Pct: false,
      isHandicraftShawl5Pct: false,
      sellerStateCode: "08",
      placeOfSupplyCode: "08",
    });
    expect(atCliffMax5.gstRateBps).toBe(500);
    expect(atCliffMax5.unitTaxablePaise).toBe(250000);
    expect(atCliffMax5.cgstPaise + atCliffMax5.sgstPaise).toBe(12500);
    expect(atCliffMax5.igstPaise).toBe(0);
    expect(atCliffMax5.inGstCliffDeadZone).toBe(false);

    const overCliff18 = calculateLineGst({
      unitSaleInclPaise: 262600,
      qty: 1,
      isFabricFlat5Pct: false,
      isHandicraftShawl5Pct: false,
      sellerStateCode: "08",
      placeOfSupplyCode: "29",
    });
    expect(overCliff18.gstRateBps).toBe(1800);
    expect(overCliff18.cgstPaise).toBe(0);
    expect(overCliff18.sgstPaise).toBe(0);
    expect(overCliff18.igstPaise + overCliff18.lineTaxablePaise).toBe(262600);
    expect(overCliff18.inGstCliffDeadZone).toBe(true);
  });

  it("applies flat 5% GST to unstitched dress materials at any price and never flags GST cliff", () => {
    const unstitched = calculateLineGst({
      unitSaleInclPaise: 599900,
      qty: 1,
      isFabricFlat5Pct: true,
      isHandicraftShawl5Pct: false,
      sellerStateCode: "08",
      placeOfSupplyCode: "27",
    });
    expect(unstitched.gstRateBps).toBe(500);
    expect(unstitched.inGstCliffDeadZone).toBe(false);
    expect(isPriceInGstCliff(280000, true)).toBe(false);
    expect(isPriceInGstCliff(280000, false)).toBe(true);
    expect(isPriceInGstCliff(295100, false)).toBe(false);
  });

  it("evaluates per-piece post-discount GST 2.0, odd-paise split, shipping, and split tender", () => {
    expect(GST_STITCHED_THRESHOLD_TAXABLE_PAISE).toBe(250000);

    // Odd-paise intrastate split check: 1051 paise total -> tax = 50 -> 25 + 25; 1071 -> tax = 51 -> cgst 25, sgst 26
    const oddTax = calculateLineGst({
      unitSaleInclPaise: 1071,
      qty: 1,
      isFabricFlat5Pct: true,
      isHandicraftShawl5Pct: false,
      sellerStateCode: "08",
      placeOfSupplyCode: "08",
    });
    expect(oddTax.cgstPaise + oddTax.sgstPaise).toBe(oddTax.lineTaxPaise);
    expect(Math.abs(oddTax.sgstPaise - oddTax.cgstPaise)).toBeLessThanOrEqual(1);

    // Stitched item at ₹2,700 drops below ₹2,625 incl. after WELCOME10 (₹2,430) -> must resolve to 5% GST
    const withCoupon = buildCartGstBreakdown({
      items: [
        {
          variant_id: "55555555-5555-4555-8555-555555555001",
          sku_code: "SKU-CLIFF-DROP",
          hsn_code: "62041910",
          qty: 1,
          unit_mrp_paise: 300000,
          unit_selling_price_paise: 270000,
          is_fabric_flat_5pct: false,
          is_handicraft_shawl_5pct: false,
        },
      ],
      couponCode: "WELCOME10",
      voucherRedeemedPaise: 100000,
      storeCreditUsedPaise: 50000,
      placeOfSupplyCode: "08",
    });

    expect(withCoupon.items[0]?.gst_rate_bps).toBe(500);
    expect(withCoupon.shipping_fee_paise).toBe(0); // >= ₹1,499 free shipping
    expect(withCoupon.platform_fee_paise).toBe(0);
    expect(withCoupon.total_igst_paise).toBe(0);
    expect(withCoupon.total_cgst_paise + withCoupon.total_sgst_paise).toBeGreaterThan(0);
    expect(withCoupon.voucher_redeemed_paise).toBe(100000);
    expect(withCoupon.store_credit_used_paise).toBe(50000);
    expect(withCoupon.payable_paise).toBe(243000 - 100000 - 50000);

    // Below ₹1,499 incurs ₹99 domestic shipping; NORETURN5 keeps constant code
    expect(FINAL_SALE_PROMO_CODE).toBe("NORETURN5");
    const underShipping = buildCartGstBreakdown({
      items: [
        {
          variant_id: "55555555-5555-4555-8555-555555555002",
          sku_code: "SKU-LOW",
          hsn_code: "62041910",
          qty: 1,
          unit_mrp_paise: 120000,
          unit_selling_price_paise: 100000,
          is_fabric_flat_5pct: false,
          is_handicraft_shawl_5pct: false,
        },
      ],
      couponCode: null,
      voucherRedeemedPaise: 0,
      storeCreditUsedPaise: 0,
      placeOfSupplyCode: "29",
    });
    expect(underShipping.shipping_fee_paise).toBe(9900);
    expect(underShipping.total_cgst_paise).toBe(0);
    expect(underShipping.total_igst_paise).toBeGreaterThan(0);

    const usdDdp = estimateInternationalDdpPreview(500000, "USD");
    expect(usdDdp.isDomesticInr).toBe(false);
    expect(usdDdp.grandTotalMinor).toBe(
      usdDdp.convertedSubtotalMinor + usdDdp.ddpDutiesTaxesMinor
    );
  });
});
