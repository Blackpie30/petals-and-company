import { afterEach, describe, expect, it } from "vitest";
import {
  AdminInventoryRowSchema,
  BannerSchema,
  CartSchema,
  CatalogSearchResponseSchema,
  CustomerAddressSchema,
  CustomerProfileSchema,
  ExcelImportJobSchema,
  HomepageSectionSchema,
  OrderSchema,
  OwnerFinanceSummarySchema,
  ProductDetailSchema,
  ReturnDossierSchema,
} from "@/contracts";
import { getApiClient, PetalsApiError } from "../api";
import { getApiMode } from "../config";
import { SEED_PRODUCTS_EN } from "../mocks/fixtures/catalog.fixtures";
import { SEED_ORDERS } from "../mocks/fixtures/customer-orders-returns.fixtures";

describe("shared Zod contracts and mock/live service adapter", () => {
  const originalMode = process.env.NEXT_PUBLIC_API_MODE;

  afterEach(() => {
    if (originalMode === undefined) {
      delete process.env.NEXT_PUBLIC_API_MODE;
    } else {
      process.env.NEXT_PUBLIC_API_MODE = originalMode;
    }
  });

  it("validates all seed catalog fixtures against ProductDetailSchema", () => {
    for (const product of SEED_PRODUCTS_EN) {
      expect(() => ProductDetailSchema.parse(product)).not.toThrow();
    }
  });

  it("toggles cleanly between mock and live mode via NEXT_PUBLIC_API_MODE", () => {
    delete process.env.NEXT_PUBLIC_API_MODE;
    expect(getApiMode()).toBe("mock");

    process.env.NEXT_PUBLIC_API_MODE = "live";
    expect(getApiMode()).toBe("live");
    const liveClient = getApiClient();
    expect(typeof liveClient.catalog.searchCatalog).toBe("function");

    process.env.NEXT_PUBLIC_API_MODE = "mock";
    expect(getApiMode()).toBe("mock");
  });

  it("validates mock search, cart GST breakdown, orders, and admin dossiers", async () => {
    process.env.NEXT_PUBLIC_API_MODE = "mock";
    const api = getApiClient();

    const searchRes = await api.catalog.searchCatalog({ locale: "en" });
    expect(() => CatalogSearchResponseSchema.parse(searchRes)).not.toThrow();
    expect(searchRes.items.length).toBeGreaterThanOrEqual(5);

    const customer = await api.identity.getCurrentCustomer();
    expect(() => CustomerProfileSchema.parse(customer)).not.toThrow();

    const addresses = await api.identity.listAddresses();
    for (const addr of addresses) {
      expect(() => CustomerAddressSchema.parse(addr)).not.toThrow();
    }

    const cart = await api.cartCheckout.getCart("08");
    expect(() => CartSchema.parse(cart)).not.toThrow();
    expect(cart.gst_breakdown.platform_fee_paise).toBe(0);

    const orders = await api.ordersReturns.listOrders();
    for (const order of orders) {
      expect(() => OrderSchema.parse(order)).not.toThrow();
    }

    const dossier = await api.admin.getReturnDossier(
      "eeeeeeee-eeee-4eee-8eee-eeeeeeeee001"
    );
    expect(() => ReturnDossierSchema.parse(dossier)).not.toThrow();

    const finance = await api.admin.getOwnerFinanceSummary();
    expect(() => OwnerFinanceSummarySchema.parse(finance)).not.toThrow();

    const inventory = await api.admin.listInventory();
    for (const row of inventory) {
      expect(() => AdminInventoryRowSchema.parse(row)).not.toThrow();
    }

    const excelJob = await api.admin.runExcelImport({
      filename: "test.xlsx",
      mode: "DRY_RUN",
    });
    expect(() => ExcelImportJobSchema.parse(excelJob)).not.toThrow();
    expect(excelJob.gst_cliff_warnings).toBe(1);

    const bannersEn = await api.catalog.getBanners("en");
    expect(bannersEn.map((b) => b.placement)).toEqual([
      "ANNOUNCEMENT_RIBBON",
      "HOME_HERO",
      "HOME_EDITORIAL_MID",
    ]);
    for (const banner of bannersEn) {
      expect(() => BannerSchema.parse(banner)).not.toThrow();
    }

    const sectionsHi = await api.catalog.getHomepageSections("hi");
    expect(sectionsHi.length).toBe(3);
    for (const section of sectionsHi) {
      expect(() => HomepageSectionSchema.parse(section)).not.toThrow();
      expect(section.items.length).toBeGreaterThan(0);
    }
  });

  it("enforces Pre-T&C return eligibility gate and NORETURN5 consent gate", async () => {
    process.env.NEXT_PUBLIC_API_MODE = "mock";
    const api = getApiClient();

    const eligible = await api.ordersReturns.validateReturnEligibility({
      order_id: SEED_ORDERS[0]!.id,
      order_item_id: SEED_ORDERS[0]!.items[0]!.id,
    });
    expect(eligible.eligible).toBe(true);
    expect(eligible.tc_document).not.toBeNull();

    const waived = await api.ordersReturns.validateReturnEligibility({
      order_id: SEED_ORDERS[1]!.id,
      order_item_id: SEED_ORDERS[1]!.items[0]!.id,
    });
    expect(waived.eligible).toBe(false);
    expect(waived.ineligibility_reason_code).toBe("FINAL_SALE_PROMO_WAIVED");
    expect(waived.tc_document).toBeNull();

    await expect(
      api.cartCheckout.applyTender({ coupon_code: "NORETURN5" })
    ).rejects.toBeInstanceOf(PetalsApiError);

    const updatedCart = await api.cartCheckout.applyTender({
      coupon_code: "NORETURN5",
      accept_final_sale_waiver: true,
    });
    expect(updatedCart.return_waived_by_promo).toBe(true);
  });

  it("emits simulated SSE stock updates on optimistic inventory edit", async () => {
    process.env.NEXT_PUBLIC_API_MODE = "mock";
    const api = getApiClient();
    const product = SEED_PRODUCTS_EN[0]!;
    const variant = product.variants[1]!;

    const received: number[] = [];
    const unsubscribe = api.inventoryStream.subscribe(product.id, (evt) => {
      if (evt.variant_id === variant.id) {
        received.push(evt.available_qty);
      }
    });

    const updated = await api.admin.adjustInventoryQty({
      variant_id: variant.id,
      node_id: variant.primary_node_id,
      delta_qty: -1,
      expected_version: variant.inventory_version,
    });
    unsubscribe();

    expect(updated.available_qty).toBe(1);
    expect(received).toEqual([1]);
  });
});
