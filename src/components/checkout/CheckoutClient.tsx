"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import type {
  CartDTO,
  CheckoutSessionDTO,
  CurrencyCode,
  CustomerAddressDTO,
  GuestShippingAddressInput,
  PaymentPreference,
} from "@/contracts";
import { Link, useRouter } from "@/i18n/navigation";
import { PetalsApiError } from "@/services/api/http-client";
import { getApiClient } from "@/services/api";
import { formatMinorCurrency } from "@/lib/currency";
import {
  estimateInternationalDdpPreview,
  FINAL_SALE_PROMO_CODE,
} from "@/lib/gst";
import { useStorefrontChrome } from "@/components/chrome/StorefrontProvider";
import {
  CheckoutPaymentStep,
  type CheckoutPaymentConfirmPayload,
} from "./CheckoutPaymentStep";

const STATE_OPTIONS = [
  { code: "08", name: "Rajasthan" },
  { code: "29", name: "Karnataka" },
  { code: "07", name: "Delhi" },
  { code: "27", name: "Maharashtra" },
  { code: "33", name: "Tamil Nadu" },
];

const UPI_APPS = ["GPAY", "PHONEPE", "PAYTM", "BHIM"] as const;
const PREVIEW_CURRENCIES: CurrencyCode[] = ["INR", "USD", "GBP", "AED"];

