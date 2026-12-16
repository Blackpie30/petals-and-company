"use client";

import { useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import type {
  AddressLabel,
  CustomerAddressDTO,
  IndianSizeCode,
  Locale,
  OrderDTO,
  ProductCardDTO,
  ServiceabilityDTO,
} from "@/contracts";
import { Link } from "@/i18n/navigation";
import { formatMinorCurrency } from "@/lib/currency";
import { getApiClient } from "@/services/api";
import { useStorefrontChrome } from "@/components/chrome/StorefrontProvider";
import { ProductCardView } from "@/components/catalog/ProductCardView";
import { GstInvoiceModal } from "./GstInvoiceModal";

const SIZE_OPTIONS: IndianSizeCode[] = [
  "30/XS",
  "32/S",
  "34/M",
  "36/L",
  "38/XL",
  "40/2XL",
  "42/3XL",
  "44/4XL",
  "46/4XL",
];

const ADDRESS_LABELS: AddressLabel[] = ["HOME", "WORK", "GIFT", "OTHER"];

const INDIAN_STATES: { code: string; name: string }[] = [
  { code: "08", name: "Rajasthan" },
  { code: "29", name: "Karnataka" },
  { code: "07", name: "Delhi" },
  { code: "27", name: "Maharashtra" },
  { code: "09", name: "Uttar Pradesh" },
  { code: "33", name: "Tamil Nadu" },
  { code: "24", name: "Gujarat" },
  { code: "19", name: "West Bengal" },
];

type AccountTab = "profile" | "wishlist" | "addresses" | "orders";

interface AddressDraft {
  id?: string;
  label: AddressLabel;
  recipient_name: string;
  phone_e164: string;
  address_line_1: string;
  address_line_2: string;
  landmark: string;
  city: string;
  state_name: string;
  state_code: string;
  postal_code: string;
  is_default_shipping: boolean;
  is_default_billing: boolean;
}

function emptyAddressDraft(defaultName = ""): AddressDraft {
  return {
    label: "HOME",
    recipient_name: defaultName,
    phone_e164: "+919829012345",
    address_line_1: "",
    address_line_2: "",
    landmark: "",
    city: "",
    state_name: "Rajasthan",
    state_code: "08",
    postal_code: "",
    is_default_shipping: false,
    is_default_billing: false,
  };
}

function getOrderStageIndex(status: string): number {
  const s = status.toUpperCase();
  if (s === "DELIVERED") return 3;
  if (s === "IN_TRANSIT" || s === "OUT_FOR_DELIVERY") return 2;
  if (s === "PACKED") return 1;
  return 0;
}

export function AccountPortalClient({
  initialTab = "profile",
}: {
  initialTab?: string;
}) {
  const t = useTranslations("account");
  const tCatalog = useTranslations("catalog");
  const locale = (useLocale() === "hi" ? "hi" : "en") as Locale;

  const {
    customer,
    wishlistIds,
    openAuthModal,
    refreshCustomer,
    signOutCustomer,
    toggleWishlist,
    addVariantToCart,
    openCartDrawer,
  } = useStorefrontChrome();

  const normalizedInitialTab: AccountTab =
    initialTab === "wishlist" ||
    initialTab === "addresses" ||
    initialTab === "orders"
      ? initialTab
      : "profile";

  const [activeTab, setActiveTab] = useState<AccountTab>(normalizedInitialTab);
  const [addresses, setAddresses] = useState<CustomerAddressDTO[]>([]);
  const [orders, setOrders] = useState<OrderDTO[]>([]);
  const [allCards, setAllCards] = useState<ProductCardDTO[]>([]);

  const [profileName, setProfileName] = useState("");
  const [profileSize, setProfileSize] = useState<IndianSizeCode>("34/M");
  const [profileLocale, setProfileLocale] = useState<Locale>(locale);
  const [profileSaved, setProfileSaved] = useState(false);

  const [showAddressForm, setShowAddressForm] = useState(false);
  const [addressDraft, setAddressDraft] = useState<AddressDraft>(
    emptyAddressDraft("")
  );
  const [pinPreview, setPinPreview] = useState<ServiceabilityDTO | null>(null);
  const [pinError, setPinError] = useState<string | null>(null);

  const [wishlistToast, setWishlistToast] = useState(false);
  const [invoiceOrder, setInvoiceOrder] = useState<OrderDTO | null>(null);

  useEffect(() => {
    let active = true;
    const api = getApiClient();
    Promise.all([
      api.identity.listAddresses(),
      api.ordersReturns.listOrders(),
      api.catalog.searchCatalog({ locale, per_page: 24 }),
    ])
      .then(([addrList, orderList, catalogRes]) => {
        if (!active) return;
        setAddresses(addrList);
        setOrders(orderList);
        setAllCards(catalogRes.items);
      })
      .catch(() => {
        // Ignore offline errors
      });
    return () => {
      active = false;
    };
  }, [locale, customer?.id]);

  useEffect(() => {
    Promise.resolve().then(() => {
      if (!customer) return;
      setProfileName(customer.full_name ?? "");
      setProfileSize(customer.preferred_size_code ?? "34/M");
      setProfileLocale(customer.preferred_locale);
    });
  }, [customer]);

  const wishlistedCards = useMemo(
    () => allCards.filter((card) => wishlistIds.includes(card.id)),
    [allCards, wishlistIds]
  );

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await getApiClient().identity.updateProfile({
      full_name: profileName.trim(),
      preferred_size_code: profileSize,
      preferred_locale: profileLocale,
    });
    await refreshCustomer();
    setProfileSaved(true);
    window.setTimeout(() => setProfileSaved(false), 2500);
  };

  const handleMoveToBag = async (card: ProductCardDTO) => {
    const product = await getApiClient().catalog.getProductBySlug(
      card.slug,
      locale
    );
    const preferredSize = customer?.preferred_size_code;
    const chosenVariant =
      product?.variants.find(
        (v) => v.size_code === preferredSize && v.available_qty > 0
      ) ??
      product?.variants.find((v) => v.available_qty > 0) ??
      product?.variants[0];

    await addVariantToCart(chosenVariant?.id ?? card.default_variant_id, 1);
    toggleWishlist(card.id);
    setWishlistToast(true);
    window.setTimeout(() => setWishlistToast(false), 2200);
    openCartDrawer();
  };

  const handleCheckAddressPin = async () => {
    setPinError(null);
    setPinPreview(null);
    try {
      const svc = await getApiClient().serviceability.checkPincode(
        addressDraft.postal_code.trim()
      );
      setPinPreview(svc);
      setAddressDraft((prev) => ({
        ...prev,
        city: prev.city || svc.city,
        state_name: svc.state_name,
        state_code: svc.state_code,
      }));
    } catch {
      setPinError("Enter a valid 6-digit Indian pincode.");
    }
  };

  const handleSaveAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    const api = getApiClient();
    const payload = {
      label: addressDraft.label,
      recipient_name: addressDraft.recipient_name.trim(),
      phone_e164: addressDraft.phone_e164.trim(),
      address_line_1: addressDraft.address_line_1.trim(),
      address_line_2: addressDraft.address_line_2.trim() || null,
      landmark: addressDraft.landmark.trim() || null,
      city: addressDraft.city.trim(),
      state_name: addressDraft.state_name,
      state_code: addressDraft.state_code,
      country_code: "IN",
      postal_code: addressDraft.postal_code.trim(),
      is_default_shipping: addressDraft.is_default_shipping,
      is_default_billing: addressDraft.is_default_billing,
    };

    if (addressDraft.id) {
      await api.identity.updateAddress(addressDraft.id, payload);
    } else {
      await api.identity.createAddress(payload);
    }
    const updated = await api.identity.listAddresses();
    setAddresses(updated);
    setShowAddressForm(false);
    setPinPreview(null);
  };

  const handleSetDefaultFlag = async (
    addrId: string,
    flag: "is_default_shipping" | "is_default_billing"
  ) => {
    await getApiClient().identity.updateAddress(addrId, { [flag]: true });
    setAddresses(await getApiClient().identity.listAddresses());
  };

  const handleDeleteAddress = async (addrId: string) => {
    await getApiClient().identity.deleteAddress(addrId);
    setAddresses(await getApiClient().identity.listAddresses());
  };

  if (!customer) {
    return (
      <div
        data-testid="account-guest-gate"
        className="mx-auto my-10 max-w-xl rounded-md border border-border-hairline bg-surface-elevated p-8 text-center shadow-card-hover"
      >
        <h1 className="font-display text-2xl font-semibold text-ink-heading">
          {t("guestTitle")}
        </h1>
        <p className="mt-2 text-sm text-ink-muted">{t("guestSubtitle")}</p>
        <button
          type="button"
          onClick={openAuthModal}
          data-testid="account-open-login-btn"
          className="mt-6 min-h-11 rounded-sm bg-cta-primary px-6 text-sm font-semibold text-ink-inverse transition-colors hover:bg-cta-hover"
        >
          {t("openLoginBtn")}
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6" data-testid="account-portal">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-md border border-border-hairline bg-surface-card p-5">
        <div>
          <h1 className="font-display text-2xl font-semibold text-ink-heading sm:text-3xl">
            {t("pageTitle")}
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-ink-muted">
            <span>
              {t("canonicalIdLabel")}:{" "}
              <strong
                data-testid="account-canonical-code"
                className="price-tabular text-brand-anchor"
              >
                {customer.account_code}
              </strong>
            </span>
            <span>
              {t("storeCreditLabel")}:{" "}
              <strong className="price-tabular text-brand-teal-link">
                {formatMinorCurrency(customer.store_credit_balance_paise, "INR")}
              </strong>
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={signOutCustomer}
          data-testid="account-signout-btn"
          className="min-h-11 rounded-sm border border-border-input bg-surface-elevated px-4 text-xs font-semibold text-ink-body transition-colors hover:bg-brand-teal-tint"
        >
          {t("signOutBtn")}
        </button>
      </div>

      <nav
        aria-label={t("pageTitle")}
        className="flex flex-wrap gap-2 border-b border-border-hairline pb-3"
      >
        {(
          [
            ["profile", t("tabs.profile")],
            ["wishlist", `${t("tabs.wishlist")} (${wishlistedCards.length})`],
            ["addresses", `${t("tabs.addresses")} (${addresses.length})`],
            ["orders", `${t("tabs.orders")} (${orders.length})`],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setActiveTab(key)}
            data-testid={`account-tab-${key}`}
            className={`min-h-11 rounded-pill border px-4 text-xs font-semibold transition-colors ${
              activeTab === key
                ? "border-brand-anchor bg-brand-anchor text-ink-inverse"
                : "border-border-hairline bg-surface-elevated text-ink-body hover:border-brand-teal"
            }`}
          >
            {label}
          </button>
        ))}

        <Link
          href="/account/returns"
          data-testid="account-tab-returns"
          className="inline-flex min-h-11 items-center rounded-pill border border-border-hairline bg-surface-elevated px-4 text-xs font-semibold text-ink-heading transition-colors hover:border-brand-teal"
        >
          {t("tabs.returns")}
        </Link>

        <Link
          href="/account/privacy"
          data-testid="account-tab-privacy"
          className="inline-flex min-h-11 items-center rounded-pill border border-border-hairline bg-brand-teal-tint px-4 text-xs font-semibold text-brand-teal-link transition-colors hover:border-brand-teal"
        >
          {t("tabs.privacy")}
        </Link>
      </nav>

      {activeTab === "profile" && (
        <section
          data-testid="account-panel-profile"
          className="max-w-2xl space-y-5 rounded-md border border-border-hairline bg-surface-elevated p-6"
        >
          <h2 className="font-display text-xl font-semibold text-ink-heading">
            {t("profile.heading")}
          </h2>

          <div className="grid gap-3 rounded-sm border border-border-hairline bg-surface-card p-4 text-xs sm:grid-cols-2">
            <div>
              <div className="text-ink-muted">{t("profile.emailLabel")}</div>
              <div className="mt-1 flex items-center gap-2 font-semibold text-ink-heading">
                <span>{customer.email ?? "—"}</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs ${
                    customer.email_verified_at
                      ? "bg-semantic-success-bg text-semantic-success"
                      : "bg-semantic-warning-bg text-semantic-warning-ink"
                  }`}
                >
                  {customer.email_verified_at
                    ? t("profile.verifiedBadge")
                    : t("profile.unverifiedBadge")}
                </span>
              </div>
            </div>
            <div>
              <div className="text-ink-muted">{t("profile.phoneLabel")}</div>
              <div className="mt-1 flex items-center gap-2 font-semibold text-ink-heading">
                <span className="price-tabular">{customer.phone_e164 ?? "—"}</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs ${
                    customer.phone_verified_at
                      ? "bg-semantic-success-bg text-semantic-success"
                      : "bg-semantic-warning-bg text-semantic-warning-ink"
                  }`}
                >
                  {customer.phone_verified_at
                    ? t("profile.verifiedBadge")
                    : t("profile.unverifiedBadge")}
                </span>
              </div>
            </div>
          </div>

          <form onSubmit={handleSaveProfile} className="space-y-4">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-ink-heading">
                {t("profile.fullNameLabel")}
              </span>
              <input
                type="text"
                required
                value={profileName}
                onChange={(e) => setProfileName(e.target.value)}
                className="min-h-11 w-full rounded-sm border border-border-input bg-surface-elevated px-3 text-sm text-ink-heading"
              />
            </label>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-ink-heading">
                  {t("profile.preferredSizeLabel")}
                </span>
                <select
                  value={profileSize}
                  onChange={(e) =>
                    setProfileSize(e.target.value as IndianSizeCode)
                  }
                  className="min-h-11 w-full rounded-sm border border-border-input bg-surface-elevated px-3 text-sm text-ink-heading"
                >
                  {SIZE_OPTIONS.map((size) => (
                    <option key={size} value={size}>
                      {size}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-ink-heading">
                  {t("profile.preferredLocaleLabel")}
                </span>
                <select
                  value={profileLocale}
                  onChange={(e) => setProfileLocale(e.target.value as Locale)}
                  className="min-h-11 w-full rounded-sm border border-border-input bg-surface-elevated px-3 text-sm text-ink-heading"
                >
                  <option value="en">English (EN)</option>
                  <option value="hi">हिन्दी (HI)</option>
                </select>
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="submit"
                data-testid="account-save-profile-btn"
                className="min-h-11 rounded-sm bg-brand-anchor px-5 text-xs font-semibold text-ink-inverse hover:bg-brand-anchor-hover"
              >
                {t("profile.saveBtn")}
              </button>
              {profileSaved && (
                <span className="text-xs font-semibold text-semantic-success">
                  {t("profile.savedToast")}
                </span>
              )}
            </div>
          </form>
        </section>
      )}

      {activeTab === "wishlist" && (
        <section data-testid="account-panel-wishlist" className="space-y-4">
          <h2 className="font-display text-xl font-semibold text-ink-heading">
            {t("wishlist.heading")}
          </h2>
          {wishlistToast && (
            <div className="rounded-sm bg-semantic-success-bg px-4 py-2 text-xs font-semibold text-semantic-success">
              {t("wishlist.movedToast")}
            </div>
          )}

          {wishlistedCards.length === 0 ? (
            <div className="rounded-md border border-border-hairline bg-surface-card p-6 text-sm text-ink-muted">
              <p>{t("wishlist.empty")}</p>
              <Link
                href="/c/all"
                className="mt-3 inline-flex min-h-11 items-center rounded-sm bg-brand-anchor px-4 text-xs font-semibold text-ink-inverse"
              >
                {t("wishlist.exploreBtn")}
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {wishlistedCards.map((card) => (
                <div key={card.id} className="space-y-2">
                  <ProductCardView
                    item={card}
                    wishlisted
                    onToggleWishlist={() => toggleWishlist(card.id)}
                    labels={{
                      featuredBadge: tCatalog("featuredBadge"),
                      unstitchedBadge: tCatalog("unstitchedBadge"),
                      priorLowestLabel: tCatalog("priorLowestLabel"),
                      discountOff: tCatalog("discountOff"),
                      addToBag: tCatalog("addToBag"),
                      addedToBag: tCatalog("addedToBag"),
                      addWishlist: tCatalog("addWishlist"),
                      removeWishlist: tCatalog("removeWishlist"),
                    }}
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => void handleMoveToBag(card)}
                      data-testid={`wishlist-move-bag-${card.slug}`}
                      className="min-h-11 flex-1 rounded-sm bg-cta-primary px-3 text-xs font-semibold text-ink-inverse hover:bg-cta-hover"
                    >
                      {t("wishlist.moveToBagBtn")}
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleWishlist(card.id)}
                      className="min-h-11 rounded-sm border border-border-hairline bg-surface-elevated px-3 text-xs font-semibold text-ink-body hover:bg-surface-card"
                    >
                      {t("wishlist.removeBtn")}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {activeTab === "addresses" && (
        <section data-testid="account-panel-addresses" className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-xl font-semibold text-ink-heading">
              {t("addresses.heading")}
            </h2>
            <button
              type="button"
              onClick={() => {
                setAddressDraft(emptyAddressDraft(customer.full_name ?? ""));
                setShowAddressForm(true);
              }}
              data-testid="add-address-btn"
              className="min-h-11 rounded-sm bg-brand-anchor px-4 text-xs font-semibold text-ink-inverse hover:bg-brand-anchor-hover"
            >
              {t("addresses.addNewBtn")}
            </button>
          </div>

          {showAddressForm && (
            <form
              onSubmit={handleSaveAddress}
              data-testid="address-crud-form"
              className="space-y-4 rounded-md border border-brand-teal bg-surface-elevated p-5 shadow-card-hover"
            >
              <div className="grid gap-4 sm:grid-cols-3">
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-ink-heading">
                    {t("addresses.labelField")}
                  </span>
                  <select
                    value={addressDraft.label}
                    onChange={(e) =>
                      setAddressDraft((prev) => ({
                        ...prev,
                        label: e.target.value as AddressLabel,
                      }))
                    }
                    className="min-h-11 w-full rounded-sm border border-border-input bg-surface-elevated px-3 text-sm"
                  >
                    {ADDRESS_LABELS.map((lbl) => (
                      <option key={lbl} value={lbl}>
                        {lbl}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-ink-heading">
                    {t("addresses.recipientField")}
                  </span>
                  <input
                    type="text"
                    required
                    value={addressDraft.recipient_name}
                    onChange={(e) =>
                      setAddressDraft((prev) => ({
                        ...prev,
                        recipient_name: e.target.value,
                      }))
                    }
                    data-testid="addr-recipient-input"
                    className="min-h-11 w-full rounded-sm border border-border-input bg-surface-elevated px-3 text-sm"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-ink-heading">
                    {t("addresses.phoneField")}
                  </span>
                  <input
                    type="tel"
                    required
                    value={addressDraft.phone_e164}
                    onChange={(e) =>
                      setAddressDraft((prev) => ({
                        ...prev,
                        phone_e164: e.target.value,
                      }))
                    }
                    className="price-tabular min-h-11 w-full rounded-sm border border-border-input bg-surface-elevated px-3 text-sm"
                  />
                </label>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-ink-heading">
                    {t("addresses.pincodeField")}
                  </span>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      required
                      maxLength={6}
                      value={addressDraft.postal_code}
                      onChange={(e) =>
                        setAddressDraft((prev) => ({
                          ...prev,
                          postal_code: e.target.value.replace(/\D/g, "").slice(0, 6),
                        }))
                      }
                      data-testid="addr-pincode-input"
                      className="price-tabular min-h-11 flex-1 rounded-sm border border-border-input bg-surface-elevated px-3 text-sm"
                    />
                    <button
                      type="button"
                      onClick={handleCheckAddressPin}
                      data-testid="addr-check-pin-btn"
                      className="min-h-11 rounded-sm border border-brand-anchor px-3 text-xs font-semibold text-brand-anchor hover:bg-brand-teal-tint"
                    >
                      {t("addresses.checkPinBtn")}
                    </button>
                  </div>
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-ink-heading">
                    {t("addresses.cityField")}
                  </span>
                  <input
                    type="text"
                    required
                    value={addressDraft.city}
                    onChange={(e) =>
                      setAddressDraft((prev) => ({ ...prev, city: e.target.value }))
                    }
                    data-testid="addr-city-input"
                    className="min-h-11 w-full rounded-sm border border-border-input bg-surface-elevated px-3 text-sm"
                  />
                </label>
              </div>

              {pinError && (
                <p className="text-xs font-medium text-semantic-error">
                  {pinError}
                </p>
              )}
              {pinPreview && (
                <p className="rounded-sm bg-semantic-success-bg px-3 py-2 text-xs font-medium text-semantic-success">
                  {pinPreview.city}, {pinPreview.state_name} • EDD{" "}
                  {pinPreview.edd_min_date} – {pinPreview.edd_max_date}
                </p>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-ink-heading">
                    {t("addresses.line1Field")}
                  </span>
                  <input
                    type="text"
                    required
                    value={addressDraft.address_line_1}
                    onChange={(e) =>
                      setAddressDraft((prev) => ({
                        ...prev,
                        address_line_1: e.target.value,
                      }))
                    }
                    data-testid="addr-line1-input"
                    className="min-h-11 w-full rounded-sm border border-border-input bg-surface-elevated px-3 text-sm"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-ink-heading">
                    {t("addresses.stateNameField")}
                  </span>
                  <select
                    value={addressDraft.state_code}
                    onChange={(e) => {
                      const match = INDIAN_STATES.find(
                        (s) => s.code === e.target.value
                      );
                      setAddressDraft((prev) => ({
                        ...prev,
                        state_code: e.target.value,
                        state_name: match?.name ?? prev.state_name,
                      }));
                    }}
                    className="min-h-11 w-full rounded-sm border border-border-input bg-surface-elevated px-3 text-sm"
                  >
                    {INDIAN_STATES.map((st) => (
                      <option key={st.code} value={st.code}>
                        {st.name} ({st.code})
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="flex flex-wrap gap-5 text-xs">
                <label className="inline-flex min-h-11 cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={addressDraft.is_default_shipping}
                    onChange={(e) =>
                      setAddressDraft((prev) => ({
                        ...prev,
                        is_default_shipping: e.target.checked,
                      }))
                    }
                    className="h-4 w-4 accent-brand-anchor"
                  />
                  <span>{t("addresses.defaultShippingCheck")}</span>
                </label>
                <label className="inline-flex min-h-11 cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={addressDraft.is_default_billing}
                    onChange={(e) =>
                      setAddressDraft((prev) => ({
                        ...prev,
                        is_default_billing: e.target.checked,
                      }))
                    }
                    className="h-4 w-4 accent-brand-anchor"
                  />
                  <span>{t("addresses.defaultBillingCheck")}</span>
                </label>
              </div>

              <div className="flex gap-3">
                <button
                  type="submit"
                  data-testid="addr-save-btn"
                  className="min-h-11 rounded-sm bg-cta-primary px-5 text-xs font-semibold text-ink-inverse hover:bg-cta-hover"
                >
                  {t("addresses.saveAddressBtn")}
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddressForm(false)}
                  className="min-h-11 rounded-sm border border-border-hairline px-4 text-xs font-semibold text-ink-body"
                >
                  {t("addresses.cancelBtn")}
                </button>
              </div>
            </form>
          )}

          <div className="grid gap-4 md:grid-cols-2">
            {addresses.map((addr) => {
              const isHighlighted = addr.is_default_shipping;
              return (
                <article
                  key={addr.id}
                  data-testid={`address-card-${addr.postal_code}`}
                  className={`flex flex-col justify-between gap-4 rounded-md p-5 ${
                    isHighlighted
                      ? "border-2 border-brand-teal bg-brand-teal-tint/40"
                      : "border border-border-hairline bg-surface-elevated"
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-pill bg-brand-anchor px-2.5 py-0.5 text-xs font-semibold text-ink-inverse">
                        {addr.label}
                      </span>
                      {addr.is_default_shipping && (
                        <span className="rounded-pill bg-brand-teal-tint px-2.5 py-0.5 text-xs font-semibold text-brand-teal-link">
                          {t("addresses.defaultShippingBadge")}
                        </span>
                      )}
                      {addr.is_default_billing && (
                        <span className="rounded-pill bg-surface-card px-2.5 py-0.5 text-xs font-semibold text-ink-heading">
                          {t("addresses.defaultBillingBadge")}
                        </span>
                      )}
                    </div>

                    <p className="pt-1 text-sm font-semibold text-ink-heading">
                      {addr.recipient_name}
                    </p>
                    <p className="text-xs leading-relaxed text-ink-body">
                      {addr.address_line_1}
                      {addr.address_line_2 ? `, ${addr.address_line_2}` : ""}
                      <br />
                      {addr.city}, {addr.state_name} ({addr.state_code}) —{" "}
                      <span className="price-tabular">{addr.postal_code}</span>
                    </p>
                    <p className="price-tabular text-xs text-ink-muted">
                      {addr.phone_e164}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2 border-t border-border-hairline pt-3">
                    {!addr.is_default_shipping && (
                      <button
                        type="button"
                        onClick={() =>
                          void handleSetDefaultFlag(addr.id, "is_default_shipping")
                        }
                        className="min-h-11 rounded-sm border border-border-input bg-surface-elevated px-3 text-xs font-medium text-ink-heading hover:border-brand-teal"
                      >
                        {t("addresses.setShippingBtn")}
                      </button>
                    )}
                    {!addr.is_default_billing && (
                      <button
                        type="button"
                        onClick={() =>
                          void handleSetDefaultFlag(addr.id, "is_default_billing")
                        }
                        className="min-h-11 rounded-sm border border-border-input bg-surface-elevated px-3 text-xs font-medium text-ink-heading hover:border-brand-teal"
                      >
                        {t("addresses.setBillingBtn")}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setAddressDraft({
                          id: addr.id,
                          label: addr.label,
                          recipient_name: addr.recipient_name,
                          phone_e164: addr.phone_e164,
                          address_line_1: addr.address_line_1,
                          address_line_2: addr.address_line_2 ?? "",
                          landmark: addr.landmark ?? "",
                          city: addr.city,
                          state_name: addr.state_name,
                          state_code: addr.state_code,
                          postal_code: addr.postal_code,
                          is_default_shipping: addr.is_default_shipping,
                          is_default_billing: addr.is_default_billing,
                        });
                        setShowAddressForm(true);
                      }}
                      className="min-h-11 rounded-sm border border-border-hairline px-3 text-xs font-medium text-ink-body hover:bg-surface-card"
                    >
                      {t("addresses.editBtn")}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteAddress(addr.id)}
                      className="min-h-11 rounded-sm border border-semantic-error/30 px-3 text-xs font-medium text-semantic-error hover:bg-semantic-error-bg"
                    >
                      {t("addresses.deleteBtn")}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {activeTab === "orders" && (
        <section data-testid="account-panel-orders" className="space-y-4">
          <h2 className="font-display text-xl font-semibold text-ink-heading">
            {t("orders.heading")}
          </h2>

          {orders.length === 0 ? (
            <p className="text-sm text-ink-muted">{t("orders.empty")}</p>
          ) : (
            <div className="space-y-4">
              {orders.map((order) => {
                const stageIdx = getOrderStageIndex(order.order_status);
                const steps = [
                  t("orders.steps.confirmed"),
                  t("orders.steps.packed"),
                  t("orders.steps.inTransit"),
                  t("orders.steps.delivered"),
                ];

                return (
                  <article
                    key={order.id}
                    data-testid={`order-card-${order.order_number}`}
                    className="space-y-4 rounded-md border border-border-hairline bg-surface-elevated p-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border-hairline pb-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="price-tabular text-sm font-bold text-ink-heading">
                            {t("orders.orderLabel")} {order.order_number}
                          </span>
                          {order.return_waived_by_promo && (
                            <span className="rounded-pill bg-semantic-warning-bg px-2.5 py-0.5 text-xs font-semibold text-semantic-warning-ink">
                              {t("orders.finalSaleFlag")}
                            </span>
                          )}
                        </div>
                        <p className="price-tabular text-xs text-ink-muted">
                          {t("orders.placedOn")}: {order.placed_at.slice(0, 10)} •{" "}
                          {t("orders.paymentModeLabel")}: {order.payment_mode}
                        </p>
                      </div>

                      <div className="text-right">
                        <div className="price-tabular text-base font-bold text-ink-heading">
                          {formatMinorCurrency(order.grand_total_minor, "INR")}
                        </div>
                        <button
                          type="button"
                          onClick={() => setInvoiceOrder(order)}
                          data-testid={`view-invoice-${order.order_number}`}
                          className="mt-1 inline-flex min-h-11 items-center text-xs font-semibold text-brand-teal-link underline-offset-4 hover:underline"
                        >
                          {t("orders.viewInvoiceBtn")}
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-4 gap-2">
                      {steps.map((stepLabel, idx) => {
                        const completed = idx < stageIdx;
                        const active = idx === stageIdx;
                        return (
                          <div
                            key={stepLabel}
                            className={`rounded-sm border px-2 py-2 text-center text-xs font-semibold ${
                              completed
                                ? "border-brand-cobalt bg-brand-cobalt text-brand-anchor"
                                : active
                                  ? "border-2 border-brand-teal bg-brand-teal-tint text-ink-heading"
                                  : "border-border-hairline bg-surface-card text-ink-muted"
                            }`}
                          >
                            {stepLabel}
                          </div>
                        );
                      })}
                    </div>

                    <div className="space-y-2">
                      {order.items.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-3 rounded-sm bg-surface-card px-3 py-2 text-xs"
                        >
                          <div>
                            <p className="font-semibold text-ink-heading">
                              {item.title_snapshot}
                            </p>
                            <p className="price-tabular text-ink-muted">
                              {item.size_snapshot} • Qty {item.qty} • HSN{" "}
                              {item.hsn_code_snapshot} ({item.gst_rate_bps / 100}% GST)
                            </p>
                          </div>
                          <div className="flex flex-col items-end gap-1">
                            <span className="price-tabular font-semibold text-ink-heading">
                              {formatMinorCurrency(
                                item.unit_sale_incl_paise * item.qty,
                                "INR"
                              )}
                            </span>
                            {item.item_status === "DELIVERED" && (
                              <Link
                                href={`/account/returns?orderId=${encodeURIComponent(order.id)}&itemId=${encodeURIComponent(item.id)}`}
                                data-testid={`request-return-${order.order_number}`}
                                className="inline-flex min-h-11 items-center text-xs font-semibold text-brand-teal-link underline-offset-4 hover:underline"
                              >
                                {t("orders.requestReturnBtn")}
                              </Link>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      <GstInvoiceModal order={invoiceOrder} onClose={() => setInvoiceOrder(null)} />
    </div>
  );
}
