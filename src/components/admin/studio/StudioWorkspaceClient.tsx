"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type {
  BannerCtaStyle,
  BannerDTO,
  BannerPlacement,
  HomepageSectionDTO,
  Locale,
  MerchandisingProposalDTO,
  ProductCardDTO,
  ProductDetailDTO,
  SiteConfigDTO,
  StaffAuditLogDTO,
  StaffUserDTO,
  StudioPublishPermission,
  VariantPriceHistoryEntryDTO,
} from "@/contracts";
import type { LiveStockByVariantMap } from "@/hooks/useInventoryStream";
import { canPublishDirectly } from "@/lib/admin-rbac";
import { computeDiscountPct, formatMinorCurrency } from "@/lib/currency";
import { isPriceInGstCliff } from "@/lib/gst";
import { normalizeProductSlug } from "@/lib/slug";
import { getApiClient, PetalsApiError } from "@/services/api";
import { ConfirmRemoveProductModal } from "@/components/admin/ConfirmRemoveProductModal";
import { ProductCardView } from "@/components/catalog/ProductCardView";
import { ProductDetailView } from "@/components/storefront/ProductDetailView";
import { HeroBannerView } from "@/components/catalog/HeroBannerView";
import { HomepageSectionView } from "@/components/catalog/HomepageSectionView";
import {
  MediaDropzoneUploader,
  ProductGalleryManager,
} from "./MediaDropzoneUploader";
import { SiteManagerPanel } from "./SiteManagerPanel";
import {
  createBlankProductDraft,
  getStudioCardLabels,
  getStudioPdpLabels,
} from "./StudioLabels";

type StudioTab = "product" | "banner" | "homepage" | "site";

