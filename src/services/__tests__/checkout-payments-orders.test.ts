import { describe, expect, it } from "vitest";
import { OrderSchema } from "@/contracts";
import {
  filterAndSortAdminOrders,
  getIstDateKey,
  matchesIstDateFilter,
} from "@/lib/orders-utils";
import { PetalsApiError } from "@/services/api/http-client";
import { SEED_STAFF_OWNER } from "@/services/mocks/fixtures/admin.fixtures";
import { SEED_PRODUCTS_EN } from "@/services/mocks/fixtures/catalog.fixtures";
import { createMockApiClient } from "@/services/mocks/mock-client";

describe("Checkout Login Gate, Payment Steps & Admin Orders/Slips", () => {
  it("blocks unauthenticated confirmOrder with AUTH_REQUIRED and preserves guest cart across login", async () => {
    const client = createMockApiClient();
    await client.identity.logout();
    expect(await client.identity.getCurrentCustomer()).toBeNull();

    const beforeCart = await client.cartCheckout.getCart();
    expect(beforeCart.items.length).toBeGreaterThanOrEqual(1);

    const session = await client.cartCheckout.createCheckoutSession({
      pincode: "302001",
      place_of_supply_code: "08",
      payment_preference: "UPI_INTENT",
      currency_code: "INR",
    });

    await expect(
      client.cartCheckout.confirmOrder({
        checkout_session_id: session.checkout_session_id,
        payment_preference: "UPI_INTENT",
        currency_code: "INR",
        payment_reference: "435612987654",
      })
    ).rejects.toSatisfy(
      (err: unknown) =>
        err instanceof PetalsApiError &&
        err.status === 401 &&
        err.code === "AUTH_REQUIRED"
    );

    // Sign in and verify guest cart remained intact
    const authRes = await client.identity.loginUnified({
      identifier: "ananya.sharma@example.in",
      password: "Password123!",
    });
    expect(authRes.kind).toBe("CUSTOMER");
    const afterCart = await client.cartCheckout.getCart();
    expect(afterCart.items.length).toBe(beforeCart.items.length);
  });

  it("handles UPI QR/UTR pending verification, PARTIAL_COD split, and COD transitions + Admin verification", async () => {
    const client = createMockApiClient();

    // 1. UPI_INTENT with UTR -> PENDING_PAYMENT_VERIFICATION
    const upiSession = await client.cartCheckout.createCheckoutSession({
      pincode: "302001",
      place_of_supply_code: "08",
      payment_preference: "UPI_INTENT",
      currency_code: "INR",
    });
    const upiOrder = OrderSchema.parse(
      await client.cartCheckout.confirmOrder({
        checkout_session_id: upiSession.checkout_session_id,
        payment_preference: "UPI_INTENT",
        currency_code: "INR",
        payment_reference: "435612987654",
        payment_verification_status: "PENDING_VERIFICATION",
      })
    );
    expect(upiOrder.order_status).toBe("PENDING_PAYMENT_VERIFICATION");
    expect(upiOrder.payment_verification_status).toBe("PENDING_VERIFICATION");
    expect(upiOrder.payment_reference).toBe("435612987654");

    // 2. Re-add item and test PARTIAL_COD
    await client.cartCheckout.addItem(SEED_PRODUCTS_EN[0]!.variants[1]!.id, 1);
    const partialSession = await client.cartCheckout.createCheckoutSession({
      pincode: "110001",
      place_of_supply_code: "07",
      payment_preference: "PARTIAL_COD",
      currency_code: "INR",
    });
    const partialOrder = OrderSchema.parse(
      await client.cartCheckout.confirmOrder({
        checkout_session_id: partialSession.checkout_session_id,
        payment_preference: "PARTIAL_COD",
        currency_code: "INR",
        payment_reference: "435699887766",
        payment_verification_status: "PENDING_VERIFICATION",
      })
    );
    expect(partialOrder.payment_mode).toBe("PARTIAL_COD");
    expect(partialOrder.order_status).toBe("PENDING_PAYMENT_VERIFICATION");
    expect(
      (partialOrder.prepaid_paid_minor ?? 0) +
        (partialOrder.cod_collectible_minor ?? 0)
    ).toBe(partialOrder.grand_total_minor);

    // 3. Re-add item and test standard COD
    await client.cartCheckout.addItem(SEED_PRODUCTS_EN[0]!.variants[1]!.id, 1);
    const codSession = await client.cartCheckout.createCheckoutSession({
      pincode: "302001",
      place_of_supply_code: "08",
      payment_preference: "COD",
      currency_code: "INR",
    });
    const codOrder = OrderSchema.parse(
      await client.cartCheckout.confirmOrder({
        checkout_session_id: codSession.checkout_session_id,
        payment_preference: "COD",
        currency_code: "INR",
        payment_verification_status: "NOT_REQUIRED",
      })
    );
    expect(codOrder.payment_mode).toBe("COD");
    expect(codOrder.order_status).toBe("CONFIRMED");
    expect(codOrder.payment_verification_status).toBe("NOT_REQUIRED");

    // 4. Admin verifies UPI payment -> transitions to CONFIRMED + VERIFIED
    await client.admin.loginStaff({
      email: SEED_STAFF_OWNER.email,
      password: "Password123!",
      totp_code: "123456",
    });
    const adminOrders = await client.admin.listOrdersAdmin();
    expect(adminOrders.some((o) => o.id === upiOrder.id)).toBe(true);
    expect(adminOrders.every((o) => Boolean(o.shipping_address_line_1))).toBe(
      true
    );

    const verified = await client.admin.updateOrderFulfillmentStatus(
      upiOrder.id,
      {
        payment_verification_status: "VERIFIED",
        order_status: "CONFIRMED",
      }
    );
    expect(verified.payment_verification_status).toBe("VERIFIED");
    expect(verified.order_status).toBe("CONFIRMED");
    expect(verified.payment_verified_by_staff_name).toBe(
      SEED_STAFF_OWNER.full_name
    );
  });

  it("isolates IST Today orders accurately from historical orders and sorts cleanly", async () => {
    const client = createMockApiClient();
    await client.admin.loginStaff({
      email: SEED_STAFF_OWNER.email,
      password: "Password123!",
      totp_code: "123456",
    });
    const allOrders = await client.admin.listOrdersAdmin();
    const fixedNow = new Date("2026-12-19T18:45:00Z"); // 2026-12-20 00:15 IST!

    // UTC 2026-12-19T18:45Z is 2026-12-20 in Asia/Kolkata
    expect(getIstDateKey(fixedNow)).toBe("2026-12-20");
    expect(
      matchesIstDateFilter(
        "2026-12-19T19:00:00Z", // 2026-12-20 00:30 IST
        "TODAY",
        undefined,
        undefined,
        fixedNow
      )
    ).toBe(true);
    expect(
      matchesIstDateFilter(
        "2026-12-19T18:00:00Z", // 2026-12-19 23:30 IST
        "TODAY",
        undefined,
        undefined,
        fixedNow
      )
    ).toBe(false);

    const sampleOrders = [
      { ...allOrders[0]!, id: "o-today", placed_at: "2026-12-19T19:00:00Z", grand_total_minor: 500000 },
      { ...allOrders[0]!, id: "o-yest", placed_at: "2026-12-19T12:00:00Z", grand_total_minor: 150000 },
      { ...allOrders[0]!, id: "o-old", placed_at: "2026-11-01T12:00:00Z", grand_total_minor: 900000 },
    ];

    const todayOnly = filterAndSortAdminOrders(sampleOrders, {
      datePreset: "TODAY",
      paymentFilter: "ALL",
      statusFilter: "ALL",
      channelFilter: "ALL",
      sortBy: "NEWEST",
      nowDate: fixedNow,
    });
    expect(todayOnly.map((o) => o.id)).toEqual(["o-today"]);

    const descSorted = filterAndSortAdminOrders(sampleOrders, {
      datePreset: "ALL",
      paymentFilter: "ALL",
      statusFilter: "ALL",
      channelFilter: "ALL",
      sortBy: "TOTAL_DESC",
      nowDate: fixedNow,
    });
    expect(descSorted.map((o) => o.id)).toEqual(["o-old", "o-today", "o-yest"]);
  });
});
