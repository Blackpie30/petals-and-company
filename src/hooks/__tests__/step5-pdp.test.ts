import { describe, expect, it, vi } from "vitest";
import {
  EngagementBeaconBatchSchema,
  ProductDetailSchema,
  ServiceabilitySchema,
} from "@/contracts";
import {
  accumulateActiveDwell,
  buildEngagementBatch,
  createTelemetryAccumulator,
  sendTelemetryBatch,
} from "@/hooks/useEngagementTelemetry";
import {
  applyInventoryStreamEvent,
  deriveStockStatus,
} from "@/hooks/useInventoryStream";
import { createMockApiClient } from "@/services/mocks/mock-client";

const PRODUCT_ID = "44444444-4444-4444-8444-444444444001";
const VARIANT_ID = "55555555-5555-4555-8555-555555555003";
const NODE_ID = "11111111-1111-4111-8111-111111111001";
const SESSION_ID = "66666666-6666-4666-8666-666666666001";

describe("Step 5 PDP SSE stock, DPDP consent gate, and mock contracts", () => {
  it("applies SSE inventory stream events monotonically and drops stale versions", () => {
    const initial = {
      [VARIANT_ID]: {
        available_qty: 3,
        status: "IN_STOCK" as const,
        version: 1,
        updated_at: "2026-12-01T10:00:00.000Z",
      },
    };

    const lowStock = applyInventoryStreamEvent(initial, {
      variant_id: VARIANT_ID,
      product_id: PRODUCT_ID,
      node_id: NODE_ID,
      available_qty: 2,
      status: deriveStockStatus(2),
      version: 2,
      updated_at: "2026-12-01T10:05:00.000Z",
    });

    expect(lowStock[VARIANT_ID]?.status).toBe("LOW_STOCK");
    expect(lowStock[VARIANT_ID]?.available_qty).toBe(2);

    const outOfStock = applyInventoryStreamEvent(lowStock, {
      variant_id: VARIANT_ID,
      product_id: PRODUCT_ID,
      node_id: NODE_ID,
      available_qty: 0,
      status: deriveStockStatus(0),
      version: 3,
      updated_at: "2026-12-01T10:06:00.000Z",
    });

    expect(outOfStock[VARIANT_ID]?.status).toBe("OUT_OF_STOCK");
    expect(outOfStock[VARIANT_ID]?.available_qty).toBe(0);

    // Stale version 2 must not overwrite version 3
    const ignored = applyInventoryStreamEvent(outOfStock, {
      variant_id: VARIANT_ID,
      product_id: PRODUCT_ID,
      node_id: NODE_ID,
      available_qty: 5,
      status: "IN_STOCK",
      version: 2,
      updated_at: "2026-12-01T10:05:00.000Z",
    });

    expect(ignored[VARIANT_ID]?.status).toBe("OUT_OF_STOCK");
    expect(ignored[VARIANT_ID]?.version).toBe(3);
  });

  it("blocks telemetry beacons when ANALYTICS_ENGAGEMENT consent is false and emits valid batch when true", () => {
    let acc = createTelemetryAccumulator(1_000);
    acc = accumulateActiveDwell(acc, 6_000); // 5,000ms active dwell
    acc.events.push({
      product_id: PRODUCT_ID,
      event_type: "ZOOM_CLICK",
      occurred_at: "2026-12-01T10:00:05.000Z",
    });

    const batch = buildEngagementBatch(SESSION_ID, PRODUCT_ID, acc, 6_000);
    expect(batch).not.toBeNull();
    expect(EngagementBeaconBatchSchema.parse(batch).events).toHaveLength(2);

    const transportSpy = vi.fn(() => true);

    const sentWithoutConsent = sendTelemetryBatch(batch, false, transportSpy);
    expect(sentWithoutConsent).toBe(false);
    expect(transportSpy).not.toHaveBeenCalled();

    const sentWithConsent = sendTelemetryBatch(batch, true, transportSpy);
    expect(sentWithConsent).toBe(true);
    expect(transportSpy).toHaveBeenCalledTimes(1);
  });

  it("pauses active dwell accumulation after 30s idle", () => {
    let acc = createTelemetryAccumulator(0);
    acc = accumulateActiveDwell(acc, 45_000);
    expect(acc.activeDwellMs).toBe(0);
    expect(acc.lastActiveAt).toBeNull();
  });

  it("localizes PDP details cleanly across en/hi and validates pincode serviceability", async () => {
    const client = createMockApiClient();

    const [enProduct, hiProduct, jaipurSvc, delhiSvc] = await Promise.all([
      client.catalog.getProductBySlug("pomegranate-rani-chanderi-suit-set", "en"),
      client.catalog.getProductBySlug("pomegranate-rani-chanderi-suit-set", "hi"),
      client.serviceability.checkPincode("302001"),
      client.serviceability.checkPincode("110001"),
    ]);

    expect(enProduct).not.toBeNull();
    expect(hiProduct).not.toBeNull();
    expect(ProductDetailSchema.parse(enProduct).title).toContain("Pomegranate");
    expect(ProductDetailSchema.parse(hiProduct).title).not.toBe(
      enProduct?.title
    );

    expect(ServiceabilitySchema.parse(jaipurSvc).cod_serviceable).toBe(true);
    expect(jaipurSvc.partial_cod_required).toBe(false);

    expect(ServiceabilitySchema.parse(delhiSvc).partial_cod_required).toBe(
      true
    );
    expect(delhiSvc.partial_cod_deposit_paise).toBeGreaterThan(0);
  });
});
