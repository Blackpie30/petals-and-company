"use client";

import { useEffect, useState } from "react";
import type {
  CheckoutSessionDTO,
  CurrencyCode,
  PaymentPreference,
  SiteConfigDTO,
} from "@/contracts";
import { formatMinorCurrency } from "@/lib/currency";
import { buildUpiPayUri } from "@/lib/orders-utils";
import { CrispQrSvg } from "@/components/shared/CrispQrSvg";

export interface CheckoutPaymentConfirmPayload {
  payment_reference?: string;
  payment_verification_status: "NOT_REQUIRED" | "VERIFIED" | "PENDING_VERIFICATION";
  emi_tenure_months?: number;
}

interface CheckoutPaymentStepProps {
  paymentPref: PaymentPreference;
  currencyCode: CurrencyCode;
  session: CheckoutSessionDTO;
  siteConfig: SiteConfigDTO | null;
  grandTotalMinor: number;
  addressSummaryText: string;
  recipientName: string;
  phoneE164: string;
  upiApp: "GPAY" | "PHONEPE" | "PAYTM" | "BHIM";
  cardLast4: string;
  cardNetwork: "VISA" | "MASTERCARD" | "RUPAY";
  netbankingBank: string;
  submitting: boolean;
  errorMsg: string | null;
  onBack: () => void;
  onConfirm: (payload: CheckoutPaymentConfirmPayload) => void;
}

const EMI_TENURES = [3, 6, 9] as const;

