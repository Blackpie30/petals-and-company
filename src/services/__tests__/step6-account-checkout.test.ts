import { describe, expect, it } from "vitest";
import { DataPrincipalRequestSchema, OrderSchema } from "@/contracts";
import { sanitizeNextPath } from "@/lib/auth-redirect";
import { PetalsApiError } from "@/services/api/http-client";
import { createMockApiClient } from "@/services/mocks/mock-client";

describe("Step 6 Auth Redirect, Account Portal, Partial COD & Checkout", () => {
  it("restricts /login?next= strictly to safe same-origin relative paths", () => {
    expect(sanitizeNextPath("/checkout")).toBe("/checkout");
    expect(sanitizeNextPath("/account?tab=orders")).toBe("/account?tab=orders");
    expect(sanitizeNextPath("//evil.example.com")).toBe("/account");
    expect(sanitizeNextPath("https://evil.example.com/phish")).toBe("/account");
    expect(sanitizeNextPath("/\\evil")).toBe("/account");
    expect(sanitizeNextPath("javascript:alert(1)")).toBe("/account");
  });

  it("supports dual auth, atomic default address switching, and DPDP schema parity", async () => {
    const client = createMockApiClient();

    await client.identity.logout();
    expect(await client.identity.getCurrentCustomer()).toBeNull();

    const otpReq = await client.identity.sendOtp({
      phone_e164: "+919829012345",
      channel: "WHATSAPP",
      purpose: "LOGIN",
    });
    const session = await client.identity.verifyOtp({
      request_id: otpReq.request_id,
      otp: "123456",
    });
    expect(session.customer.account_code).toMatch(/^PNC-ACC-\d{6}$/);
    expect(session.merged_cart_items_count).toBeGreaterThanOrEqual(1);

    const addedAddr = await client.identity.createAddress({
      label: "WORK",
      recipient_name: "Ananya Test",
      phone_e164: "+919829012345",
      address_line_1: "12 Indiranagar",
      city: "Bengaluru",
      state_name: "Karnataka",
      state_code: "29",
      country_code: "IN",
      postal_code: "560001",
      is_default_shipping: true,
      is_default_billing: false,
    });

    const allAddresses = await client.identity.listAddresses();
    const defaultShippingCount = allAddresses.filter(
      (a) => a.is_default_shipping
    ).length;
    expect(defaultShippingCount).toBe(1);
    expect(
      allAddresses.find((a) => a.id === addedAddr.id)?.is_default_shipping
    ).toBe(true);

    const dpr = await client.identity.submitDataPrincipalRequest({
      request_type: "ACCESS",
      details_md: "Please provide a copy of my DPDP consent audit ledger.",
    });
    const parsedDpr = DataPrincipalRequestSchema.parse(dpr);
    expect(parsedDpr.status).toBe("ACKNOWLEDGED");
    expect(parsedDpr.acknowledged_at).toBeTruthy();
    expect(parsedDpr.due_by_at).toBeTruthy();
  });

  it("enforces NORETURN5 waiver, calculates Partial COD splits, and stamps orders cleanly", async () => {
    const client = createMockApiClient();

    await expect(
      client.cartCheckout.applyTender({
        coupon_code: "NORETURN5",
        accept_final_sale_waiver: false,
      })
    ).rejects.toThrow(PetalsApiError);

    const discountedCart = await client.cartCheckout.applyTender({
      coupon_code: "NORETURN5",
      accept_final_sale_waiver: true,
    });
    expect(discountedCart.return_waived_by_promo).toBe(true);
    expect(discountedCart.coupon_discount_paise).toBeGreaterThan(0);

    // Pincode 110001 triggers MEDIUM risk Partial COD in fixtures
    const partialSession = await client.cartCheckout.createCheckoutSession({
      pincode: "110001",
      place_of_supply_code: "07",
      payment_preference: "PARTIAL_COD",
      currency_code: "INR",
    });

    expect(partialSession.rto_risk_band).toBe("MEDIUM");
    expect(partialSession.payment_mode).toBe("PARTIAL_COD");
    expect(partialSession.prepaid_paid_minor).toBeGreaterThan(0);
    expect(
      partialSession.prepaid_paid_minor + partialSession.cod_collectible_minor
    ).toBe(partialSession.grand_total_minor);

    const confirmedOrder = await client.cartCheckout.confirmOrder({
      checkout_session_id: partialSession.checkout_session_id,
      guest_shipping_address: {
        recipient_name: "Meera Guest",
        phone_e164: "+919811054321",
        address_line_1: "14 Connaught Place",
        city: "New Delhi",
        state_name: "Delhi",
        state_code: "07",
        postal_code: "110001",
      },
      payment_preference: "PARTIAL_COD",
      currency_code: "INR",
    });

    const parsedOrder = OrderSchema.parse(confirmedOrder);
    expect(parsedOrder.order_number).toMatch(/^PNC-2612-\d{6}$/);
    expect(parsedOrder.return_waived_by_promo).toBe(true);
    expect(parsedOrder.payment_mode).toBe("PARTIAL_COD");
    expect(
      (parsedOrder.prepaid_paid_minor ?? 0) +
        (parsedOrder.cod_collectible_minor ?? 0)
    ).toBe(parsedOrder.grand_total_minor);

    // Cart should be cleared after confirmation
    const postCart = await client.cartCheckout.getCart();
    expect(postCart.items).toHaveLength(0);
  });
});
