"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import type {
  Locale,
  OrderDTO,
  OrderItemDTO,
  ProductVariantDTO,
  ReturnEligibilityResponseDTO,
  ReturnRequestDTO,
  ReturnRequestType,
} from "@/contracts";
import { Link } from "@/i18n/navigation";
import { formatMinorCurrency } from "@/lib/currency";
import { getApiClient } from "@/services/api";
import { isMockMode } from "@/services/config";
import { useStorefrontChrome } from "@/components/chrome/StorefrontProvider";

type PortalScreen = "A" | "B" | "C";
type PortalReasonCode =
  | "SIZE_ISSUE"
  | "DEFECTIVE"
  | "WRONG_PRODUCT"
  | "FABRIC_COLOR_MISMATCH";

const ALLOWED_IMAGE_MIME = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_PROOF_FILE_BYTES = 5 * 1024 * 1024;

interface ProofSlotState {
  key: string;
  previewUrl: string;
  label: string;
}

interface OrderItemEntry {
  order: OrderDTO;
  item: OrderItemDTO;
}

export function ReturnPortalClient({
  initialOrderId,
  initialItemId,
}: {
  initialOrderId?: string;
  initialItemId?: string;
}) {
  const t = useTranslations("returnsPortal");
  const locale = (useLocale() === "hi" ? "hi" : "en") as Locale;
  const { customer, openAuthModal } = useStorefrontChrome();

  const [orders, setOrders] = useState<OrderDTO[]>([]);
  const [returnsList, setReturnsList] = useState<ReturnRequestDTO[]>([]);
  const [selectedPair, setSelectedPair] = useState<{
    orderId: string;
    itemId: string;
  } | null>(
    initialOrderId && initialItemId
      ? { orderId: initialOrderId, itemId: initialItemId }
      : null
  );

  const [screen, setScreen] = useState<PortalScreen>("A");
  const [eligibility, setEligibility] =
    useState<ReturnEligibilityResponseDTO | null>(null);
  const [checkingEligibility, setCheckingEligibility] = useState(false);

  const [tcAccepted, setTcAccepted] = useState(false);
  const [screenBError, setScreenBError] = useState<string | null>(null);

  const [reasonCode, setReasonCode] = useState<PortalReasonCode>("SIZE_ISSUE");
  const [customerNote, setCustomerNote] = useState("");
  const [slot1, setSlot1] = useState<ProofSlotState | null>(null);
  const [slot2, setSlot2] = useState<ProofSlotState | null>(null);
  const [slot3, setSlot3] = useState<ProofSlotState | null>(null);
  const [proofError, setProofError] = useState<string | null>(null);

  const [requestType, setRequestType] =
    useState<ReturnRequestType>("SIZE_EXCHANGE");
  const [exchangeVariants, setExchangeVariants] = useState<
    ProductVariantDTO[]
  >([]);
  const [selectedExchangeVariantId, setSelectedExchangeVariantId] =
    useState<string>("");
  const [handInHandSupported, setHandInHandSupported] = useState(false);
  const [screenCError, setScreenCError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submittedConfirmation, setSubmittedConfirmation] =
    useState<ReturnRequestDTO | null>(null);

  const objectUrlsRef = useRef<string[]>([]);

  useEffect(() => {
    const urls = objectUrlsRef.current;
    return () => {
      for (const url of urls) {
        URL.revokeObjectURL(url);
      }
    };
  }, []);

  const loadPortalData = useCallback(async () => {
    const api = getApiClient();
    const [orderRows, rmaRows, addrRows] = await Promise.all([
      api.ordersReturns.listOrders(),
      api.ordersReturns.listCustomerReturns(),
      api.identity.listAddresses(),
    ]);
    setOrders(orderRows);
    setReturnsList(rmaRows);

    const defAddr =
      addrRows.find((a) => a.is_default_shipping) ?? addrRows[0];
    if (defAddr) {
      const svc = await api.serviceability.checkPincode(defAddr.postal_code);
      setHandInHandSupported(svc.hand_in_hand_exchange);
    }

    if (!selectedPair && orderRows[0]?.items[0]) {
      setSelectedPair({
        orderId: orderRows[0].id,
        itemId: orderRows[0].items[0].id,
      });
    }
  }, [selectedPair]);

  useEffect(() => {
    if (!customer) return;
    let active = true;
    Promise.resolve()
      .then(() => (active ? loadPortalData() : undefined))
      .catch(() => {
        // Ignore transient offline errors
      });
    return () => {
      active = false;
    };
  }, [customer, loadPortalData]);

  const itemEntries = useMemo<OrderItemEntry[]>(() => {
    const list: OrderItemEntry[] = [];
    for (const order of orders) {
      for (const item of order.items) {
        list.push({ order, item });
      }
    }
    return list;
  }, [orders]);

  const activeEntry = useMemo(
    () =>
      itemEntries.find(
        (e) =>
          e.order.id === selectedPair?.orderId &&
          e.item.id === selectedPair?.itemId
      ) ?? null,
    [itemEntries, selectedPair]
  );

  const handleCheckEligibility = async (
    orderIdOverride?: string,
    itemIdOverride?: string
  ) => {
    const orderId = orderIdOverride ?? selectedPair?.orderId;
    const itemId = itemIdOverride ?? selectedPair?.itemId;
    if (!orderId || !itemId) return;

    setCheckingEligibility(true);
    setSubmittedConfirmation(null);
    setTcAccepted(false);
    setScreenBError(null);
    setScreen("A");

    try {
      const res = await getApiClient().ordersReturns.validateReturnEligibility({
        order_id: orderId,
        order_item_id: itemId,
      });
      setEligibility(res);
      if (res.allowed_request_types.length > 0) {
        setRequestType(res.allowed_request_types[0]!);
      }
    } finally {
      setCheckingEligibility(false);
    }
  };

  useEffect(() => {
    if (!customer || !initialOrderId || !initialItemId) return;
    let active = true;
    Promise.resolve()
      .then(() =>
        getApiClient().ordersReturns.validateReturnEligibility({
          order_id: initialOrderId,
          order_item_id: initialItemId,
        })
      )
      .then((res) => {
        if (!active) return;
        setEligibility(res);
        if (res.allowed_request_types.length > 0) {
          setRequestType(res.allowed_request_types[0]!);
        }
      })
      .catch(() => {
        // Ignore error on initial pre-check
      });
    return () => {
      active = false;
    };
  }, [customer, initialItemId, initialOrderId]);

  useEffect(() => {
    if (screen !== "C" || !activeEntry) return;
    let active = true;
    const skuPrefix = activeEntry.item.sku_snapshot.split("-")[0] ?? "";
    getApiClient()
      .catalog.searchCatalog({ locale, q: skuPrefix, per_page: 4 })
      .then((res) => {
        const card = res.items[0];
        if (!card) return null;
        return getApiClient().catalog.getProductBySlug(card.slug, locale);
      })
      .then((detail) => {
        if (!active || !detail) return;
        setExchangeVariants(detail.variants);
        const firstAlternative = detail.variants.find(
          (v) =>
            v.available_qty > 0 &&
            v.size_code !== activeEntry.item.size_snapshot &&
            v.id !== activeEntry.item.variant_id
        );
        setSelectedExchangeVariantId(firstAlternative?.id ?? "");
      })
      .catch(() => {
        // Ignore lookup error
      });
    return () => {
      active = false;
    };
  }, [activeEntry, locale, screen]);

  const handleAcceptTermsAndContinue = async () => {
    setScreenBError(null);
    if (!tcAccepted) {
      setScreenBError(t("screenB.consentRequiredError"));
      return;
    }

    await getApiClient().identity.updateConsents({
      locale,
      consents: [{ purpose_code: "RETURN_TC_ACCEPTANCE", consent_given: true }],
    });
    setScreen("C");
  };

  const handleFileSelect = (
    slotNumber: 1 | 2 | 3,
    file: File | undefined
  ) => {
    setProofError(null);
    if (!file) return;
    if (
      !ALLOWED_IMAGE_MIME.has(file.type) ||
      file.size > MAX_PROOF_FILE_BYTES
    ) {
      setProofError(t("screenC.invalidFileError"));
      return;
    }

    const cleanName = file.name.replace(/[^A-Za-z0-9._-]/g, "_").slice(0, 48);
    const orderNum = activeEntry?.order.order_number ?? "ORD";
    const s3Key = `returns/${orderNum}/slot-${slotNumber}-${cleanName}`;
    const previewUrl = URL.createObjectURL(file);
    objectUrlsRef.current.push(previewUrl);

    const payload: ProofSlotState = {
      key: s3Key,
      previewUrl,
      label: file.name,
    };
    if (slotNumber === 1) setSlot1(payload);
    if (slotNumber === 2) setSlot2(payload);
    if (slotNumber === 3) setSlot3(payload);
  };

  const handleAttachMockSamples = () => {
    if (!isMockMode() || !activeEntry) return;
    setProofError(null);
    const imgUrl = activeEntry.item.image_url;
    const orderNum = activeEntry.order.order_number;
    setSlot1({
      key: `returns/${orderNum}/slot-1-front-garment.jpg`,
      previewUrl: imgUrl,
      label: "front-garment.jpg",
    });
    setSlot2({
      key: `returns/${orderNum}/slot-2-intact-tag.jpg`,
      previewUrl: "/images/catalog/SKD26AW0142-macro.svg",
      label: "intact-hangtag.jpg",
    });
    if (reasonCode === "DEFECTIVE" || reasonCode === "WRONG_PRODUCT") {
      setSlot3({
        key: `returns/${orderNum}/slot-3-closeup-defect.jpg`,
        previewUrl: "/images/catalog/SKD26AW0142-macro.svg",
        label: "closeup-defect.jpg",
      });
    }
  };

  const slot3Required =
    reasonCode === "DEFECTIVE" || reasonCode === "WRONG_PRODUCT";

  const handleSubmitReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    setScreenCError(null);
    if (!activeEntry || !eligibility?.tc_document) return;

    if (!slot1 || !slot2 || (slot3Required && !slot3)) {
      setScreenCError(t("screenC.proofMissingError"));
      return;
    }

    if (requestType === "SIZE_EXCHANGE" && !selectedExchangeVariantId) {
      setScreenCError(t("screenC.exchangeRequiredError"));
      return;
    }

    const photoKeys = [slot1.key, slot2.key];
    if (slot3) photoKeys.push(slot3.key);

    setSubmitting(true);
    try {
      const created = await getApiClient().ordersReturns.createReturnRequest({
        order_id: activeEntry.order.id,
        order_item_id: activeEntry.item.id,
        request_type: requestType,
        reason_code: reasonCode,
        customer_note: customerNote.trim() || undefined,
        exchange_variant_id:
          requestType === "SIZE_EXCHANGE"
            ? selectedExchangeVariantId
            : undefined,
        tc_document_id: eligibility.tc_document.id,
        tc_accepted: true,
        proof_photo_keys: photoKeys,
      });
      setSubmittedConfirmation(created);
      setEligibility(null);
      setScreen("A");
      setSlot1(null);
      setSlot2(null);
      setSlot3(null);
      setCustomerNote("");
      await loadPortalData();
    } finally {
      setSubmitting(false);
    }
  };

  if (!customer) {
    return (
      <div
        data-testid="returns-guest-gate"
        className="mx-auto my-8 max-w-xl rounded-md border border-border-hairline bg-surface-elevated p-8 text-center shadow-card-hover"
      >
        <h1 className="font-display text-2xl font-semibold text-ink-heading">
          {t("signInRequiredTitle")}
        </h1>
        <p className="mt-2 text-sm text-ink-muted">{t("signInRequiredBody")}</p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={openAuthModal}
            className="min-h-11 rounded-sm bg-cta-primary px-5 text-xs font-semibold text-ink-inverse hover:bg-cta-hover"
          >
            {t("signInCta")}
          </button>
          <Link
            href="/login?next=/account/returns"
            className="inline-flex min-h-11 items-center rounded-sm border border-border-hairline px-5 text-xs font-semibold text-brand-anchor"
          >
            /login
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8" data-testid="returns-portal">
      <header className="space-y-2 border-b border-border-hairline pb-4">
        <h1 className="font-display text-2xl font-semibold text-ink-heading sm:text-3xl">
          {t("pageTitle")}
        </h1>
        <p className="text-sm text-ink-muted">{t("pageSubtitle")}</p>
      </header>

      <ol
        aria-label={t("pageTitle")}
        className="grid grid-cols-3 gap-2 text-xs font-semibold"
      >
        {(
          [
            ["A", t("steps.screenA")],
            ["B", t("steps.screenB")],
            ["C", t("steps.screenC")],
          ] as const
        ).map(([code, label]) => {
          const isCurrent = screen === code;
          return (
            <li
              key={code}
              aria-current={isCurrent ? "step" : undefined}
              className={`rounded-sm border px-3 py-2.5 text-center ${
                isCurrent
                  ? "border-2 border-brand-teal bg-brand-teal-tint text-ink-heading"
                  : "border-border-hairline bg-surface-card text-ink-muted"
              }`}
            >
              {label}
            </li>
          );
        })}
      </ol>

      {submittedConfirmation && (
        <div
          role="status"
          data-testid="return-submitted-banner"
          className="rounded-md border border-semantic-success/30 bg-semantic-success-bg p-4 text-sm font-medium text-semantic-success"
        >
          {t("submittedBanner", { status: submittedConfirmation.rma_status })} (
          <span className="price-tabular font-bold">
            {submittedConfirmation.order_number}
          </span>
          )
        </div>
      )}

      {screen === "A" && (
        <section
          data-testid="return-screen-a"
          className="space-y-5 rounded-md border border-border-hairline bg-surface-elevated p-5 sm:p-6"
        >
          <h2 className="font-display text-xl font-semibold text-ink-heading">
            {t("screenA.heading")}
          </h2>

          {itemEntries.length === 0 ? (
            <p className="text-sm text-ink-muted">{t("screenA.noOrders")}</p>
          ) : (
            <div className="space-y-3">
              {itemEntries.map(({ order, item }) => {
                const isSelected =
                  selectedPair?.orderId === order.id &&
                  selectedPair?.itemId === item.id;
                return (
                  <label
                    key={`${order.id}-${item.id}`}
                    data-testid={`return-item-option-${order.order_number}`}
                    className={`flex min-h-11 cursor-pointer flex-wrap items-center justify-between gap-3 rounded-md p-3.5 transition-colors ${
                      isSelected
                        ? "border-2 border-brand-teal bg-brand-teal-tint/40"
                        : "border border-border-hairline bg-surface-card hover:border-brand-anchor"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <input
                        type="radio"
                        name="return_item_select"
                        checked={isSelected}
                        onChange={() => {
                          setSelectedPair({ orderId: order.id, itemId: item.id });
                          setEligibility(null);
                        }}
                        className="h-4 w-4 accent-brand-anchor"
                      />
                      <div>
                        <p className="text-sm font-semibold text-ink-heading">
                          {item.title_snapshot}
                        </p>
                        <p className="price-tabular text-xs text-ink-muted">
                          {order.order_number} • {item.size_snapshot} •{" "}
                          {order.payment_mode} • {item.item_status}
                          {order.return_waived_by_promo ? " • NORETURN5" : ""}
                        </p>
                      </div>
                    </div>
                    <span className="price-tabular text-sm font-semibold text-ink-heading">
                      {formatMinorCurrency(
                        item.unit_sale_incl_paise * item.qty,
                        "INR"
                      )}
                    </span>
                  </label>
                );
              })}
            </div>
          )}

          <button
            type="button"
            disabled={checkingEligibility || !selectedPair}
            onClick={() => void handleCheckEligibility()}
            data-testid="verify-return-eligibility-btn"
            className="min-h-11 rounded-sm bg-brand-anchor px-5 text-xs font-semibold text-ink-inverse hover:bg-brand-anchor-hover disabled:opacity-50"
          >
            {t("screenA.checkEligibilityBtn")}
          </button>

          {eligibility && !eligibility.eligible && (
            <div
              role="alert"
              data-testid="return-ineligible-alert"
              data-block-reason={eligibility.block_reason_code}
              className="space-y-1 rounded-md border border-semantic-error/30 bg-semantic-error-bg p-4 text-xs text-semantic-error"
            >
              <p className="text-sm font-bold">
                {t("screenA.blockedTitle")} ({eligibility.block_reason_code})
              </p>
              <p>{eligibility.ineligibility_message}</p>
            </div>
          )}

          {eligibility && eligibility.eligible && eligibility.tc_document && (
            <div
              data-testid="return-eligible-pass"
              className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-semantic-success/30 bg-semantic-success-bg p-4 text-xs"
            >
              <div className="space-y-0.5 text-semantic-success">
                <p className="text-sm font-bold">
                  {eligibility.tc_document.title}
                </p>
                {eligibility.return_window_ends_at && (
                  <p className="price-tabular">
                    {t("screenA.windowEndsLabel")}:{" "}
                    {eligibility.return_window_ends_at.slice(0, 10)}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => setScreen("B")}
                data-testid="return-proceed-screen-b-btn"
                className="min-h-11 rounded-sm bg-cta-primary px-5 font-semibold text-ink-inverse hover:bg-cta-hover"
              >
                {t("screenA.eligibleContinueBtn")}
              </button>
            </div>
          )}
        </section>
      )}

      {screen === "B" && eligibility?.eligible && eligibility.tc_document && (
        <section
          data-testid="return-screen-b"
          className="space-y-5 rounded-md border border-border-hairline bg-surface-elevated p-5 sm:p-6"
        >
          <div>
            <p className="price-tabular text-xs font-semibold text-brand-teal-link">
              {t("screenB.versionLabel")}: {eligibility.tc_document.version}
            </p>
            <h2 className="mt-1 font-display text-xl font-semibold text-ink-heading">
              {t("screenB.heading")}
            </h2>
          </div>

          <div className="rounded-sm border border-border-hairline bg-surface-card p-4 text-sm leading-relaxed text-ink-body">
            <p className="font-semibold text-ink-heading">
              {eligibility.tc_document.title}
            </p>
            <p className="mt-2">{eligibility.tc_document.content_md}</p>
          </div>

          <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-sm border border-border-input bg-canvas p-3.5 text-xs font-medium text-ink-heading">
            <input
              type="checkbox"
              checked={tcAccepted}
              onChange={(e) => setTcAccepted(e.target.checked)}
              aria-required="true"
              data-testid="return-tc-checkbox"
              className="mt-0.5 h-5 w-5 shrink-0 accent-brand-anchor"
            />
            <span>{t("screenB.consentLabel")}</span>
          </label>

          {screenBError && (
            <p
              role="alert"
              data-testid="return-screen-b-error"
              className="text-xs font-semibold text-semantic-error"
            >
              {screenBError}
            </p>
          )}

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => setScreen("A")}
              className="min-h-11 rounded-sm border border-border-hairline px-4 text-xs font-semibold text-ink-body"
            >
              {t("screenB.backBtn")}
            </button>
            <button
              type="button"
              onClick={() => void handleAcceptTermsAndContinue()}
              data-testid="return-accept-tc-btn"
              className="min-h-11 rounded-sm bg-cta-primary px-5 text-xs font-semibold text-ink-inverse hover:bg-cta-hover"
            >
              {t("screenB.proceedBtn")}
            </button>
          </div>
        </section>
      )}

      {screen === "C" &&
        eligibility?.eligible &&
        eligibility.tc_document &&
        activeEntry && (
          <form
            onSubmit={handleSubmitReturn}
            data-testid="return-screen-c"
            className="space-y-6 rounded-md border border-border-hairline bg-surface-elevated p-5 sm:p-6"
          >
            <h2 className="font-display text-xl font-semibold text-ink-heading">
              {t("screenC.heading")}
            </h2>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-ink-heading">
                  {t("screenC.reasonLabel")}
                </span>
                <select
                  value={reasonCode}
                  onChange={(e) =>
                    setReasonCode(e.target.value as PortalReasonCode)
                  }
                  data-testid="return-reason-select"
                  className="min-h-11 w-full rounded-sm border border-border-input bg-surface-elevated px-3 text-sm"
                >
                  {(
                    [
                      "SIZE_ISSUE",
                      "DEFECTIVE",
                      "WRONG_PRODUCT",
                      "FABRIC_COLOR_MISMATCH",
                    ] as const
                  ).map((code) => (
                    <option key={code} value={code}>
                      {t(`screenC.reasons.${code}`)}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-ink-heading">
                  {t("screenC.noteLabel")}
                </span>
                <input
                  type="text"
                  maxLength={600}
                  value={customerNote}
                  onChange={(e) => setCustomerNote(e.target.value)}
                  placeholder={t("screenC.notePlaceholder")}
                  className="min-h-11 w-full rounded-sm border border-border-input bg-surface-elevated px-3 text-sm"
                />
              </label>
            </div>

            <div className="space-y-3 rounded-md border border-border-hairline bg-surface-card p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-ink-heading">
                  {t("screenC.proofHeading")}
                </p>
                {isMockMode() && (
                  <button
                    type="button"
                    onClick={handleAttachMockSamples}
                    data-testid="return-qa-attach-samples"
                    className="min-h-11 rounded-sm border border-brand-teal bg-brand-teal-tint px-3 text-xs font-semibold text-brand-teal-link hover:border-brand-anchor"
                  >
                    {t("screenC.qaAttachSamplesBtn")}
                  </button>
                )}
              </div>

              {proofError && (
                <p
                  role="alert"
                  className="text-xs font-semibold text-semantic-error"
                >
                  {proofError}
                </p>
              )}

              <div className="grid gap-3 md:grid-cols-3">
                {(
                  [
                    {
                      num: 1 as const,
                      label: t("screenC.slot1Label"),
                      state: slot1,
                    },
                    {
                      num: 2 as const,
                      label: t("screenC.slot2Label"),
                      state: slot2,
                    },
                    {
                      num: 3 as const,
                      label: slot3Required
                        ? t("screenC.slot3RequiredLabel")
                        : t("screenC.slot3OptionalLabel"),
                      state: slot3,
                    },
                  ] as const
                ).map((slot) => (
                  <div
                    key={slot.num}
                    className="space-y-2 rounded-sm border border-border-hairline bg-surface-elevated p-3 text-xs"
                  >
                    <label
                      htmlFor={`proof-slot-${slot.num}`}
                      className="block font-semibold text-ink-heading"
                    >
                      {slot.label}
                    </label>
                    <input
                      id={`proof-slot-${slot.num}`}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) =>
                        handleFileSelect(slot.num, e.target.files?.[0])
                      }
                      className="block w-full text-xs text-ink-muted"
                    />
                    {slot.state && (
                      <div className="space-y-1 pt-1">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={slot.state.previewUrl}
                          alt={slot.state.label}
                          className="aspect-4/5 w-20 rounded-sm border border-border-hairline object-cover"
                        />
                        <p className="truncate text-semantic-success">
                          {slot.state.label}
                        </p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-ink-heading">
                  {t("screenC.resolutionHeading")}
                </p>
                {handInHandSupported && (
                  <span className="rounded-pill bg-brand-teal-tint px-3 py-1 text-xs font-semibold text-brand-teal-link">
                    {t("screenC.handInHandBadge")}
                  </span>
                )}
              </div>

              <div className="space-y-2">
                {eligibility.allowed_request_types.map((typeOption) => (
                  <label
                    key={typeOption}
                    data-testid={`resolution-option-${typeOption}`}
                    className="flex min-h-11 cursor-pointer items-center gap-3 rounded-sm border border-border-hairline bg-surface-card px-3.5 py-2 text-xs font-semibold text-ink-heading"
                  >
                    <input
                      type="radio"
                      name="return_resolution_type"
                      checked={requestType === typeOption}
                      onChange={() => setRequestType(typeOption)}
                      className="h-4 w-4 accent-brand-anchor"
                    />
                    <span>{t(`screenC.resolutions.${typeOption}`)}</span>
                  </label>
                ))}
              </div>

              {requestType === "SIZE_EXCHANGE" && exchangeVariants.length > 0 && (
                <div className="space-y-2 rounded-sm border border-border-hairline bg-surface-card p-3.5">
                  <p className="text-xs font-semibold text-ink-heading">
                    {t("screenC.exchangeSizeLabel")}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {exchangeVariants.map((variant) => {
                      const isCurrent =
                        variant.id === activeEntry.item.variant_id ||
                        variant.size_code === activeEntry.item.size_snapshot;
                      const isOos = variant.available_qty <= 0;
                      const disabled = isCurrent || isOos;
                      const selected =
                        selectedExchangeVariantId === variant.id;

                      return (
                        <button
                          key={variant.id}
                          type="button"
                          disabled={disabled}
                          onClick={() =>
                            setSelectedExchangeVariantId(variant.id)
                          }
                          data-testid={`exchange-size-${variant.size_code}`}
                          className={`min-h-11 min-w-11 rounded-full border px-3 text-xs font-semibold ${
                            disabled
                              ? "border-border-hairline bg-disabled-bg text-disabled-ink line-through"
                              : selected
                                ? "border-brand-anchor bg-brand-anchor text-ink-inverse"
                                : "border-border-input bg-surface-elevated text-ink-heading hover:border-brand-teal"
                          }`}
                        >
                          {variant.size_code}
                          {isCurrent
                            ? ` (${t("screenC.exchangeDisabledCurrent")})`
                            : isOos
                              ? ` (${t("screenC.exchangeDisabledOos")})`
                              : ""}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {screenCError && (
              <p
                role="alert"
                data-testid="return-screen-c-error"
                className="rounded-sm bg-semantic-error-bg px-3 py-2 text-xs font-semibold text-semantic-error"
              >
                {screenCError}
              </p>
            )}

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => setScreen("B")}
                className="min-h-11 rounded-sm border border-border-hairline px-4 text-xs font-semibold text-ink-body"
              >
                {t("screenC.backBtn")}
              </button>
              <button
                type="submit"
                disabled={submitting}
                data-testid="return-submit-btn"
                className="min-h-11 rounded-sm bg-cta-primary px-6 text-xs font-semibold text-ink-inverse hover:bg-cta-hover disabled:opacity-50"
              >
                {submitting ? t("screenC.submittingBtn") : t("screenC.submitBtn")}
              </button>
            </div>
          </form>
        )}

      <section
        data-testid="my-returns-tracker"
        className="space-y-3 rounded-md border border-border-hairline bg-surface-card p-5"
      >
        <h2 className="font-display text-lg font-semibold text-ink-heading">
          {t("trackerHeading")}
        </h2>
        {returnsList.length === 0 ? (
          <p className="text-xs text-ink-muted">{t("trackerEmpty")}</p>
        ) : (
          <ul className="space-y-2.5">
            {returnsList.map((rma) => (
              <li
                key={rma.id}
                data-testid={`rma-row-${rma.order_number}`}
                className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-border-hairline bg-surface-elevated px-4 py-3 text-xs"
              >
                <div>
                  <p className="font-semibold text-ink-heading">
                    {rma.title_snapshot} ({rma.size_snapshot})
                  </p>
                  <p className="price-tabular text-ink-muted">
                    {rma.order_number} • {rma.request_type} • {rma.reason_code}
                  </p>
                </div>
                <span className="rounded-pill bg-semantic-warning-bg px-3 py-1 font-semibold text-semantic-warning-ink">
                  {rma.rma_status}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