export function CheckoutPaymentStep({
  paymentPref,
  currencyCode,
  session,
  siteConfig,
  grandTotalMinor,
  addressSummaryText,
  recipientName,
  phoneE164,
  upiApp,
  cardLast4,
  cardNetwork,
  netbankingBank,
  submitting,
  errorMsg,
  onBack,
  onConfirm,
}: CheckoutPaymentStepProps) {
  const [secondsLeft, setSecondsLeft] = useState(600);
  const [utrInput, setUtrInput] = useState("");
  const [cardOtp, setCardOtp] = useState("");
  const [emiTenure, setEmiTenure] = useState<(typeof EMI_TENURES)[number]>(3);
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const upiId = siteConfig?.upi_id?.trim() || "petalsandcompany@upi";
  const payeeName = siteConfig?.upi_payee_name?.trim() || "Petals & Company";
  const customQrUrl = siteConfig?.upi_qr_image_url || null;

  const isPartialCod = paymentPref === "PARTIAL_COD";
  const isUpiFlow =
    paymentPref === "UPI_INTENT" ||
    paymentPref === "RUPAY_CC_UPI" ||
    isPartialCod;
  const isCodFlow = paymentPref === "COD";

  const orderRef = `REF-${session.checkout_session_id.slice(0, 8).toUpperCase()}`;
  const upiAmountPaise = isPartialCod
    ? Math.max(25000, Math.min(session.prepaid_paid_minor || 30000, grandTotalMinor))
    : grandTotalMinor;
  const codBalancePaise = Math.max(0, grandTotalMinor - upiAmountPaise);
  const upiUri = buildUpiPayUri({
    upiId,
    payeeName,
    amountPaise: upiAmountPaise,
    note: orderRef,
  });

  useEffect(() => {
    if (!isUpiFlow) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isUpiFlow]);

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const secs = String(secondsLeft % 60).padStart(2, "0");

  async function handleCopyUpi() {
    try {
      await navigator.clipboard.writeText(upiId);
      setCopiedUpi(true);
      window.setTimeout(() => setCopiedUpi(false), 2000);
    } catch {
      setCopiedUpi(false);
    }
  }

  function handleFinalize() {
    setLocalError(null);
    if (isUpiFlow) {
      const cleanUtr = utrInput.trim();
      if (cleanUtr.length > 0 && !/^[A-Za-z0-9]{8,24}$/.test(cleanUtr)) {
        setLocalError("Enter a valid 12-digit UTR / transaction reference.");
        return;
      }
      if (cleanUtr.length < 10) {
        setLocalError(
          "Please enter your 12-digit UTR / UPI Transaction Reference before confirming."
        );
        return;
      }
      onConfirm({
        payment_reference: cleanUtr.toUpperCase(),
        payment_verification_status: "PENDING_VERIFICATION",
      });
      return;
    }

    if (paymentPref === "CARD_TOKEN") {
      if (!/^\d{6}$/.test(cardOtp.trim())) {
        setLocalError("Enter the 6-digit verification OTP (mock demo: 123456).");
        return;
      }
      onConfirm({
        payment_reference: `CARD-${cardNetwork}-${cardLast4}-${Date.now().toString().slice(-6)}`,
        payment_verification_status: "VERIFIED",
      });
      return;
    }

    if (paymentPref === "NETBANKING") {
      onConfirm({
        payment_reference: `NB-${netbankingBank}-${Date.now().toString().slice(-8)}`,
        payment_verification_status: "VERIFIED",
      });
      return;
    }

    if (paymentPref === "NO_COST_EMI") {
      onConfirm({
        payment_reference: `EMI-${emiTenure}M-${Date.now().toString().slice(-8)}`,
        payment_verification_status: "VERIFIED",
        emi_tenure_months: emiTenure,
      });
      return;
    }

    if (isCodFlow) {
      onConfirm({
        payment_reference: `COD-${orderRef}`,
        payment_verification_status: "NOT_REQUIRED",
      });
      return;
    }

    onConfirm({
      payment_reference: `APAY-${Date.now().toString().slice(-8)}`,
      payment_verification_status: "VERIFIED",
    });
  }

  return (
    <div
      data-testid="checkout-payment-step"
      className="mx-auto max-w-2xl space-y-6 rounded-2xl border border-border-hairline bg-surface-elevated p-6 shadow-card-hover sm:p-8"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-hairline pb-4">
        <div>
          <p className="text-xs font-semibold tracking-widest uppercase text-brand-teal-link">
            Step 2 of 2 • Complete Payment
          </p>
          <h2 className="mt-1 font-display text-2xl font-semibold text-ink-heading">
            {isPartialCod
              ? "Pay Partial COD Deposit via UPI"
              : isUpiFlow
                ? "Scan Company UPI QR to Pay"
                : paymentPref === "CARD_TOKEN"
                  ? "Confirm Tokenised Card Payment"
                  : paymentPref === "NETBANKING"
                    ? `Authorize via ${netbankingBank} Netbanking`
                    : paymentPref === "NO_COST_EMI"
                      ? "Confirm No-Cost EMI Plan"
                      : isCodFlow
                        ? "Confirm Cash on Delivery Order"
                        : "Confirm International Payment"}
          </h2>
        </div>

        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-11 items-center rounded-full border border-border-hairline px-4 text-xs font-semibold text-ink-heading hover:bg-surface-card"
        >
          ← Change Method
        </button>
      </div>

      {/* Reference & Amount Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-hairline bg-surface-card px-4 py-3 text-sm">
        <div>
          <p className="text-xs text-ink-muted">Order Reference</p>
          <p className="price-tabular font-semibold text-ink-heading">
            {orderRef}
          </p>
        </div>
        <div className="text-right">
          <p className="text-xs text-ink-muted">
            {isPartialCod ? "Upfront Deposit Due Now" : "Payable Amount"}
          </p>
          <p
            data-testid="payment-step-amount"
            className="price-tabular text-xl font-bold text-brand-anchor"
          >
            {formatMinorCurrency(
              isPartialCod ? upiAmountPaise : grandTotalMinor,
              currencyCode
            )}
          </p>
        </div>
      </div>

      {/* UPI / RuPay CC on UPI / Partial COD QR Block */}
      {isUpiFlow && (
        <div className="space-y-5">
          {isPartialCod && (
            <div className="grid gap-3 rounded-xl border border-semantic-warning-border bg-semantic-warning-bg/60 p-4 text-xs sm:grid-cols-2">
              <div>
                <p className="text-semantic-warning-ink">Pay Now via UPI</p>
                <p className="price-tabular mt-0.5 text-base font-bold text-ink-heading">
                  {formatMinorCurrency(upiAmountPaise, "INR")}
                </p>
              </div>
              <div>
                <p className="text-semantic-warning-ink">Balance on Delivery</p>
                <p className="price-tabular mt-0.5 text-base font-bold text-ink-heading">
                  {formatMinorCurrency(codBalancePaise, "INR")}
                </p>
              </div>
            </div>
          )}

          <div className="flex flex-col items-center gap-4 rounded-2xl border border-border-hairline bg-canvas p-5 text-center sm:flex-row sm:items-start sm:text-left">
            <div className="shrink-0">
              {customQrUrl ? (
                <div className="inline-flex h-44 w-44 items-center justify-center overflow-hidden rounded-xl border border-border-hairline bg-surface-elevated p-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={customQrUrl}
                    alt={`${payeeName} UPI Payment QR Code`}
                    data-testid="company-upi-qr-img"
                    className="h-full w-full object-contain"
                  />
                </div>
              ) : (
                <div data-testid="company-upi-qr-svg">
                  <CrispQrSvg
                    value={upiUri}
                    sizeClass="h-44 w-44"
                    label={`${payeeName} UPI Payment QR Code`}
                  />
                </div>
              )}
            </div>

            <div className="min-w-0 flex-1 space-y-3">
              <div>
                <p className="text-xs font-semibold tracking-wider uppercase text-ink-muted">
                  Payee Name
                </p>
                <p className="font-display text-lg font-semibold text-ink-heading">
                  {payeeName}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                <span
                  data-testid="company-upi-id"
                  className="price-tabular rounded-full border border-border-input bg-surface-elevated px-3.5 py-1.5 text-xs font-semibold text-ink-heading"
                >
                  {upiId}
                </span>
                <button
                  type="button"
                  onClick={() => void handleCopyUpi()}
                  data-testid="copy-upi-id-btn"
                  className="inline-flex min-h-9 items-center rounded-full border border-brand-anchor px-3.5 text-xs font-semibold text-brand-anchor hover:bg-surface-card"
                >
                  {copiedUpi ? "Copied ✓" : "Copy UPI ID"}
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                {(["GPAY", "PHONEPE", "PAYTM"] as const).map((app) => (
                  <a
                    key={app}
                    href={upiUri}
                    className={`inline-flex min-h-9 items-center rounded-full border px-3 text-xs font-semibold ${
                      upiApp === app
                        ? "border-brand-anchor bg-brand-anchor text-ink-inverse"
                        : "border-border-hairline bg-surface-elevated text-ink-heading hover:border-brand-mauve"
                    }`}
                  >
                    Open {app}
                  </a>
                ))}
              </div>

              <p className="price-tabular text-xs font-medium text-ink-muted">
                Session timer: {mins}:{secs}
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <label
              htmlFor="checkout-utr-input"
              className="block text-xs font-semibold text-ink-heading"
            >
              12-Digit UTR / UPI Transaction Reference *
            </label>
            <input
              id="checkout-utr-input"
              type="text"
              value={utrInput}
              onChange={(e) => setUtrInput(e.target.value)}
              placeholder="e.g. 435612987654"
              data-testid="checkout-utr-input"
              className="price-tabular min-h-11 w-full rounded-xl border border-border-input bg-surface-elevated px-4 text-sm text-ink-heading placeholder:text-ink-placeholder"
            />
            <p className="text-xs text-ink-muted">
              Mock Mode Note: Your order is saved as{" "}
              <strong>PAYMENT_PENDING_VERIFICATION</strong> until staff verify
              the UTR in Orders &amp; Slips. Live automatic verification arrives
              with payment gateway webhooks in Stage B.
            </p>
          </div>
        </div>
      )}

      {/* Tokenised Card OTP Confirmation */}
      {paymentPref === "CARD_TOKEN" && (
        <div className="space-y-4 rounded-2xl border border-border-hairline bg-canvas p-5">
          <p className="text-sm font-semibold text-ink-heading">
            {cardNetwork} •••• {cardLast4} (Tokenised — no raw PAN/CVV stored)
          </p>
          <label className="block space-y-1.5 text-xs font-semibold text-ink-heading">
            Bank 6-Digit 3DS Verification OTP (Mock demo: 123456)
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={cardOtp}
              onChange={(e) => setCardOtp(e.target.value.replace(/\D/g, ""))}
              placeholder="123456"
              data-testid="checkout-card-otp-input"
              className="price-tabular min-h-11 w-full rounded-xl border border-border-input bg-surface-elevated px-4 text-sm"
            />
          </label>
        </div>
      )}

      {/* Netbanking Simulated Authorization */}
      {paymentPref === "NETBANKING" && (
        <div className="space-y-2 rounded-2xl border border-border-hairline bg-canvas p-5 text-sm text-ink-body">
          <p className="font-semibold text-ink-heading">
            Simulated {netbankingBank} Bank Authorization
          </p>
          <p className="text-xs leading-relaxed text-ink-muted">
            Click below to confirm authorization of{" "}
            <strong className="price-tabular text-ink-heading">
              {formatMinorCurrency(grandTotalMinor, currencyCode)}
            </strong>{" "}
            from your selected Netbanking account.
          </p>
        </div>
      )}

      {/* No-Cost EMI Tenure Summary */}
      {paymentPref === "NO_COST_EMI" && (
        <div className="space-y-3 rounded-2xl border border-border-hairline bg-canvas p-5">
          <p className="text-xs font-semibold text-ink-heading">
            Select No-Cost EMI Tenure
          </p>
          <div className="grid gap-2 sm:grid-cols-3">
            {EMI_TENURES.map((months) => {
              const monthlyPaise = Math.round(grandTotalMinor / months);
              const active = emiTenure === months;
              return (
                <button
                  key={months}
                  type="button"
                  onClick={() => setEmiTenure(months)}
                  className={`min-h-11 rounded-xl border p-3 text-left text-xs transition-colors ${
                    active
                      ? "border-brand-anchor bg-brand-anchor text-ink-inverse"
                      : "border-border-hairline bg-surface-elevated text-ink-heading"
                  }`}
                >
                  <p className="font-semibold">{months} Months</p>
                  <p className="price-tabular mt-0.5 font-bold">
                    {formatMinorCurrency(monthlyPaise, "INR")} / mo
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Standard COD Final Review */}
      {isCodFlow && (
        <div
          data-testid="cod-final-review"
          className="space-y-3 rounded-2xl border border-border-hairline bg-canvas p-5 text-sm"
        >
          <div className="flex items-center justify-between gap-3">
            <span className="font-semibold text-ink-heading">
              Cash Payable at Delivery
            </span>
            <span className="price-tabular text-lg font-bold text-semantic-warning-ink">
              {formatMinorCurrency(grandTotalMinor, "INR")}
            </span>
          </div>
          <div className="border-t border-border-hairline pt-3 text-xs leading-relaxed text-ink-body">
            <p className="font-semibold text-ink-heading">{recipientName}</p>
            <p className="price-tabular text-ink-muted">{phoneE164}</p>
            <p className="mt-1">{addressSummaryText}</p>
          </div>
        </div>
      )}

      {(localError || errorMsg) && (
        <p
          role="alert"
          className="rounded-xl bg-semantic-error-bg px-4 py-2.5 text-xs font-semibold text-semantic-error"
        >
          {localError ?? errorMsg}
        </p>
      )}

      <button
        type="button"
        disabled={submitting}
        data-testid="payment-step-confirm-btn"
        onClick={handleFinalize}
        className="inline-flex min-h-12 w-full items-center justify-center rounded-full bg-cta-primary px-6 text-sm font-semibold text-ink-inverse transition-all duration-150 hover:bg-cta-hover active:scale-95 disabled:opacity-50"
      >
        {submitting
          ? "Confirming Order…"
          : isPartialCod
            ? "I Have Paid Deposit — Confirm Partial COD Order"
            : isUpiFlow
              ? "I Have Completed Payment — Confirm Order"
              : isCodFlow
                ? "Confirm Cash on Delivery Order"
                : "Authorize & Confirm Order"}
      </button>
    </div>
  );
}