export function CheckoutClient() {
  const t = useTranslations("checkout");
  const router = useRouter();
  const { customer, siteConfig, openAuthModal, refreshCartCount } =
    useStorefrontChrome();

  const [cart, setCart] = useState<CartDTO | null>(null);
  const [addresses, setAddresses] = useState<CustomerAddressDTO[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string>("");
  const [useGuestAddress, setUseGuestAddress] = useState(false);

  const [guestAddr, setGuestAddr] = useState<GuestShippingAddressInput>({
    recipient_name: "",
    phone_e164: "+919829012345",
    address_line_1: "",
    city: "Jaipur",
    state_name: "Rajasthan",
    state_code: "08",
    postal_code: "302001",
  });

  const [couponInput, setCouponInput] = useState("");
  const [noreturnWaiverChecked, setNoreturnWaiverChecked] = useState(false);
  const [voucherInput, setVoucherInput] = useState("");
  const [useStoreCredit, setUseStoreCredit] = useState(false);
  const [promoError, setPromoError] = useState<string | null>(null);

  const [currencyCode, setCurrencyCode] = useState<CurrencyCode>("INR");
  const [paymentPref, setPaymentPref] =
    useState<PaymentPreference>("UPI_INTENT");
  const [upiApp, setUpiApp] =
    useState<(typeof UPI_APPS)[number]>("GPAY");
  const [cardTokenInfo, setCardTokenInfo] = useState<{
    tokenId: string;
    last4: string;
    network: "VISA" | "MASTERCARD" | "RUPAY";
  }>({
    tokenId: "tok_visa_4242",
    last4: "4242",
    network: "VISA",
  });
  const [netbankingBank, setNetbankingBank] = useState("HDFC");
  const [buyerGstin, setBuyerGstin] = useState("");

  const [session, setSession] = useState<CheckoutSessionDTO | null>(null);
  const [checkoutStep, setCheckoutStep] = useState<"REVIEW" | "PAYMENT">(
    "REVIEW"
  );
  const [submitting, setSubmitting] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  const activeAddress = addresses.find((a) => a.id === selectedAddressId);
  const effectiveStateCode =
    !useGuestAddress && activeAddress
      ? activeAddress.state_code
      : guestAddr.state_code;
  const effectivePincode =
    !useGuestAddress && activeAddress
      ? activeAddress.postal_code
      : guestAddr.postal_code;

  const syncCartAndSession = useCallback(async () => {
    const api = getApiClient();
    const safePin = /^\d{6}$/.test(effectivePincode)
      ? effectivePincode
      : "302001";
    const [nextCart, nextSession] = await Promise.all([
      api.cartCheckout.getCart(effectiveStateCode),
      api.cartCheckout.createCheckoutSession({
        address_id:
          !useGuestAddress && selectedAddressId
            ? selectedAddressId
            : undefined,
        pincode: safePin,
        place_of_supply_code: effectiveStateCode,
        payment_preference: paymentPref,
        currency_code: currencyCode,
        buyer_gstin:
          buyerGstin.trim().length === 15 ? buyerGstin.trim() : undefined,
      }),
    ]);
    setCart(nextCart);
    setSession(nextSession);

    if (currencyCode === "INR") {
      if (paymentPref === "COD" && !nextSession.cod_allowed) {
        setPaymentPref(
          nextSession.partial_cod_required ? "PARTIAL_COD" : "UPI_INTENT"
        );
      } else if (
        paymentPref === "PARTIAL_COD" &&
        !nextSession.partial_cod_required
      ) {
        setPaymentPref("UPI_INTENT");
      }
    }
  }, [
    buyerGstin,
    currencyCode,
    effectivePincode,
    effectiveStateCode,
    paymentPref,
    selectedAddressId,
    useGuestAddress,
  ]);

  useEffect(() => {
    let active = true;
    getApiClient()
      .identity.listAddresses()
      .then((list) => {
        if (!active) return;
        setAddresses(list);
        const def =
          list.find((a) => a.is_default_shipping) ?? list[0] ?? null;
        if (def && customer) {
          setSelectedAddressId(def.id);
          setUseGuestAddress(false);
        } else {
          setUseGuestAddress(true);
        }
      })
      .catch(() => {
        setUseGuestAddress(true);
      });
    return () => {
      active = false;
    };
  }, [customer]);

  useEffect(() => {
    let active = true;
    Promise.resolve()
      .then(() => syncCartAndSession())
      .catch(() => {
        // Ignore transient offline errors
      });
    return () => {
      active = false;
      void active;
    };
  }, [syncCartAndSession]);

  const handleCurrencyChange = (nextCurrency: CurrencyCode) => {
    setCurrencyCode(nextCurrency);
    if (nextCurrency !== "INR") {
      setPaymentPref("APPLE_PAY");
    } else {
      setPaymentPref("UPI_INTENT");
    }
  };

  const handleApplyCoupon = async () => {
    setPromoError(null);
    const normalized = couponInput.trim().toUpperCase();
    if (normalized === FINAL_SALE_PROMO_CODE && !noreturnWaiverChecked) {
      setPromoError(t("noreturnWaiverRequired"));
      return;
    }
    try {
      await getApiClient().cartCheckout.applyTender({
        coupon_code: normalized,
        accept_final_sale_waiver:
          normalized === FINAL_SALE_PROMO_CODE ? noreturnWaiverChecked : undefined,
      });
      await syncCartAndSession();
    } catch (err) {
      setPromoError(
        err instanceof PetalsApiError ? err.message : t("noreturnWaiverRequired")
      );
    }
  };

  const handleClearCoupon = async () => {
    setCouponInput("");
    setNoreturnWaiverChecked(false);
    setPromoError(null);
    await getApiClient().cartCheckout.applyTender({ coupon_code: "" });
    await syncCartAndSession();
  };

  const handleApplyVoucher = async () => {
    setPromoError(null);
    await getApiClient().cartCheckout.applyTender({
      gift_voucher_code: voucherInput.trim().toUpperCase(),
    });
    await syncCartAndSession();
  };

  const handleToggleStoreCredit = async (checked: boolean) => {
    setUseStoreCredit(checked);
    await getApiClient().cartCheckout.applyTender({
      use_store_credit: checked,
    });
    await syncCartAndSession();
  };

  const handleContinueToPayment = (e: React.FormEvent) => {
    e.preventDefault();
    setCheckoutError(null);
    if (!customer) {
      setCheckoutError("Please sign in to continue checkout.");
      return;
    }
    if (!session) return;

    if (useGuestAddress || !selectedAddressId) {
      if (
        guestAddr.recipient_name.trim().length < 2 ||
        guestAddr.address_line_1.trim().length < 4 ||
        !/^\d{6}$/.test(guestAddr.postal_code)
      ) {
        setCheckoutError(
          "Please fill in recipient name, street address, and a valid 6-digit pincode."
        );
        return;
      }
    }

    setCheckoutStep("PAYMENT");
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleConfirmPaymentAndOrder = async (
    payload: CheckoutPaymentConfirmPayload
  ) => {
    setCheckoutError(null);
    if (!session) return;
    setSubmitting(true);
    try {
      const order = await getApiClient().cartCheckout.confirmOrder({
        checkout_session_id: session.checkout_session_id,
        address_id:
          !useGuestAddress && selectedAddressId
            ? selectedAddressId
            : undefined,
        guest_shipping_address:
          useGuestAddress || !selectedAddressId ? guestAddr : undefined,
        payment_preference: paymentPref,
        currency_code: currencyCode,
        buyer_gstin:
          buyerGstin.trim().length === 15 ? buyerGstin.trim() : undefined,
        upi_app_hint:
          paymentPref === "UPI_INTENT" ? upiApp : undefined,
        card_token_id:
          paymentPref === "CARD_TOKEN" ? cardTokenInfo.tokenId : undefined,
        card_last4:
          paymentPref === "CARD_TOKEN" ? cardTokenInfo.last4 : undefined,
        card_network:
          paymentPref === "CARD_TOKEN" ? cardTokenInfo.network : undefined,
        netbanking_bank_code:
          paymentPref === "NETBANKING" ? netbankingBank : undefined,
        emi_tenure_months: payload.emi_tenure_months,
        payment_reference: payload.payment_reference,
        payment_verification_status: payload.payment_verification_status,
      });
      await refreshCartCount();
      router.push(`/checkout/success?orderId=${encodeURIComponent(order.id)}`);
    } catch (err) {
      setCheckoutError(
        err instanceof PetalsApiError ? err.message : "Order confirmation failed."
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (cart && cart.items.length === 0) {
    return (
      <div
        data-testid="checkout-empty-state"
        className="mx-auto my-10 max-w-lg rounded-2xl border border-border-hairline bg-surface-elevated p-8 text-center"
      >
        <h1 className="font-display text-2xl font-semibold text-ink-heading">
          {t("emptyTitle")}
        </h1>
        <Link
          href="/c/all"
          className="mt-5 inline-flex min-h-11 items-center rounded-full bg-cta-primary px-6 text-sm font-semibold text-ink-inverse"
        >
          {t("emptyCta")}
        </Link>
      </div>
    );
  }

  // Mandatory Login Gate: block Address, Payment & Place Order for guests
  if (!customer) {
    const itemCount =
      cart?.items.reduce((sum, item) => sum + item.qty, 0) ?? 0;
    const bagTotalPaise = cart?.gst_breakdown.payable_paise ?? 0;
    return (
      <div
        data-testid="checkout-login-gate"
        className="mx-auto my-8 max-w-xl space-y-5 rounded-2xl border border-border-hairline bg-surface-elevated p-8 text-center shadow-card-hover"
      >
        <p className="text-xs font-semibold tracking-widest uppercase text-brand-teal-link">
          Sign In Required
        </p>
        <h1 className="font-display text-3xl font-semibold text-ink-heading">
          Sign In to Continue Checkout
        </h1>
        <p className="text-sm leading-relaxed text-ink-body">
          For order security, GST invoices, and live delivery tracking, please
          sign in or create your account. Your bag ({itemCount}{" "}
          {itemCount === 1 ? "item" : "items"}
          {bagTotalPaise > 0
            ? ` • ${formatMinorCurrency(bagTotalPaise, "INR")}`
            : ""}
          ) is saved and will merge automatically.
        </p>
        <div className="flex flex-col justify-center gap-3 pt-2 sm:flex-row">
          <Link
            href="/login?next=/checkout"
            data-testid="checkout-login-page-link"
            className="inline-flex min-h-11 items-center justify-center rounded-full bg-cta-primary px-7 text-sm font-semibold text-ink-inverse transition-colors hover:bg-cta-hover"
          >
            Sign In / Create Account
          </Link>
          <button
            type="button"
            onClick={openAuthModal}
            data-testid="checkout-signin-btn"
            className="inline-flex min-h-11 items-center justify-center rounded-full border border-brand-anchor bg-canvas px-6 text-sm font-semibold text-brand-anchor hover:bg-surface-card"
          >
            Quick Sign In Popup
          </button>
        </div>
      </div>
    );
  }

  const gst = cart?.gst_breakdown;
  const ddpPreview = estimateInternationalDdpPreview(
    gst?.payable_paise ?? 0,
    currencyCode
  );
  const showNoCostEmi =
    currencyCode === "INR" && (gst?.payable_paise ?? 0) > 500000;
  const isNoreturnTyped =
    couponInput.trim().toUpperCase() === FINAL_SALE_PROMO_CODE ||
    cart?.applied_coupon_code === FINAL_SALE_PROMO_CODE;

  if (checkoutStep === "PAYMENT" && session) {
    const recipientName =
      !useGuestAddress && activeAddress
        ? activeAddress.recipient_name
        : guestAddr.recipient_name || customer.full_name || "Customer";
    const phoneE164 =
      !useGuestAddress && activeAddress
        ? activeAddress.phone_e164
        : guestAddr.phone_e164;
    const addressSummaryText =
      !useGuestAddress && activeAddress
        ? `${activeAddress.address_line_1}${activeAddress.address_line_2 ? `, ${activeAddress.address_line_2}` : ""}, ${activeAddress.city}, ${activeAddress.state_name} ${activeAddress.postal_code}`
        : `${guestAddr.address_line_1}, ${guestAddr.city}, ${guestAddr.state_name} ${guestAddr.postal_code}`;

    return (
      <CheckoutPaymentStep
        paymentPref={paymentPref}
        currencyCode={currencyCode}
        session={session}
        siteConfig={siteConfig}
        grandTotalMinor={ddpPreview.grandTotalMinor}
        addressSummaryText={addressSummaryText}
        recipientName={recipientName}
        phoneE164={phoneE164}
        upiApp={upiApp}
        cardLast4={cardTokenInfo.last4}
        cardNetwork={cardTokenInfo.network}
        netbankingBank={netbankingBank}
        submitting={submitting}
        errorMsg={checkoutError}
        onBack={() => setCheckoutStep("REVIEW")}
        onConfirm={(payload) => void handleConfirmPaymentAndOrder(payload)}
      />
    );
  }

  return (
    <form
      onSubmit={handleContinueToPayment}
      data-testid="checkout-workspace"
      className="space-y-6"
    >
      <div className="border-b border-border-hairline pb-4">
        <p className="text-xs font-semibold tracking-widest uppercase text-brand-teal-link">
          Step 1 of 2 • Address &amp; Payment Method
        </p>
        <h1 className="mt-1 font-display text-2xl font-semibold text-ink-heading sm:text-3xl">
          {t("title")}
        </h1>
        <p className="mt-1 text-xs text-ink-muted">{t("subtitle")}</p>
      </div>

      <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
        <div className="space-y-6 lg:col-span-7">
          <section className="space-y-4 rounded-md border border-border-hairline bg-surface-elevated p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-semibold text-ink-heading">
                {t("addressSectionTitle")}
              </h2>
              {customer && addresses.length > 0 && (
                <button
                  type="button"
                  onClick={() => setUseGuestAddress((prev) => !prev)}
                  data-testid="checkout-toggle-guest-address"
                  className="min-h-11 text-xs font-semibold text-brand-teal-link hover:underline"
                >
                  {useGuestAddress
                    ? t("useSavedAddressBtn")
                    : t("enterGuestAddressBtn")}
                </button>
              )}
            </div>

            {!useGuestAddress && customer && addresses.length > 0 ? (
              <div className="grid gap-3 sm:grid-cols-2">
                {addresses.map((addr) => {
                  const selected = addr.id === selectedAddressId;
                  return (
                    <button
                      key={addr.id}
                      type="button"
                      onClick={() => setSelectedAddressId(addr.id)}
                      data-testid={`checkout-addr-${addr.postal_code}`}
                      className={`min-h-11 rounded-md p-3.5 text-left transition-colors ${
                        selected
                          ? "border-2 border-brand-teal bg-brand-teal-tint/40"
                          : "border border-border-hairline bg-surface-card hover:border-brand-anchor"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs font-semibold text-brand-anchor">
                        <span>{addr.label}</span>
                        <span className="price-tabular">
                          {addr.state_code} • {addr.postal_code}
                        </span>
                      </div>
                      <p className="mt-1 text-sm font-semibold text-ink-heading">
                        {addr.recipient_name}
                      </p>
                      <p className="mt-0.5 text-xs text-ink-muted">
                        {addr.address_line_1}, {addr.city}, {addr.state_name}
                      </p>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div
                data-testid="checkout-guest-address-form"
                className="space-y-3 rounded-sm border border-border-hairline bg-surface-card p-4"
              >
                <p className="text-xs font-semibold text-ink-heading">
                  {t("guestAddressTitle")}
                </p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block space-y-1">
                    <span className="text-xs text-ink-muted">
                      {t("recipientLabel")}
                    </span>
                    <input
                      type="text"
                      value={guestAddr.recipient_name}
                      onChange={(e) =>
                        setGuestAddr((p) => ({
                          ...p,
                          recipient_name: e.target.value,
                        }))
                      }
                      className="min-h-11 w-full rounded-sm border border-border-input bg-surface-elevated px-3 text-sm"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs text-ink-muted">
                      {t("phoneLabel")}
                    </span>
                    <input
                      type="tel"
                      value={guestAddr.phone_e164}
                      onChange={(e) =>
                        setGuestAddr((p) => ({
                          ...p,
                          phone_e164: e.target.value,
                        }))
                      }
                      className="price-tabular min-h-11 w-full rounded-sm border border-border-input bg-surface-elevated px-3 text-sm"
                    />
                  </label>
                </div>

                <label className="block space-y-1">
                  <span className="text-xs text-ink-muted">
                    {t("line1Label")}
                  </span>
                  <input
                    type="text"
                    value={guestAddr.address_line_1}
                    onChange={(e) =>
                      setGuestAddr((p) => ({
                        ...p,
                        address_line_1: e.target.value,
                      }))
                    }
                    className="min-h-11 w-full rounded-sm border border-border-input bg-surface-elevated px-3 text-sm"
                  />
                </label>

                <div className="grid gap-3 sm:grid-cols-3">
                  <label className="block space-y-1">
                    <span className="text-xs text-ink-muted">
                      {t("cityLabel")}
                    </span>
                    <input
                      type="text"
                      value={guestAddr.city}
                      onChange={(e) =>
                        setGuestAddr((p) => ({ ...p, city: e.target.value }))
                      }
                      className="min-h-11 w-full rounded-sm border border-border-input bg-surface-elevated px-3 text-sm"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs text-ink-muted">
                      {t("stateCodeLabel")}
                    </span>
                    <select
                      value={guestAddr.state_code}
                      onChange={(e) => {
                        const match = STATE_OPTIONS.find(
                          (s) => s.code === e.target.value
                        );
                        setGuestAddr((p) => ({
                          ...p,
                          state_code: e.target.value,
                          state_name: match?.name ?? p.state_name,
                        }));
                      }}
                      className="min-h-11 w-full rounded-sm border border-border-input bg-surface-elevated px-3 text-sm"
                    >
                      {STATE_OPTIONS.map((st) => (
                        <option key={st.code} value={st.code}>
                          {st.name} ({st.code})
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs text-ink-muted">
                      {t("pincodeLabel")}
                    </span>
                    <input
                      type="text"
                      maxLength={6}
                      value={guestAddr.postal_code}
                      onChange={(e) =>
                        setGuestAddr((p) => ({
                          ...p,
                          postal_code: e.target.value
                            .replace(/\D/g, "")
                            .slice(0, 6),
                        }))
                      }
                      className="price-tabular min-h-11 w-full rounded-sm border border-border-input bg-surface-elevated px-3 text-sm"
                    />
                  </label>
                </div>
              </div>
            )}

            <label className="block space-y-1 pt-2">
              <span className="text-xs font-medium text-ink-muted">
                {t("buyerGstinLabel")}
              </span>
              <input
                type="text"
                maxLength={15}
                value={buyerGstin}
                onChange={(e) => setBuyerGstin(e.target.value.toUpperCase())}
                placeholder="29ABCDE1234F1Z5"
                className="price-tabular min-h-11 w-full rounded-sm border border-border-input bg-surface-elevated px-3 text-sm uppercase"
              />
            </label>
          </section>

          <section className="space-y-4 rounded-md border border-border-hairline bg-surface-elevated p-5">
            <h2 className="font-display text-lg font-semibold text-ink-heading">
              {t("promoSectionTitle")}
            </h2>

            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                placeholder={t("couponPlaceholder")}
                data-testid="checkout-coupon-input"
                className="price-tabular min-h-11 flex-1 rounded-sm border border-border-input bg-surface-elevated px-3 text-sm uppercase"
              />
              <button
                type="button"
                onClick={() => void handleApplyCoupon()}
                data-testid="checkout-apply-coupon-btn"
                className="min-h-11 rounded-sm bg-brand-anchor px-4 text-xs font-semibold text-ink-inverse hover:bg-brand-anchor-hover"
              >
                {t("applyCouponBtn")}
              </button>
              {cart?.applied_coupon_code && (
                <button
                  type="button"
                  onClick={() => void handleClearCoupon()}
                  className="min-h-11 rounded-sm border border-border-hairline px-3 text-xs font-semibold text-ink-body"
                >
                  {t("clearCouponBtn")}
                </button>
              )}
            </div>

            {isNoreturnTyped && (
              <label
                data-testid="checkout-noreturn-waiver-box"
                className="flex min-h-11 cursor-pointer items-start gap-3 rounded-sm border border-semantic-warning-border bg-semantic-cliff-bg p-3 text-xs text-semantic-warning-ink"
              >
                <input
                  type="checkbox"
                  checked={noreturnWaiverChecked}
                  onChange={(e) => setNoreturnWaiverChecked(e.target.checked)}
                  data-testid="checkout-noreturn-waiver-checkbox"
                  className="mt-0.5 h-5 w-5 shrink-0 accent-brand-anchor"
                />
                <span>{t("noreturnWaiverLabel")}</span>
              </label>
            )}

            {promoError && (
              <p
                role="alert"
                data-testid="checkout-promo-error"
                className="text-xs font-semibold text-semantic-error"
              >
                {promoError}
              </p>
            )}

            <div className="space-y-1.5 border-t border-border-hairline pt-3">
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={voucherInput}
                  onChange={(e) => setVoucherInput(e.target.value.toUpperCase())}
                  placeholder={t("voucherPlaceholder")}
                  data-testid="checkout-voucher-input"
                  className="price-tabular min-h-11 flex-1 rounded-sm border border-border-input bg-surface-elevated px-3 text-sm uppercase"
                />
                <button
                  type="button"
                  onClick={() => void handleApplyVoucher()}
                  data-testid="checkout-apply-voucher-btn"
                  className="min-h-11 rounded-sm border border-brand-anchor bg-canvas px-4 text-xs font-semibold text-brand-anchor hover:bg-brand-teal-tint"
                >
                  {t("applyVoucherBtn")}
                </button>
              </div>
              <p className="text-xs text-ink-muted">{t("voucherNote")}</p>
            </div>

            {customer && customer.store_credit_balance_paise > 0 && (
              <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-sm border border-border-hairline bg-surface-card px-3 py-2 text-xs font-medium text-ink-heading">
                <input
                  type="checkbox"
                  checked={useStoreCredit}
                  onChange={(e) =>
                    void handleToggleStoreCredit(e.target.checked)
                  }
                  data-testid="checkout-store-credit-checkbox"
                  className="h-5 w-5 accent-brand-anchor"
                />
                <span>
                  {t("storeCreditToggle", {
                    balance: formatMinorCurrency(
                      customer.store_credit_balance_paise,
                      "INR"
                    ),
                  })}
                </span>
              </label>
            )}
          </section>

          <section className="space-y-4 rounded-md border border-border-hairline bg-surface-elevated p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-semibold text-ink-heading">
                {t("paymentSectionTitle")}
              </h2>
              {currencyCode === "INR" && (
                <span className="rounded-pill bg-semantic-success-bg px-3 py-1 text-xs font-semibold text-semantic-success">
                  {t("zeroUpiBadge")}
                </span>
              )}
            </div>

            <div className="rounded-sm border border-border-hairline bg-surface-card p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-ink-heading">
                  {t("marketPreviewTitle")}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {PREVIEW_CURRENCIES.map((cur) => (
                    <button
                      key={cur}
                      type="button"
                      onClick={() => handleCurrencyChange(cur)}
                      data-testid={`checkout-currency-${cur}`}
                      className={`min-h-11 rounded-sm border px-3 text-xs font-semibold ${
                        currencyCode === cur
                          ? "border-brand-anchor bg-brand-anchor text-ink-inverse"
                          : "border-border-hairline bg-surface-elevated text-ink-body"
                      }`}
                    >
                      {cur}
                    </button>
                  ))}
                </div>
              </div>
              <p className="mt-2 text-xs text-ink-muted">
                {t("marketPreviewNote")}
              </p>
            </div>

            {currencyCode === "INR" && session && (
              <div
                data-testid={`checkout-rto-${session.rto_risk_band}`}
                className={`rounded-sm border px-3.5 py-2.5 text-xs font-medium ${
                  session.rto_risk_band === "LOW"
                    ? "border-semantic-success/30 bg-semantic-success-bg text-semantic-success"
                    : session.rto_risk_band === "MEDIUM"
                      ? "border-semantic-warning-border bg-semantic-warning-bg text-semantic-warning-ink"
                      : "border-semantic-error/30 bg-semantic-error-bg text-semantic-error"
                }`}
              >
                {session.rto_risk_band === "LOW"
                  ? t("rtoLowBanner")
                  : session.rto_risk_band === "MEDIUM"
                    ? t("rtoMediumBanner", {
                        deposit: formatMinorCurrency(30000, "INR"),
                      })
                    : t("rtoHighBanner")}
              </div>
            )}

            <div className="space-y-2.5">
              {currencyCode === "INR" ? (
                <>
                  <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-sm border border-border-hairline p-3">
                    <span className="flex items-center gap-3 text-sm font-semibold text-ink-heading">
                      <input
                        type="radio"
                        name="payment_pref"
                        checked={paymentPref === "UPI_INTENT"}
                        onChange={() => setPaymentPref("UPI_INTENT")}
                        data-testid="pay-UPI_INTENT"
                        className="h-4 w-4 accent-brand-anchor"
                      />
                      <span>{t("methods.UPI_INTENT")}</span>
                    </span>
                    <span className="text-xs font-semibold text-brand-teal-link">
                      ₹0 Fee
                    </span>
                  </label>

                  {paymentPref === "UPI_INTENT" && (
                    <div className="ml-7 flex flex-wrap gap-2">
                      {UPI_APPS.map((app) => (
                        <button
                          key={app}
                          type="button"
                          onClick={() => setUpiApp(app)}
                          className={`min-h-11 rounded-sm border px-3 text-xs font-semibold ${
                            upiApp === app
                              ? "border-brand-teal bg-brand-teal-tint text-brand-anchor"
                              : "border-border-hairline text-ink-muted"
                          }`}
                        >
                          {app}
                        </button>
                      ))}
                    </div>
                  )}

                  <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-sm border border-border-hairline p-3 text-sm font-medium text-ink-heading">
                    <input
                      type="radio"
                      name="payment_pref"
                      checked={paymentPref === "RUPAY_CC_UPI"}
                      onChange={() => setPaymentPref("RUPAY_CC_UPI")}
                      data-testid="pay-RUPAY_CC_UPI"
                      className="h-4 w-4 accent-brand-anchor"
                    />
                    <span>{t("methods.RUPAY_CC_UPI")}</span>
                  </label>

                  <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-sm border border-border-hairline p-3 text-sm font-medium text-ink-heading">
                    <input
                      type="radio"
                      name="payment_pref"
                      checked={paymentPref === "CARD_TOKEN"}
                      onChange={() => setPaymentPref("CARD_TOKEN")}
                      data-testid="pay-CARD_TOKEN"
                      className="h-4 w-4 accent-brand-anchor"
                    />
                    <span>{t("methods.CARD_TOKEN")}</span>
                  </label>

                  {paymentPref === "CARD_TOKEN" && (
                    <div className="ml-7 space-y-2 rounded-sm bg-surface-card p-3 text-xs">
                      <p className="text-ink-muted">{t("cardTokenNote")}</p>
                      <button
                        type="button"
                        onClick={() =>
                          setCardTokenInfo({
                            tokenId: "tok_visa_4242",
                            last4: "4242",
                            network: "VISA",
                          })
                        }
                        className="min-h-11 rounded-sm border border-brand-teal bg-brand-teal-tint px-3 font-semibold text-brand-anchor"
                      >
                        {t("generateCardTokenBtn")} ({cardTokenInfo.network} ••••{" "}
                        {cardTokenInfo.last4})
                      </button>
                    </div>
                  )}

                  <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-sm border border-border-hairline p-3 text-sm font-medium text-ink-heading">
                    <input
                      type="radio"
                      name="payment_pref"
                      checked={paymentPref === "NETBANKING"}
                      onChange={() => setPaymentPref("NETBANKING")}
                      data-testid="pay-NETBANKING"
                      className="h-4 w-4 accent-brand-anchor"
                    />
                    <span>{t("methods.NETBANKING")}</span>
                  </label>

                  {paymentPref === "NETBANKING" && (
                    <div className="ml-7">
                      <select
                        value={netbankingBank}
                        onChange={(e) => setNetbankingBank(e.target.value)}
                        className="min-h-11 rounded-sm border border-border-input bg-surface-elevated px-3 text-xs font-semibold"
                      >
                        <option value="HDFC">HDFC Bank</option>
                        <option value="ICICI">ICICI Bank</option>
                        <option value="SBI">State Bank of India</option>
                        <option value="AXIS">Axis Bank</option>
                      </select>
                    </div>
                  )}

                  {showNoCostEmi && (
                    <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-sm border border-border-hairline p-3 text-sm font-medium text-ink-heading">
                      <input
                        type="radio"
                        name="payment_pref"
                        checked={paymentPref === "NO_COST_EMI"}
                        onChange={() => setPaymentPref("NO_COST_EMI")}
                        data-testid="pay-NO_COST_EMI"
                        className="h-4 w-4 accent-brand-anchor"
                      />
                      <span>{t("methods.NO_COST_EMI")}</span>
                    </label>
                  )}

                  {session?.cod_allowed && (
                    <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-sm border border-border-hairline p-3 text-sm font-medium text-ink-heading">
                      <input
                        type="radio"
                        name="payment_pref"
                        checked={paymentPref === "COD"}
                        onChange={() => setPaymentPref("COD")}
                        data-testid="pay-COD"
                        className="h-4 w-4 accent-brand-anchor"
                      />
                      <span>{t("methods.COD")}</span>
                    </label>
                  )}

                  {session?.partial_cod_required && (
                    <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-sm border border-semantic-warning-border bg-semantic-warning-bg/50 p-3 text-sm font-medium text-ink-heading">
                      <input
                        type="radio"
                        name="payment_pref"
                        checked={paymentPref === "PARTIAL_COD"}
                        onChange={() => setPaymentPref("PARTIAL_COD")}
                        data-testid="pay-PARTIAL_COD"
                        className="h-4 w-4 accent-brand-anchor"
                      />
                      <span>{t("methods.PARTIAL_COD")}</span>
                    </label>
                  )}
                </>
              ) : (
                <>
                  <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-sm border border-border-hairline p-3 text-sm font-medium text-ink-heading">
                    <input
                      type="radio"
                      name="payment_pref"
                      checked={paymentPref === "APPLE_PAY"}
                      onChange={() => setPaymentPref("APPLE_PAY")}
                      data-testid="pay-APPLE_PAY"
                      className="h-4 w-4 accent-brand-anchor"
                    />
                    <span>{t("methods.APPLE_PAY")}</span>
                  </label>

                  <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-sm border border-border-hairline p-3 text-sm font-medium text-ink-heading">
                    <input
                      type="radio"
                      name="payment_pref"
                      checked={paymentPref === "CARD_TOKEN"}
                      onChange={() => setPaymentPref("CARD_TOKEN")}
                      data-testid="pay-CARD_TOKEN"
                      className="h-4 w-4 accent-brand-anchor"
                    />
                    <span>{t("methods.CARD_TOKEN")}</span>
                  </label>
                </>
              )}
            </div>
          </section>
        </div>

        <aside className="space-y-4 rounded-md border border-border-hairline bg-surface-card p-5 lg:sticky lg:top-24 lg:col-span-5">
          <h2 className="font-display text-lg font-semibold text-ink-heading">
            {t("summaryTitle")}
          </h2>

          {cart && (
            <ul className="space-y-2 border-b border-border-hairline pb-3 text-xs">
              {cart.items.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-2"
                >
                  <span className="text-ink-body">
                    {item.title} ({item.size_code} × {item.qty})
                  </span>
                  <span className="price-tabular font-semibold text-ink-heading">
                    {formatMinorCurrency(
                      item.unit_selling_price_paise * item.qty,
                      "INR"
                    )}
                  </span>
                </li>
              ))}
            </ul>
          )}

          {gst && (
            <dl className="price-tabular space-y-2 text-xs">
              <div className="flex justify-between">
                <dt className="text-ink-muted">{t("mrpTotalLabel")}</dt>
                <dd>{formatMinorCurrency(gst.total_mrp_paise, "INR")}</dd>
              </div>
              <div className="flex justify-between text-semantic-success">
                <dt>{t("discountLabel")}</dt>
                <dd>-{formatMinorCurrency(gst.total_discount_paise, "INR")}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-ink-muted">{t("taxable5Label")}</dt>
                <dd>{formatMinorCurrency(gst.gst_5pct_taxable_paise, "INR")}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-ink-muted">{t("taxable18Label")}</dt>
                <dd>{formatMinorCurrency(gst.gst_18pct_taxable_paise, "INR")}</dd>
              </div>

              {gst.total_cgst_paise + gst.total_sgst_paise > 0 ? (
                <div
                  data-testid="checkout-cgst-sgst-row"
                  className="flex justify-between text-brand-teal-link"
                >
                  <dt>{t("cgstSgstLabel")}</dt>
                  <dd>
                    {formatMinorCurrency(gst.total_cgst_paise, "INR")} +{" "}
                    {formatMinorCurrency(gst.total_sgst_paise, "INR")}
                  </dd>
                </div>
              ) : (
                <div
                  data-testid="checkout-igst-row"
                  className="flex justify-between text-brand-teal-link"
                >
                  <dt>{t("igstLabel")}</dt>
                  <dd>{formatMinorCurrency(gst.total_igst_paise, "INR")}</dd>
                </div>
              )}

              <div className="flex justify-between">
                <dt className="text-ink-muted">{t("shippingLabel")}</dt>
                <dd>
                  {gst.shipping_fee_paise === 0
                    ? t("freeShipping")
                    : formatMinorCurrency(gst.shipping_fee_paise, "INR")}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-ink-muted">{t("platformFeeLabel")}</dt>
                <dd>{formatMinorCurrency(0, "INR")}</dd>
              </div>

              {gst.voucher_redeemed_paise > 0 && (
                <div className="flex justify-between text-semantic-success">
                  <dt>{t("voucherDeductedLabel")}</dt>
                  <dd>
                    -{formatMinorCurrency(gst.voucher_redeemed_paise, "INR")}
                  </dd>
                </div>
              )}

              {gst.store_credit_used_paise > 0 && (
                <div className="flex justify-between text-semantic-success">
                  <dt>{t("storeCreditDeductedLabel")}</dt>
                  <dd>
                    -{formatMinorCurrency(gst.store_credit_used_paise, "INR")}
                  </dd>
                </div>
              )}

              {!ddpPreview.isDomesticInr && (
                <div className="flex justify-between text-brand-teal-link">
                  <dt>
                    {t("ddpDutiesLabel", {
                      pct: ddpPreview.indicativeDutyPct,
                    })}
                  </dt>
                  <dd>
                    {formatMinorCurrency(
                      ddpPreview.ddpDutiesTaxesMinor,
                      currencyCode,
                      { showZeroDecimals: true }
                    )}
                  </dd>
                </div>
              )}

              <div className="flex justify-between border-t border-border-hairline pt-3 text-base font-bold text-ink-heading">
                <dt>{t("totalPayableLabel")}</dt>
                <dd data-testid="checkout-net-payable">
                  {formatMinorCurrency(
                    ddpPreview.grandTotalMinor,
                    currencyCode,
                    ddpPreview.isDomesticInr
                      ? undefined
                      : { showZeroDecimals: true }
                  )}
                </dd>
              </div>
            </dl>
          )}

          {checkoutError && (
            <p
              role="alert"
              className="rounded-sm bg-semantic-error-bg px-3 py-2 text-xs font-semibold text-semantic-error"
            >
              {checkoutError}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting || !session}
            data-testid="checkout-place-order-btn"
            className="min-h-12 w-full rounded-full bg-cta-primary px-6 py-3 text-sm font-semibold text-ink-inverse transition-colors hover:bg-cta-hover active:bg-cta-active disabled:opacity-50"
          >
            {paymentPref === "COD"
              ? "Review & Confirm COD Order →"
              : "Continue to Payment →"}
          </button>
        </aside>
      </div>
    </form>
  );
}