export function StudioWorkspaceClient({
  staff,
  initialMode,
}: {
  staff: StaffUserDTO;
  initialMode?: string;
}) {
  const [activeTab, setActiveTab] = useState<StudioTab>("product");
  const [viewport, setViewport] = useState<"desktop" | "mobile">("desktop");
  const [studioLocale, setStudioLocale] = useState<Locale>("en");
  const [previewKind, setPreviewKind] = useState<"card" | "pdp">("card");

  const [catalogProducts, setCatalogProducts] = useState<ProductDetailDTO[]>([]);
  const [studioStatusTab, setStudioStatusTab] = useState<"ACTIVE" | "ARCHIVED">("ACTIVE");
  const [availableCategories, setAvailableCategories] = useState<Array<{ slug: string; name: string }>>([]);
  const [removeTarget, setRemoveTarget] = useState<{
    products: ProductDetailDTO[];
    referenced: boolean;
    orderCount: number;
    returnCount: number;
  } | null>(null);
  const [removeBusy, setRemoveBusy] = useState(false);
  const [selectedSlug, setSelectedSlug] = useState<string>("");
  const [draftProduct, setDraftProduct] = useState<ProductDetailDTO | null>(null);
  const [hiTitleDraft, setHiTitleDraft] = useState("");
  const [selectedVariantId, setSelectedVariantId] = useState<string>("");

  const [banners, setBanners] = useState<BannerDTO[]>([]);
  const [selectedBannerId, setSelectedBannerId] = useState<string>("");
  const [draftBanner, setDraftBanner] = useState<BannerDTO | null>(null);

  const [sections, setSections] = useState<HomepageSectionDTO[]>([]);
  const [selectedSectionId, setSelectedSectionId] = useState<string>("");
  const [allCatalogCards, setAllCatalogCards] = useState<ProductCardDTO[]>([]);
  const [siteConfig, setSiteConfig] = useState<SiteConfigDTO | null>(null);

  const [proposals, setProposals] = useState<MerchandisingProposalDTO[]>([]);
  const [auditLogs, setAuditLogs] = useState<StaffAuditLogDTO[]>([]);
  const [priceHistory, setPriceHistory] = useState<VariantPriceHistoryEntryDTO[]>(
    []
  );

  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  const loadWorkspaceData = useCallback(
    async (localeToLoad: Locale) => {
      const api = getApiClient();
      const [searchRes, bannerRows, sectionRows, propRows, logRows, priceRows, siteCfg, allAdminProds, cats] =
        await Promise.all([
          api.catalog.searchCatalog({ locale: localeToLoad, per_page: 60 }),
          api.catalog.getBanners(localeToLoad),
          api.catalog.getHomepageSections(localeToLoad),
          api.admin.listStudioProposals(),
          api.admin.listStaffAuditLogs(),
          api.admin.listVariantPriceHistory(),
          api.admin.getSiteConfig(),
          api.admin.listProductsAdmin({ includeArchived: true }),
          api.catalog.getCategories(localeToLoad),
        ]);

      setAllCatalogCards(searchRes.items);
      setSiteConfig(siteCfg);
      setAvailableCategories(cats.map((c) => ({ slug: c.slug, name: c.name })));
      const fullDetails = allAdminProds;

      setCatalogProducts(fullDetails);
      setBanners(bannerRows);
      setSections(sectionRows);
      setProposals(propRows);
      setAuditLogs(logRows);
      setPriceHistory(priceRows);

      if (initialMode === "new" && !draftProduct) {
        const blank = createBlankProductDraft();
        setDraftProduct(blank);
        setSelectedSlug(blank.slug);
        setSelectedVariantId(blank.variants[0]?.id ?? "");
      } else if (fullDetails[0] && !draftProduct) {
        setDraftProduct(structuredClone(fullDetails[0]));
        setSelectedSlug(fullDetails[0].slug);
        setSelectedVariantId(fullDetails[0].variants[0]?.id ?? "");
      }

      if (bannerRows[0]) {
        setDraftBanner(structuredClone(bannerRows[0]));
        setSelectedBannerId(bannerRows[0].id);
      }
      if (sectionRows[0]) {
        setSelectedSectionId(sectionRows[0].id);
      }
    },
    [draftProduct, initialMode]
  );

  useEffect(() => {
    let active = true;
    Promise.resolve()
      .then(() => (active ? loadWorkspaceData(studioLocale) : undefined))
      .catch(() => {
        // Ignore transient offline error
      });
    return () => {
      active = false;
    };
  }, [studioLocale, loadWorkspaceData]);

  const handleSelectProductSlug = async (slug: string) => {
    setSelectedSlug(slug);
    const loaded = await getApiClient().catalog.getProductBySlug(
      slug,
      studioLocale
    );
    if (loaded) {
      setDraftProduct(structuredClone(loaded));
      setSelectedVariantId(loaded.variants[0]?.id ?? "");
    }
  };

  const handleNewProduct = () => {
    const blank = createBlankProductDraft();
    setDraftProduct(blank);
    setSelectedSlug(blank.slug);
    setSelectedVariantId(blank.variants[0]?.id ?? "");
    setHiTitleDraft("जयपुर लाल बंधेज सिल्क सूट सेट");
    setActiveTab("product");
  };

  const activeVariant =
    draftProduct?.variants.find((v) => v.id === selectedVariantId) ??
    draftProduct?.variants[0];

  const isFlat5Pct = Boolean(
    draftProduct?.is_fabric_flat_5pct || draftProduct?.is_handicraft_shawl_5pct
  );
  const priceInvalid =
    Boolean(activeVariant) &&
    activeVariant!.selling_price_paise > activeVariant!.mrp_paise;
  const gstCliffAlert =
    Boolean(activeVariant) &&
    isPriceInGstCliff(activeVariant!.selling_price_paise, isFlat5Pct);

  const liveStockByVariant: LiveStockByVariantMap = useMemo(() => {
    const map: LiveStockByVariantMap = {};
    if (!draftProduct) return map;
    for (const v of draftProduct.variants) {
      map[v.id] = {
        available_qty: v.available_qty,
        status:
          v.available_qty <= 0
            ? "OUT_OF_STOCK"
            : v.available_qty <= 3
              ? "LOW_STOCK"
              : "IN_STOCK",
        version: v.inventory_version,
        updated_at: "",
      };
    }
    return map;
  }, [draftProduct]);

  const previewCard: ProductCardDTO | null = useMemo(() => {
    if (!draftProduct || !activeVariant) return null;
    return {
      id: draftProduct.id,
      default_variant_id: activeVariant.id,
      style_code: draftProduct.style_code,
      slug: draftProduct.slug,
      title:
        studioLocale === "hi" && hiTitleDraft.trim().length > 0
          ? hiTitleDraft.trim()
          : draftProduct.title,
      subtitle: draftProduct.subtitle,
      category_slug: draftProduct.category_slug,
      construction_type: draftProduct.construction_type,
      set_type: draftProduct.set_type,
      country_of_origin_code: draftProduct.country_of_origin_code,
      color_family: activeVariant.color_family,
      color_display_name: activeVariant.color_display_name,
      kurta_fabric: draftProduct.components[0]?.fabric_name ?? "Chanderi",
      craft_tags: draftProduct.craft_tags,
      occasion_tags: draftProduct.occasion_tags,
      hero_image:
        draftProduct.media.find((m) => m.media_type === "IMAGE") ??
        draftProduct.media[0]!,
      selling_price_paise: activeVariant.selling_price_paise,
      mrp_paise: activeVariant.mrp_paise,
      prior_30d_lowest_price_paise:
        activeVariant.prior_30d_lowest_price_paise ??
        draftProduct.prior_30d_lowest_price_paise,
      discount_pct: computeDiscountPct(
        activeVariant.mrp_paise,
        activeVariant.selling_price_paise
      ),
      in_stock_sizes: draftProduct.variants
        .filter((v) => v.available_qty > 0)
        .map((v) => v.size_code),
      low_stock_label:
        activeVariant.available_qty > 0 && activeVariant.available_qty <= 3
          ? `Only ${activeVariant.available_qty} left in ${activeVariant.size_code}`
          : null,
      is_featured:
        draftProduct.featured_carousel_slots.includes("NEW_ARRIVALS"),
      featured_carousel_slots: draftProduct.featured_carousel_slots,
      engagement_popularity_score: 500,
    };
  }, [activeVariant, draftProduct, hiTitleDraft, studioLocale]);

  const activeSection =
    sections.find((s) => s.id === selectedSectionId) ?? sections[0] ?? null;

  async function runStudioPublish(params: {
    permission: StudioPublishPermission;
    entityType: "PRODUCT" | "VARIANT_PRICE" | "BANNER" | "HOMEPAGE_SECTION";
    entityId?: string | null;
    title: string;
    payload: Record<string, unknown>;
  }) {
    setFeedback(null);
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await getApiClient().admin.executeStudioAction({
        permission: params.permission,
        entity_type: params.entityType,
        entity_id: params.entityId ?? null,
        title: params.title,
        payload: params.payload,
      });

      if (res.mode === "PUBLISHED_LIVE") {
        setHasUnsavedChanges(false);
        setFeedback(
          `Published Live (${params.permission}) — storefront & audit ledger updated.`
        );
      } else {
        setHasUnsavedChanges(false);
        setFeedback(
          `Submitted Proposal to Owner (${res.proposal?.title}) — queued for /admin/owner/approvals.`
        );
      }

      const [propRows, logRows, priceRows] = await Promise.all([
        getApiClient().admin.listStudioProposals(),
        getApiClient().admin.listStaffAuditLogs(),
        getApiClient().admin.listVariantPriceHistory(),
      ]);
      setProposals(propRows);
      setAuditLogs(logRows);
      setPriceHistory(priceRows);
    } catch (err) {
      setErrorMsg(
        err instanceof PetalsApiError ? err.message : "Studio action failed."
      );
    } finally {
      setSubmitting(false);
    }
  }

  const moveSectionOrder = (idx: number, dir: -1 | 1) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= sections.length) return;
    const copy = [...sections];
    const [moved] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, moved!);
    setSections(copy.map((s, i) => ({ ...s, display_order: i + 1 })));
  };

  const togglePinProductInSection = (card: ProductCardDTO) => {
    if (!activeSection) return;
    const exists = activeSection.items.some((i) => i.product_id === card.id);
    const nextItems = exists
      ? activeSection.items.filter((i) => i.product_id !== card.id)
      : [
          ...activeSection.items,
          {
            id: crypto.randomUUID(),
            section_id: activeSection.id,
            product_id: card.id,
            pin_order: activeSection.items.length + 1,
            is_featured_badge: true,
            custom_badge_text: studioLocale === "hi" ? "विशेष" : "Atelier Pick",
            product: card,
          },
        ];

    setSections((prev) =>
      prev.map((sec) =>
        sec.id === activeSection.id ? { ...sec, items: nextItems } : sec
      )
    );
  };

  const currentTabPermission: StudioPublishPermission =
    activeTab === "product"
      ? "catalog:publish"
      : activeTab === "banner"
        ? "banners:publish"
        : activeTab === "site"
          ? "site:manage"
          : "homepage:publish";
  const canPublishCurrent = canPublishDirectly(staff, currentTabPermission);
  const canPublishPrice = canPublishDirectly(staff, "pricing:publish");

  return (
    <div className="flex flex-1 flex-col gap-6">
      <div
        data-testid="studio-action-bar"
        className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border-hairline bg-surface-elevated p-4 shadow-card-hover"
      >
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              ["product", "Product Studio"],
              ["banner", "Hero & Banners"],
              ["homepage", "Front-Page Merchandiser"],
              ["site", "Site Manager"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setActiveTab(key)}
              data-testid={`studio-tab-${key}`}
              className={`min-h-11 rounded-sm px-3.5 text-xs font-semibold transition-colors ${
                activeTab === key
                  ? "bg-brand-anchor text-ink-inverse"
                  : "border border-border-hairline bg-surface-card text-ink-heading hover:border-brand-teal"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-sm border border-border-hairline bg-surface-card p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setViewport("mobile")}
              data-testid="studio-viewport-mobile"
              className={`min-h-11 rounded-sm px-3 font-semibold ${
                viewport === "mobile"
                  ? "bg-brand-anchor text-ink-inverse"
                  : "text-ink-body"
              }`}
            >
              Mobile 360px
            </button>
            <button
              type="button"
              onClick={() => setViewport("desktop")}
              data-testid="studio-viewport-desktop"
              className={`min-h-11 rounded-sm px-3 font-semibold ${
                viewport === "desktop"
                  ? "bg-brand-anchor text-ink-inverse"
                  : "text-ink-body"
              }`}
            >
              Desktop 1280px
            </button>
          </div>

          <div className="inline-flex rounded-sm border border-border-hairline bg-surface-card p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setStudioLocale("en")}
              data-testid="studio-locale-en"
              className={`min-h-11 rounded-sm px-3 font-semibold ${
                studioLocale === "en"
                  ? "bg-brand-anchor text-ink-inverse"
                  : "text-ink-body"
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => setStudioLocale("hi")}
              data-testid="studio-locale-hi"
              className={`min-h-11 rounded-sm px-3 font-semibold ${
                studioLocale === "hi"
                  ? "bg-brand-anchor text-ink-inverse"
                  : "text-ink-body"
              }`}
            >
              हिन्दी
            </button>
          </div>

          {activeTab === "product" && draftProduct && (
            <button
              type="button"
              disabled={submitting}
              onClick={() => {
                const normalizedSlug = normalizeProductSlug(
                  draftProduct.slug || draftProduct.title
                );
                const normalizedProduct: ProductDetailDTO = {
                  ...draftProduct,
                  slug: normalizedSlug,
                };
                setDraftProduct(normalizedProduct);
                setSelectedSlug(normalizedSlug);
                void runStudioPublish({
                  permission: "catalog:publish",
                  entityType: "PRODUCT",
                  entityId: normalizedProduct.id,
                  title: `${normalizedProduct.style_code}: ${normalizedProduct.title}`,
                  payload: { product: normalizedProduct },
                });
              }}
              data-testid="studio-primary-catalog-cta"
              className={`min-h-11 rounded-sm px-4 text-xs font-semibold text-ink-inverse ${
                canPublishCurrent
                  ? "bg-cta-primary hover:bg-cta-hover"
                  : "bg-brand-teal-link hover:bg-brand-teal-link-hover"
              }`}
            >
              {canPublishCurrent ? "Publish Live" : "Submit Proposal to Owner"}
            </button>
          )}

          {activeTab === "banner" && draftBanner && (
            <button
              type="button"
              disabled={submitting}
              onClick={() =>
                void runStudioPublish({
                  permission: "banners:publish",
                  entityType: "BANNER",
                  entityId: draftBanner.id,
                  title: `Banner (${draftBanner.placement}): ${draftBanner.title}`,
                  payload: { banner: draftBanner },
                })
              }
              data-testid="studio-primary-banner-cta"
              className={`min-h-11 rounded-sm px-4 text-xs font-semibold text-ink-inverse ${
                canPublishCurrent
                  ? "bg-cta-primary hover:bg-cta-hover"
                  : "bg-brand-teal-link hover:bg-brand-teal-link-hover"
              }`}
            >
              {canPublishCurrent ? "Publish Live" : "Submit Proposal to Owner"}
            </button>
          )}

          {activeTab === "homepage" && (
            <button
              type="button"
              disabled={submitting}
              onClick={() =>
                void runStudioPublish({
                  permission: "homepage:publish",
                  entityType: "HOMEPAGE_SECTION",
                  entityId: activeSection?.id ?? null,
                  title: `Front-Page Layout (${studioLocale.toUpperCase()})`,
                  payload: { sections },
                })
              }
              data-testid="studio-primary-homepage-cta"
              className={`min-h-11 rounded-sm px-4 text-xs font-semibold text-ink-inverse ${
                canPublishCurrent
                  ? "bg-cta-primary hover:bg-cta-hover"
                  : "bg-brand-teal-link hover:bg-brand-teal-link-hover"
              }`}
            >
              {canPublishCurrent ? "Publish Live" : "Submit Proposal to Owner"}
            </button>
          )}
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          data-testid="studio-feedback-banner"
          className="rounded-sm border border-semantic-success/30 bg-semantic-success-bg px-4 py-3 text-xs font-semibold text-semantic-success"
        >
          {feedback}
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="rounded-sm border border-semantic-error/30 bg-semantic-error-bg px-4 py-3 text-xs font-semibold text-semantic-error"
        >
          {errorMsg}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left Editor Controls */}
        <section className="space-y-5 rounded-md border border-border-hairline bg-surface-elevated p-5 lg:col-span-5">
          {activeTab === "product" && draftProduct && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setStudioStatusTab("ACTIVE")}
                  className={`min-h-9 rounded-full px-3 text-xs font-semibold ${
                    studioStatusTab === "ACTIVE"
                      ? "bg-brand-anchor text-ink-inverse"
                      : "border border-border-hairline bg-surface-card text-ink-heading"
                  }`}
                >
                  Active ({catalogProducts.filter((p) => p.status !== "ARCHIVED").length})
                </button>
                <button
                  type="button"
                  onClick={() => setStudioStatusTab("ARCHIVED")}
                  className={`min-h-9 rounded-full px-3 text-xs font-semibold ${
                    studioStatusTab === "ARCHIVED"
                      ? "bg-brand-anchor text-ink-inverse"
                      : "border border-border-hairline bg-surface-card text-ink-heading"
                  }`}
                >
                  Archived ({catalogProducts.filter((p) => p.status === "ARCHIVED").length})
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <select
                  value={selectedSlug}
                  onChange={(e) => void handleSelectProductSlug(e.target.value)}
                  aria-label="Select product to edit"
                  data-testid="studio-product-select"
                  className="min-h-11 flex-1 rounded-full border border-border-input bg-surface-elevated px-3 text-xs font-semibold"
                >
                  {catalogProducts
                    .filter((p) =>
                      studioStatusTab === "ARCHIVED"
                        ? p.status === "ARCHIVED"
                        : p.status !== "ARCHIVED"
                    )
                    .map((p) => (
                      <option key={p.id} value={p.slug}>
                        {p.style_code} — {p.title}
                      </option>
                    ))}
                </select>
                <button
                  type="button"
                  onClick={handleNewProduct}
                  data-testid="studio-new-product-btn"
                  className="min-h-11 rounded-full border border-brand-anchor px-3.5 text-xs font-semibold text-brand-anchor hover:bg-brand-teal-tint"
                >
                  + New Product
                </button>
                {draftProduct.status === "ARCHIVED" ? (
                  <button
                    type="button"
                    data-testid="studio-restore-product-btn"
                    onClick={async () => {
                      const res = await getApiClient().admin.restoreProduct(
                        draftProduct.id
                      );
                      setFeedback(
                        res.mode === "RESTORED"
                          ? `Restored ${draftProduct.style_code} live.`
                          : `Submitted restore request for ${draftProduct.style_code}.`
                      );
                      await loadWorkspaceData(studioLocale);
                    }}
                    className="min-h-11 rounded-full bg-brand-anchor px-3.5 text-xs font-semibold text-ink-inverse"
                  >
                    Restore Live
                  </button>
                ) : (
                  <button
                    type="button"
                    data-testid="studio-remove-product-btn"
                    onClick={async () => {
                      const ref = await getApiClient().admin.isProductReferenced(
                        draftProduct.id
                      );
                      setRemoveTarget({
                        products: [draftProduct],
                        referenced: ref.referenced,
                        orderCount: ref.orderCount,
                        returnCount: ref.returnCount,
                      });
                    }}
                    className="min-h-11 rounded-full border border-semantic-error/40 bg-semantic-error-bg px-3.5 text-xs font-semibold text-semantic-error"
                  >
                    Remove
                  </button>
                )}
              </div>

              {availableCategories.length > 0 && (
                <label className="block space-y-1 text-xs">
                  <span className="font-semibold text-ink-heading">
                    Storefront Category (10 Categories)
                  </span>
                  <select
                    value={draftProduct.category_slug}
                    onChange={(e) => {
                      setHasUnsavedChanges(true);
                      setDraftProduct({
                        ...draftProduct,
                        category_slug: e.target.value,
                      });
                    }}
                    className="min-h-11 w-full rounded-full border border-border-input bg-surface-elevated px-3 text-xs font-semibold"
                  >
                    {availableCategories.map((cat) => (
                      <option key={cat.slug} value={cat.slug}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              <div className="inline-flex rounded-sm border border-border-hairline bg-surface-card p-1 text-xs">
                <button
                  type="button"
                  onClick={() => setPreviewKind("card")}
                  data-testid="studio-preview-card-mode"
                  className={`min-h-11 rounded-sm px-3 font-semibold ${
                    previewKind === "card"
                      ? "bg-brand-anchor text-ink-inverse"
                      : "text-ink-body"
                  }`}
                >
                  PLP Card
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewKind("pdp")}
                  data-testid="studio-preview-pdp-mode"
                  className={`min-h-11 rounded-sm px-3 font-semibold ${
                    previewKind === "pdp"
                      ? "bg-brand-anchor text-ink-inverse"
                      : "text-ink-body"
                  }`}
                >
                  Full PDP
                </button>
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-ink-heading">
                  Title ({studioLocale.toUpperCase()})
                </span>
                <input
                  type="text"
                  value={studioLocale === "hi" && hiTitleDraft ? hiTitleDraft : draftProduct.title}
                  onChange={(e) => {
                    if (studioLocale === "hi") setHiTitleDraft(e.target.value);
                    else setDraftProduct({ ...draftProduct, title: e.target.value });
                  }}
                  data-testid="studio-product-title-input"
                  className="min-h-11 w-full rounded-sm border border-border-input px-3 text-xs"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-ink-heading">
                  Primary Textile ({draftProduct.components[0]?.component_role})
                </span>
                <input
                  type="text"
                  value={draftProduct.components[0]?.fabric_name ?? ""}
                  onChange={(e) => {
                    const next = [...draftProduct.components];
                    if (next[0]) {
                      next[0] = { ...next[0], fabric_name: e.target.value };
                      setDraftProduct({ ...draftProduct, components: next });
                    }
                  }}
                  className="min-h-11 w-full rounded-sm border border-border-input px-3 text-xs"
                />
              </label>

              {/* Inline Multi-Size Stock Matrix */}
              <div className="space-y-2 rounded-sm border border-border-hairline bg-surface-card p-3">
                <p className="text-xs font-semibold text-ink-heading">
                  Inline Multi-Size / Node Stock Matrix
                </p>
                <div className="space-y-1.5">
                  {draftProduct.variants.map((variant) => (
                    <div
                      key={variant.id}
                      className="flex items-center justify-between gap-2 text-xs"
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedVariantId(variant.id)}
                        className={`min-h-11 rounded-sm px-2 font-semibold ${
                          variant.id === activeVariant?.id
                            ? "bg-brand-anchor text-ink-inverse"
                            : "text-ink-heading hover:bg-surface-elevated"
                        }`}
                      >
                        {variant.size_code}
                      </button>
                      <input
                        type="number"
                        min={0}
                        value={variant.available_qty}
                        onChange={(e) => {
                          const qty = Math.max(0, Number(e.target.value) || 0);
                          setDraftProduct({
                            ...draftProduct,
                            variants: draftProduct.variants.map((v) =>
                              v.id === variant.id
                                ? {
                                    ...v,
                                    available_qty: qty,
                                    stock_status:
                                      qty <= 0
                                        ? "OUT_OF_STOCK"
                                        : qty <= 3
                                          ? "LOW_STOCK"
                                          : "IN_STOCK",
                                  }
                                : v
                            ),
                          });
                        }}
                        aria-label={`Available stock for ${variant.size_code}`}
                        data-testid={`studio-stock-input-${variant.size_code}`}
                        className="price-tabular min-h-11 w-20 rounded-sm border border-border-input bg-surface-elevated px-2 text-xs"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* MRP & Selling Price + GST 2.0 Pricing Cliff Alert */}
              {activeVariant && (
                <div className="space-y-3 rounded-sm border border-border-hairline bg-surface-card p-3.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-ink-heading">
                      Pricing ({activeVariant.sku_code})
                    </span>
                    <span className="price-tabular text-ink-muted">
                      30d Lowest:{" "}
                      {formatMinorCurrency(
                        activeVariant.prior_30d_lowest_price_paise,
                        "INR"
                      )}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <label className="space-y-1 text-xs">
                      <span className="text-ink-muted">MRP (₹)</span>
                      <input
                        type="number"
                        min={100}
                        value={Math.round(activeVariant.mrp_paise / 100)}
                        onChange={(e) => {
                          const mrpPaise = Math.max(
                            100,
                            Math.round(Number(e.target.value) || 0) * 100
                          );
                          setDraftProduct({
                            ...draftProduct,
                            variants: draftProduct.variants.map((v) =>
                              v.id === activeVariant.id
                                ? { ...v, mrp_paise: mrpPaise }
                                : v
                            ),
                          });
                        }}
                        className="price-tabular min-h-11 w-full rounded-sm border border-border-input bg-surface-elevated px-2 text-xs"
                      />
                    </label>
                    <label className="space-y-1 text-xs">
                      <span className="text-ink-muted">Selling Price (₹)</span>
                      <input
                        type="number"
                        min={100}
                        value={Math.round(activeVariant.selling_price_paise / 100)}
                        onChange={(e) => {
                          const spPaise = Math.max(
                            100,
                            Math.round(Number(e.target.value) || 0) * 100
                          );
                          setDraftProduct({
                            ...draftProduct,
                            variants: draftProduct.variants.map((v) =>
                              v.id === activeVariant.id
                                ? { ...v, selling_price_paise: spPaise }
                                : v
                            ),
                          });
                        }}
                        data-testid="studio-selling-price-input"
                        className="price-tabular min-h-11 w-full rounded-sm border border-border-input bg-surface-elevated px-2 text-xs"
                      />
                    </label>
                  </div>

                  {priceInvalid && (
                    <p
                      role="alert"
                      className="rounded-sm bg-semantic-error-bg px-2.5 py-2 text-xs font-semibold text-semantic-error"
                    >
                      Selling price must be &lt;= MRP.
                    </p>
                  )}

                  {gstCliffAlert && (
                    <div
                      role="alert"
                      data-testid="studio-gst-cliff-alert"
                      className="rounded-sm border border-semantic-warning-border bg-semantic-cliff-bg px-3 py-2 text-xs font-semibold text-semantic-warning-ink"
                    >
                      GST 2.0 Pricing Cliff Alert: Stitched prices between ₹2,626–₹2,950
                      trigger 18% GST from ₹1 and reduce net margin. Set &lt;= ₹2,625 or &gt;= ₹2,951.
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={submitting || priceInvalid}
                    onClick={() =>
                      void runStudioPublish({
                        permission: "pricing:publish",
                        entityType: "VARIANT_PRICE",
                        entityId: activeVariant.id,
                        title: `Price Update: ${activeVariant.sku_code} -> ${formatMinorCurrency(activeVariant.selling_price_paise, "INR")}`,
                        payload: {
                          sku_code: activeVariant.sku_code,
                          mrp_paise: activeVariant.mrp_paise,
                          selling_price_paise: activeVariant.selling_price_paise,
                        },
                      })
                    }
                    data-testid="studio-price-action-cta"
                    className={`min-h-11 w-full rounded-sm px-4 text-xs font-semibold text-ink-inverse disabled:opacity-50 ${
                      canPublishPrice
                        ? "bg-cta-primary hover:bg-cta-hover"
                        : "bg-brand-teal-link hover:bg-brand-teal-link-hover"
                    }`}
                  >
                    {canPublishPrice
                      ? "Publish Live Price"
                      : "Submit Price Proposal to Owner"}
                  </button>
                </div>
              )}

              {/* Inventory Media Picture Uploader & Reorder */}
              <ProductGalleryManager
                media={draftProduct.media}
                onChange={(mapped) => {
                  setDraftProduct({ ...draftProduct, media: mapped });
                }}
              />
              {canPublishCurrent && (
                <button
                  type="button"
                  data-testid="studio-save-gallery-btn"
                  onClick={async () => {
                    setFeedback(null);
                    setErrorMsg(null);
                    try {
                      const updated = await getApiClient().admin.updateProductGallery(
                        draftProduct.id,
                        draftProduct.media.map((m, idx) => ({
                          url: m.url,
                          alt_text: m.alt_text,
                          sort_order: idx + 1,
                          is_primary: idx === 0,
                        }))
                      );
                      setDraftProduct(updated);
                      setHasUnsavedChanges(false);
                      setFeedback(
                        "Product gallery images saved and live on Storefront PLP & PDP."
                      );
                    } catch (err) {
                      setErrorMsg(
                        err instanceof Error
                          ? err.message
                          : "Failed to save product gallery."
                      );
                    }
                  }}
                  className="min-h-11 w-full rounded-full bg-cta-primary px-4 text-xs font-semibold text-ink-inverse hover:bg-cta-hover"
                >
                  Save Gallery Live
                </button>
              )}
            </div>
          )}

          {activeTab === "banner" && draftBanner && (
            <div className="space-y-4">
              <label className="block space-y-1 text-xs">
                <span className="font-semibold text-ink-heading">
                  Select Existing Banner
                </span>
                <select
                  value={selectedBannerId}
                  onChange={(e) => {
                    const match = banners.find((b) => b.id === e.target.value);
                    if (match) {
                      setSelectedBannerId(match.id);
                      setDraftBanner(structuredClone(match));
                    }
                  }}
                  className="min-h-11 w-full rounded-sm border border-border-input px-3"
                >
                  {banners.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.placement} — {b.title.slice(0, 42)}
                    </option>
                  ))}
                </select>
              </label>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <label className="space-y-1">
                  <span className="font-semibold text-ink-heading">
                    Placement Slot
                  </span>
                  <select
                    value={draftBanner.placement}
                    onChange={(e) =>
                      setDraftBanner({
                        ...draftBanner,
                        placement: e.target.value as BannerPlacement,
                      })
                    }
                    className="min-h-11 w-full rounded-sm border border-border-input px-2"
                  >
                    <option value="ANNOUNCEMENT_RIBBON">ANNOUNCEMENT_RIBBON</option>
                    <option value="HOME_HERO">HOME_HERO</option>
                    <option value="HOME_EDITORIAL_MID">HOME_EDITORIAL_MID</option>
                    <option value="CATEGORY_HEADER">CATEGORY_HEADER</option>
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="font-semibold text-ink-heading">
                    CTA Style
                  </span>
                  <select
                    value={draftBanner.cta_style ?? "PRIMARY_POMEGRANITE"}
                    onChange={(e) =>
                      setDraftBanner({
                        ...draftBanner,
                        cta_style: e.target.value as BannerCtaStyle,
                      })
                    }
                    className="min-h-11 w-full rounded-sm border border-border-input px-2"
                  >
                    <option value="PRIMARY_POMEGRANITE">PRIMARY_POMEGRANITE</option>
                    <option value="ANCHOR_SLATE">ANCHOR_SLATE</option>
                    <option value="OUTLINE_IVORY">OUTLINE_IVORY</option>
                  </select>
                </label>
              </div>

              <label className="block space-y-1 text-xs">
                <span className="font-semibold text-ink-heading">Headline</span>
                <input
                  type="text"
                  value={draftBanner.title}
                  onChange={(e) =>
                    setDraftBanner({ ...draftBanner, title: e.target.value })
                  }
                  data-testid="studio-banner-headline-input"
                  className="min-h-11 w-full rounded-sm border border-border-input px-3"
                />
              </label>

              <label className="block space-y-1 text-xs">
                <span className="font-semibold text-ink-heading">CTA Label</span>
                <input
                  type="text"
                  value={draftBanner.cta_label ?? ""}
                  onChange={(e) =>
                    setDraftBanner({ ...draftBanner, cta_label: e.target.value })
                  }
                  className="min-h-11 w-full rounded-sm border border-border-input px-3"
                />
              </label>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <label className="space-y-1">
                  <span className="text-ink-muted">Starts At</span>
                  <input
                    type="date"
                    value={draftBanner.starts_at ?? "2026-12-15"}
                    onChange={(e) =>
                      setDraftBanner({ ...draftBanner, starts_at: e.target.value })
                    }
                    className="price-tabular min-h-11 w-full rounded-sm border border-border-input px-2"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-ink-muted">Ends At</span>
                  <input
                    type="date"
                    value={draftBanner.ends_at ?? "2027-01-31"}
                    onChange={(e) =>
                      setDraftBanner({ ...draftBanner, ends_at: e.target.value })
                    }
                    className="price-tabular min-h-11 w-full rounded-sm border border-border-input px-2"
                  />
                </label>
              </div>

              {/* Hero Picture Swapper */}
              <div className="space-y-3 rounded-2xl border border-border-hairline bg-surface-card p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-ink-heading">
                    Hero Studio Photo Swapper
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      setDraftBanner({
                        ...draftBanner,
                        media_url: "/images/hero-lineup.jpg",
                        mobile_media_url: null,
                        focal_point: "TOP",
                        headroom_crop_pct: 18,
                        edge_blend: true,
                      })
                    }
                    className="rounded-full border border-border-hairline bg-surface-elevated px-3 py-1 text-xs font-semibold text-brand-anchor"
                  >
                    Reset Default
                  </button>
                </div>

                <MediaDropzoneUploader
                  label="Upload Desktop Hero Photo"
                  role="HERO_DESKTOP"
                  onUploaded={(uploaded) => {
                    if (uploaded[0]) {
                      setDraftBanner({
                        ...draftBanner,
                        media_url: uploaded[0].url,
                      });
                    }
                  }}
                />

                <MediaDropzoneUploader
                  label="Upload Optional Mobile Hero Photo"
                  role="HERO_MOBILE"
                  onUploaded={(uploaded) => {
                    if (uploaded[0]) {
                      setDraftBanner({
                        ...draftBanner,
                        mobile_media_url: uploaded[0].url,
                      });
                    }
                  }}
                />
              </div>
            </div>
          )}

          {activeTab === "homepage" && (
            <div className="space-y-4">
              <p className="text-xs font-semibold text-ink-heading">
                Homepage Sections Order & Auto-Fill Rule
              </p>
              <div className="space-y-2">
                {sections.map((sec, idx) => (
                  <div
                    key={sec.id}
                    className="space-y-2 rounded-sm border border-border-hairline bg-surface-card p-3 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedSectionId(sec.id)}
                        className="font-semibold text-ink-heading hover:underline"
                      >
                        {sec.display_order}. {sec.title}
                      </button>
                      <div className="flex gap-1">
                        <button
                          type="button"
                          onClick={() => moveSectionOrder(idx, -1)}
                          className="min-h-11 min-w-11 rounded-sm border border-border-hairline bg-surface-elevated"
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          onClick={() => moveSectionOrder(idx, 1)}
                          className="min-h-11 min-w-11 rounded-sm border border-border-hairline bg-surface-elevated"
                        >
                          ↓
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="inline-flex min-h-11 items-center gap-2">
                        <input
                          type="checkbox"
                          checked={sec.is_active}
                          onChange={(e) =>
                            setSections((prev) =>
                              prev.map((s) =>
                                s.id === sec.id
                                  ? { ...s, is_active: e.target.checked }
                                  : s
                              )
                            )
                          }
                          className="h-4 w-4 accent-brand-anchor"
                        />
                        <span>Visible</span>
                      </label>

                      <select
                        value={sec.auto_fill_rule}
                        onChange={(e) =>
                          setSections((prev) =>
                            prev.map((s) =>
                              s.id === sec.id
                                ? {
                                    ...s,
                                    auto_fill_rule: e.target.value as
                                      | "MANUAL_ONLY"
                                      | "NEWEST"
                                      | "MOST_ENGAGED",
                                  }
                                : s
                            )
                          )
                        }
                        className="min-h-11 rounded-sm border border-border-input bg-surface-elevated px-2 text-xs"
                      >
                        <option value="MANUAL_ONLY">MANUAL_ONLY</option>
                        <option value="NEWEST">NEWEST</option>
                        <option value="MOST_ENGAGED">MOST_ENGAGED</option>
                      </select>
                    </div>
                  </div>
                ))}
              </div>

              {activeSection && (
                <div className="space-y-2 border-t border-border-hairline pt-3 text-xs">
                  <p className="font-semibold text-ink-heading">
                    Pin Products in {activeSection.title}
                  </p>
                  <div className="max-h-52 space-y-1.5 overflow-y-auto">
                    {allCatalogCards.map((card) => {
                      const pinned = activeSection.items.some(
                        (i) => i.product_id === card.id
                      );
                      return (
                        <button
                          key={card.id}
                          type="button"
                          onClick={() => togglePinProductInSection(card)}
                          className={`flex min-h-11 w-full items-center justify-between rounded-sm border px-3 text-left ${
                            pinned
                              ? "border-brand-teal bg-brand-teal-tint font-semibold text-brand-anchor"
                              : "border-border-hairline bg-surface-elevated text-ink-body"
                          }`}
                        >
                          <span className="truncate">{card.title}</span>
                          <span>{pinned ? "Pinned" : "+ Pin"}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === "site" && siteConfig && (
            <SiteManagerPanel
              staff={staff}
              config={siteConfig}
              onChange={(nextCfg) => {
                setHasUnsavedChanges(true);
                setSiteConfig(nextCfg);
              }}
              onSaved={(saved, message) => {
                setSiteConfig(saved);
                setHasUnsavedChanges(false);
                setFeedback(message);
                setErrorMsg(null);
              }}
              onError={(msg) => setErrorMsg(msg)}
            />
          )}
        </section>

        {/* Right Zero-Drift Sticky Preview Frame */}
        <section className="space-y-3 rounded-2xl border border-border-hairline bg-surface-card p-4 lg:sticky lg:top-20 lg:col-span-7 lg:self-start">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-hairline pb-3">
            <span
              data-testid="studio-preview-badge"
              className={`rounded-pill px-3 py-1 text-xs font-semibold tracking-wider uppercase ${
                hasUnsavedChanges
                  ? "bg-semantic-cliff-bg text-semantic-warning-ink"
                  : "bg-semantic-success-bg text-semantic-success"
              }`}
            >
              {hasUnsavedChanges
                ? "LIVE PREVIEW — UNSAVED CHANGES"
                : "LIVE PREVIEW — SYNCED"}{" "}
              ({viewport.toUpperCase()} • {studioLocale.toUpperCase()})
            </span>
            <span className="text-xs text-ink-muted">
              previewMode=true • Zero side effects
            </span>
          </div>

          <div
            data-testid="studio-preview-canvas"
            className={`rounded-md border border-border-hairline bg-canvas p-4 ${
              viewport === "mobile" ? "mx-auto max-w-sm" : "w-full"
            }`}
          >
            {activeTab === "product" &&
              previewKind === "card" &&
              previewCard && (
                <div className="mx-auto max-w-xs">
                  <ProductCardView
                    item={previewCard}
                    labels={getStudioCardLabels(studioLocale)}
                    previewMode
                  />
                </div>
              )}

            {activeTab === "product" &&
              previewKind === "pdp" &&
              draftProduct && (
                <ProductDetailView
                  product={
                    studioLocale === "hi" && hiTitleDraft
                      ? { ...draftProduct, title: hiTitleDraft }
                      : draftProduct
                  }
                  liveStockByVariant={liveStockByVariant}
                  locale={studioLocale}
                  previewMode
                  selectedVariantId={activeVariant?.id ?? ""}
                  onSelectVariant={setSelectedVariantId}
                  pincode="302001"
                  onPincodeChange={() => {}}
                  onCheckPincode={() => {}}
                  serviceability={null}
                  labels={getStudioPdpLabels(studioLocale)}
                />
              )}

            {activeTab === "banner" && draftBanner && (
              <div className="space-y-3">
                <div className="text-xs font-semibold text-brand-teal-link">
                  {viewport === "desktop"
                    ? "16:9 Desktop Crop Preview"
                    : "3:4 Mobile Crop Preview"}
                </div>
                <HeroBannerView banner={draftBanner} previewMode />
              </div>
            )}

            {activeTab === "homepage" && activeSection && (
              <HomepageSectionView
                section={activeSection}
                previewMode
                labels={{
                  viewAll: studioLocale === "hi" ? "सभी देखें" : "View All",
                  prevSlide: "Prev",
                  nextSlide: "Next",
                  cardLabels: getStudioCardLabels(studioLocale),
                }}
              />
            )}

            {activeTab === "site" && siteConfig && (
              <HeroBannerView
                banner={{
                  id: "preview-hero",
                  placement: "HOME_HERO",
                  locale: studioLocale,
                  overline:
                    studioLocale === "hi"
                      ? siteConfig.hero_eyebrow_hi
                      : siteConfig.hero_eyebrow_en,
                  title: [
                    studioLocale === "hi"
                      ? siteConfig.hero_headline_line1_hi
                      : siteConfig.hero_headline_line1_en,
                    studioLocale === "hi"
                      ? siteConfig.hero_headline_line2_hi
                      : siteConfig.hero_headline_line2_en,
                  ]
                    .filter(Boolean)
                    .join("\n"),
                  body:
                    studioLocale === "hi"
                      ? siteConfig.hero_subtitle_hi
                      : siteConfig.hero_subtitle_en,
                  cta_label:
                    studioLocale === "hi"
                      ? siteConfig.hero_cta_label_hi
                      : siteConfig.hero_cta_label_en,
                  cta_href: siteConfig.hero_cta_href,
                  media_url:
                    siteConfig.hero_desktop_url || "/images/hero-lineup.jpg",
                  mobile_media_url: siteConfig.hero_mobile_url ?? null,
                  focal_point: siteConfig.hero_focal_point,
                  headroom_crop_pct: siteConfig.hero_headroom_crop_pct,
                  edge_blend: siteConfig.hero_edge_blend,
                  is_active: true,
                  sort_order: 1,
                }}
                previewMode
              />
            )}
          </div>
        </section>
      </div>

      {/* Studio Governance Footer: Proposals + Audit + Price History */}
      <div className="grid gap-6 lg:grid-cols-3">
        <section className="rounded-md border border-border-hairline bg-surface-card p-5">
          <h2 className="font-display text-base font-semibold text-ink-heading">
            Proposals Queue ({proposals.length})
          </h2>
          <ul className="mt-3 space-y-2 text-xs">
            {proposals.slice(0, 5).map((p) => (
              <li
                key={p.id}
                className="rounded-sm border border-border-hairline bg-surface-elevated p-2.5"
              >
                <p className="font-semibold text-ink-heading">{p.title}</p>
                <p className="text-ink-muted">
                  {p.status} • {p.permission_required}
                </p>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-md border border-border-hairline bg-surface-card p-5">
          <h2 className="font-display text-base font-semibold text-ink-heading">
            Variant Price History ({priceHistory.length})
          </h2>
          <ul className="mt-3 space-y-2 text-xs">
            {priceHistory.slice(0, 5).map((ph) => (
              <li
                key={ph.id}
                className="rounded-sm border border-border-hairline bg-surface-elevated p-2.5"
              >
                <p className="price-tabular font-semibold text-ink-heading">
                  {ph.sku_code} → {formatMinorCurrency(ph.selling_price_paise, "INR")}
                </p>
                <p className="text-ink-muted">{ph.changed_by_name}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-md border border-border-hairline bg-surface-card p-5">
          <h2 className="font-display text-base font-semibold text-ink-heading">
            Recent Staff Audits ({auditLogs.length})
          </h2>
          <ul className="mt-3 space-y-2 text-xs">
            {auditLogs.slice(0, 5).map((log) => (
              <li
                key={log.id}
                className="rounded-sm border border-border-hairline bg-surface-elevated p-2.5"
              >
                <p className="font-mono font-semibold text-ink-heading">
                  {log.action}
                </p>
                <p className="text-ink-muted">
                  {log.staff_name} ({log.entity_type})
                </p>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <ConfirmRemoveProductModal
        open={Boolean(removeTarget)}
        products={removeTarget?.products ?? []}
        isReferenced={Boolean(removeTarget?.referenced)}
        orderCount={removeTarget?.orderCount ?? 0}
        returnCount={removeTarget?.returnCount ?? 0}
        canPublishDirect={canPublishCurrent}
        submitting={removeBusy}
        onClose={() => setRemoveTarget(null)}
        onArchive={async () => {
          if (!removeTarget?.products[0]) return;
          setRemoveBusy(true);
          try {
            const res = await getApiClient().admin.archiveProduct(
              removeTarget.products[0].id
            );
            setFeedback(
              res.mode === "ARCHIVED"
                ? `Archived ${removeTarget.products[0].style_code} — hidden from storefront.`
                : `Submitted archive request for ${removeTarget.products[0].style_code} to Owner approvals.`
            );
            setRemoveTarget(null);
            await loadWorkspaceData(studioLocale);
          } finally {
            setRemoveBusy(false);
          }
        }}
        onDeletePermanent={async () => {
          if (!removeTarget?.products[0]) return;
          setRemoveBusy(true);
          try {
            await getApiClient().admin.deleteProductPermanently(
              removeTarget.products[0].id
            );
            setFeedback(
              `Permanently deleted ${removeTarget.products[0].style_code}.`
            );
            setRemoveTarget(null);
            setDraftProduct(null);
            await loadWorkspaceData(studioLocale);
          } catch (err) {
            setErrorMsg(
              err instanceof Error ? err.message : "Delete failed."
            );
            setRemoveTarget(null);
          } finally {
            setRemoveBusy(false);
          }
        }}
      />
    </div>
  );
}
