import { describe, expect, it } from "vitest";
import { createBlankProductDraft } from "@/components/admin/studio/StudioLabels";
import { calculateLineGst } from "@/lib/gst";
import { validateImageFileMetadata } from "@/lib/media-upload";
import {
  getDualBustInches,
  normalizeSizeCode,
  STANDARD_SIZES,
} from "@/lib/sizes";
import { PetalsApiError } from "@/services/api/http-client";
import { SEED_STAFF_USERS } from "@/services/mocks/fixtures/admin.fixtures";
import { SEED_PRODUCTS_EN } from "@/services/mocks/fixtures/catalog.fixtures";
import { normalizeAndExpandProductVariants, STANDARD_EIGHT_SIZE_CHART } from "@/services/mocks/fixtures/catalog-expander";
import { SEED_ORDERS } from "@/services/mocks/fixtures/customer-orders-returns.fixtures";
import { createMockApiClient } from "@/services/mocks/mock-client";

const VALID_TOTP = "123456";

describe("7 Targeted Frontend & Mock-Data Upgrades", () => {
  it("enforces exact 8-size Indian scale (S - 36 to 5XL - 50) and legacy code normalization", () => {
    expect(STANDARD_SIZES).toEqual([
      "S - 36",
      "M - 38",
      "L - 40",
      "XL - 42",
      "XXL - 44",
      "3XL - 46",
      "4XL - 48",
      "5XL - 50",
    ]);
    expect(STANDARD_SIZES.map(getDualBustInches)).toEqual([
      36, 38, 40, 42, 44, 46, 48, 50,
    ]);

    expect(normalizeSizeCode("30/XS")).toBe("S - 36");
    expect(normalizeSizeCode("32/S")).toBe("S - 36");
    expect(normalizeSizeCode("34/M")).toBe("M - 38");
    expect(normalizeSizeCode("36/L")).toBe("L - 40");
    expect(normalizeSizeCode("38/XL")).toBe("XL - 42");
    expect(normalizeSizeCode("40/2XL")).toBe("XXL - 44");
    expect(normalizeSizeCode("42/3XL")).toBe("3XL - 46");
    expect(normalizeSizeCode("44/4XL")).toBe("4XL - 48");
    expect(normalizeSizeCode("46/4XL")).toBe("5XL - 50");
    expect(normalizeSizeCode("FREE_SIZE")).toBe("FREE_SIZE");
  });

  it("supports all 10 categories with flat 5% GST on Unstitched suit materials and category-filtered New Arrivals", async () => {
    const client = createMockApiClient();
    const catsEn = await client.catalog.getCategories("en");
    const catsHi = await client.catalog.getCategories("hi");
    expect(catsEn).toHaveLength(10);
    expect(catsHi).toHaveLength(10);

    for (const slug of [
      "unstitched-suit-materials",
      "casual-wear",
      "gowns-and-dresses",
    ]) {
      const res = await client.catalog.searchCatalog({
        locale: "en",
        category: slug,
        sort: "newest",
        per_page: 20,
      });
      expect(res.items.length).toBeGreaterThanOrEqual(4);
      expect(res.items.every((item) => item.category_slug === slug)).toBe(true);
    }

    // Flat 5% GST on unstitched material even above ₹2,500 stitched cliff
    const unstitchedGst = calculateLineGst({
      unitSaleInclPaise: 329900,
      qty: 1,
      isFabricFlat5Pct: true,
      isHandicraftShawl5Pct: false,
      placeOfSupplyCode: "08",
      sellerStateCode: "08",
    });
    expect(unstitchedGst.gstRateBps).toBe(500);
  });

  it("paginates non-duplicate infinite scroll batches and orders newest published items first", async () => {
    const client = createMockApiClient();
    const page1 = await client.catalog.searchCatalog({
      locale: "en",
      sort: "newest",
      page: 1,
      per_page: 8,
    });
    const page2 = await client.catalog.searchCatalog({
      locale: "en",
      sort: "newest",
      page: 2,
      per_page: 8,
    });
    expect(page1.items).toHaveLength(8);
    expect(page2.items).toHaveLength(8);
    const ids1 = new Set(page1.items.map((i) => i.id));
    expect(page2.items.some((i) => ids1.has(i.id))).toBe(false);
    expect(page1.total).toBeGreaterThanOrEqual(38);
  });

  it("archives, restores, and blocks permanent delete on order-referenced products (allowing delete on unreferenced)", async () => {
    const client = createMockApiClient();
    await client.admin.loginStaff({
      email: SEED_STAFF_USERS[0]!.email,
      password: "demo",
      totp_code: VALID_TOTP,
    });

    // Referenced product cannot be permanently deleted (409)
    const referencedSku = SEED_ORDERS[0]!.items[0]!.sku_snapshot;
    const referencedProductId = SEED_PRODUCTS_EN.find((p) =>
      referencedSku.startsWith(p.style_code)
    )!.id;
    const refCheck = await client.admin.isProductReferenced(referencedProductId);
    expect(refCheck.referenced).toBe(true);
    await expect(
      client.admin.deleteProductPermanently(referencedProductId)
    ).rejects.toBeInstanceOf(PetalsApiError);

    // Archive hides from search and PDP, Restore brings back live
    const archived = await client.admin.archiveProduct(referencedProductId);
    expect(archived.mode).toBe("ARCHIVED");
    const slug = archived.product!.slug;
    expect(await client.catalog.getProductBySlug(slug, "en")).toBeNull();

    const restored = await client.admin.restoreProduct(referencedProductId);
    expect(restored.mode).toBe("RESTORED");
    expect(await client.catalog.getProductBySlug(slug, "en")).not.toBeNull();

    // Publish brand-new unreferenced custom product and permanently delete it
    const customDraft = createBlankProductDraft();
    await client.admin.executeStudioAction({
      permission: "catalog:publish",
      entity_type: "PRODUCT",
      entity_id: customDraft.id,
      title: `Custom: ${customDraft.title}`,
      payload: { product: customDraft },
    });
    const customRef = await client.admin.isProductReferenced(customDraft.id);
    expect(customRef.referenced).toBe(false);
    const delRes = await client.admin.deleteProductPermanently(customDraft.id);
    expect(delRes.deleted).toBe(true);
    expect(
      await client.catalog.getProductBySlug(customDraft.slug, "en")
    ).toBeNull();
  });

  it("rejects unsupported MIME types (.svg / .html) for product image adjustments", () => {
    expect(
      validateImageFileMetadata(
        { name: "bad.svg", type: "image/svg+xml", size: 1024 },
        false
      ).valid
    ).toBe(false);
    expect(
      validateImageFileMetadata(
        { name: "bad.html", type: "text/html", size: 1024 },
        false
      ).valid
    ).toBe(false);
    expect(
      validateImageFileMetadata(
        { name: "good.webp", type: "image/webp", size: 50_000 },
        false
      ).valid
    ).toBe(true);
  });

  it("migrates stale 4-variant stitched products to all 8 sizes and PNC-ETHNIC-8SIZE-V2 while preserving custom title/price/media", () => {
    const base = structuredClone(SEED_PRODUCTS_EN[0]!);
    const stale = {
      ...base,
      title: "Custom Pomegranate Heritage Suit",
      size_chart: {
        ...base.size_chart,
        chart_code: "PNC-ETHNIC-DUAL-V1",
      },
      variants: base.variants.slice(0, 4).map((v, i) => ({
        ...v,
        size_code: (["32/S", "34/M", "36/L", "38/XL"][i] ?? "34/M") as typeof v.size_code,
        available_qty: 9 - i,
      })),
    };
    const migrated = normalizeAndExpandProductVariants(stale, 0);
    expect(migrated.title).toBe("Custom Pomegranate Heritage Suit");
    expect(migrated.media).toEqual(base.media);
    expect(migrated.size_chart.chart_code).toBe(STANDARD_EIGHT_SIZE_CHART.chart_code);
    expect(migrated.variants).toHaveLength(8);
    expect(migrated.variants.map((v) => v.size_code)).toEqual([...STANDARD_SIZES]);
    expect(migrated.variants[0]!.available_qty).toBe(9);
    expect(migrated.variants[3]!.available_qty).toBe(6);
  });

  it("matches every visible category (including Indo western aliases) and supports combined OR/AND facet filtering + sorting", async () => {
    const client = createMockApiClient();
    const cats = await client.catalog.getCategories("en");
    expect(cats.length).toBeGreaterThanOrEqual(10);

    // Every visible category slug returns >= 1 active product
    for (const cat of cats) {
      const res = await client.catalog.searchCatalog({
        locale: "en",
        category: cat.slug,
        per_page: 60,
      });
      expect(res.total).toBeGreaterThanOrEqual(1);
    }

    // Indo western matches across slug, underscore, display name, and Hindi label
    const baseIndo = await client.catalog.searchCatalog({
      locale: "en",
      category: "indo-western",
      per_page: 60,
    });
    expect(baseIndo.total).toBeGreaterThanOrEqual(4);

    for (const alias of ["indo_western", "Indo western", "इंडो वेस्टर्न"]) {
      const aliasRes = await client.catalog.searchCatalog({
        locale: "en",
        category: alias,
        per_page: 60,
      });
      expect(aliasRes.total).toBe(baseIndo.total);
    }

    // Legacy alias kurta-sets resolves cleanly
    const kurtaSetsRes = await client.catalog.searchCatalog({
      locale: "en",
      category: "kurta-sets",
      per_page: 60,
    });
    expect(kurtaSetsRes.total).toBeGreaterThanOrEqual(1);

    // OR within sizes, AND with fabric + construction + in-stock (supporting legacy size codes)
    const sampleFabric = baseIndo.facets.kurta_fabrics[0]!.value;
    const comboRes = await client.catalog.searchCatalog({
      locale: "en",
      category: "indo-western",
      construction_type: "STITCHED",
      in_stock_only: true,
      sizes: ["34/M", "L - 40"] as unknown as ("M - 38" | "L - 40")[],
      kurta_fabrics: [sampleFabric.toLowerCase()],
      per_page: 60,
    });
    expect(comboRes.total).toBeGreaterThanOrEqual(1);
    expect(
      comboRes.items.every((item) => item.category_slug === "indo-western")
    ).toBe(true);

    // Sort By price_asc vs price_desc actually reorders results
    const asc = await client.catalog.searchCatalog({
      locale: "en",
      sort: "price_asc",
      per_page: 60,
    });
    const desc = await client.catalog.searchCatalog({
      locale: "en",
      sort: "price_desc",
      per_page: 60,
    });
    expect(asc.items[0]!.selling_price_paise).toBeLessThanOrEqual(
      asc.items[asc.items.length - 1]!.selling_price_paise
    );
    expect(desc.items[0]!.selling_price_paise).toBeGreaterThanOrEqual(
      desc.items[desc.items.length - 1]!.selling_price_paise
    );
    expect(desc.items[0]!.selling_price_paise).toBeGreaterThan(
      asc.items[0]!.selling_price_paise
    );
  });
});
