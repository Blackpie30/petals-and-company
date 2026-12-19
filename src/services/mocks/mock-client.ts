import type {
  AdminInventoryRowDTO,
  BannerDTO,
  CartDTO,
  CartItemDTO,
  CheckoutSessionDTO,
  ConsentRecordDTO,
  CustomerAddressDTO,
  CustomerProfileDTO,
  DataPrincipalRequestDTO,
  ExcelImportJobDTO,
  HomepageSectionDTO,
  InventoryStreamEvent,
  MerchandisingProposalDTO,
  OrderDTO,
  OrphanMediaAssetDTO,
  OutboundMessageLogDTO,
  ProductCardDTO,
  ProductDetailDTO,
  QrCampaignDTO,
  ReturnDossierDTO,
  ReturnRequestDTO,
  ReturnValidationReviewDTO,
  SiteConfigDTO,
  StaffAuditLogDTO,
  StaffUserDTO,
  SupportConversationDTO,
  SupportToolAuditEntryDTO,
  UnifiedLoginResponseDTO,
  VariantPriceHistoryEntryDTO,
} from "@/contracts";
import {
  canPublishDirectly,
  evaluateStaffLoginAccess,
  sanitizeEmployeePermissions,
} from "@/lib/admin-rbac";
import { computeDiscountPct } from "@/lib/currency";
import { expandEthnicSearchTerms } from "@/lib/search-synonyms";
import { getSizeSortOrder, normalizeSizeCode, STANDARD_SIZES } from "@/lib/sizes";
import { normalizeProductSlug } from "@/lib/slug";
import {
  buildCartGstBreakdown,
  estimateInternationalDdpPreview,
  FINAL_SALE_PROMO_CODE,
  isPriceInGstCliff,
  SELLER_GSTIN_JAIPUR,
  SELLER_STATE_CODE_RAJASTHAN,
} from "@/lib/gst";
import { PetalsApiError } from "../api/http-client";
import type { PetalsApiClient } from "../api/types";
import {
  getSeedCategories,
  JAIPUR_NODE_ID,
  localizeProductDetail,
  SEED_PRODUCTS_EN,
  SEED_SERVICEABILITY,
} from "./fixtures/catalog.fixtures";
import {
  normalizeAndExpandProductVariants,
  STANDARD_EIGHT_SIZE_CHART,
} from "./fixtures/catalog-expander";
import {
  buildSeedHomepageSections,
  getDefaultSiteConfig,
  getSeedBanners,
} from "./fixtures/merchandising.fixtures";
import {
  RETURN_TC_DOC_ID,
  SEED_ADDRESSES,
  SEED_CONSENTS,
  SEED_CUSTOMER,
  SEED_ORDERS,
  SEED_QR_CAMPAIGNS,
  SEED_RETURN_DOSSIER,
  SEED_RETURNS,
  SEED_SUPPORT_PRESETS,
} from "./fixtures/customer-orders-returns.fixtures";
import {
  SEED_ADMIN_INVENTORY,
  SEED_EXCEL_IMPORT_JOB,
  SEED_MERCHANDISING_PROPOSALS,
  SEED_ORPHAN_MEDIA,
  SEED_OWNER_FINANCE_SUMMARY,
  SEED_STAFF_AUDIT_LOGS,
  SEED_STAFF_OWNER,
  SEED_STAFF_USERS,
  SEED_VARIANT_PRICE_HISTORY,
} from "./fixtures/admin.fixtures";

const MOCK_STOREFRONT_STORAGE_KEY = "petals_mock_storefront_v1";

interface PersistedMockStorefrontState {
  customer: CustomerProfileDTO | null;
  addresses: CustomerAddressDTO[];
  consents: ConsentRecordDTO[];
  dpdpRequests: DataPrincipalRequestDTO[];
  orders: OrderDTO[];
  returnsList: ReturnRequestDTO[];
  supportConversations: SupportConversationDTO[];
  returnReviews?: ReturnValidationReviewDTO[];
  outboundMessageLogs?: OutboundMessageLogDTO[];
  excelImportJobs?: ExcelImportJobDTO[];
  merchandisingProposals?: MerchandisingProposalDTO[];
  staffUsers?: StaffUserDTO[];
  bannersEn?: BannerDTO[];
  bannersHi?: BannerDTO[];
  homepageSectionsEn?: HomepageSectionDTO[];
  homepageSectionsHi?: HomepageSectionDTO[];
  siteConfig?: SiteConfigDTO;
  products?: ProductDetailDTO[];
  cartItems: CartItemDTO[];
  appliedCouponCode: string | null;
  appliedVoucherCode: string | null;
  voucherRedeemedPaise: number;
  storeCreditUsedPaise: number;
}

const LEGACY_CATEGORY_ALIASES: Record<string, string> = {
  "suit-sets": "3-pcs-kurti-set",
  "kurta-sets": "3-pcs-kurti-set",
  "unstitched-couture": "unstitched-suit-materials",
  kurtas: "daily-wear",
  "festive-wedding": "festive-party-wear",
  "craft-weaves": "2-pcs-kurti-set",
  "separates-dupattas": "festive-party-wear",
};

function slugifyCategoryToken(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[_\s]+/g, "-")
    .replace(/[^a-z0-9-\u0900-\u097f]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

function resolveCanonicalCategorySlug(
  raw: string | null | undefined,
  categories: ReadonlyArray<{
    id: string;
    slug: string;
    name_en?: string;
    name_hi?: string;
  }> = []
): string {
  if (!raw) return "";
  const trimmed = raw.trim();
  const lower = trimmed.toLowerCase();
  if (lower === "all") return "all";

  // Match directly against category id, slug, or translated names
  for (const cat of categories) {
    if (
      cat.id.toLowerCase() === lower ||
      cat.slug.toLowerCase() === lower ||
      (cat.name_en && cat.name_en.trim().toLowerCase() === lower) ||
      (cat.name_hi && cat.name_hi.trim().toLowerCase() === lower)
    ) {
      return cat.slug;
    }
  }

  const slugified = slugifyCategoryToken(trimmed);
  if (LEGACY_CATEGORY_ALIASES[slugified]) {
    return LEGACY_CATEGORY_ALIASES[slugified]!;
  }
  for (const cat of categories) {
    if (
      slugifyCategoryToken(cat.slug) === slugified ||
      (cat.name_en && slugifyCategoryToken(cat.name_en) === slugified) ||
      (cat.name_hi && slugifyCategoryToken(cat.name_hi) === slugified)
    ) {
      return cat.slug;
    }
  }
  return slugified;
}

function syncStaffSessionCookie(staff: StaffUserDTO | null) {
  if (typeof document === "undefined") return;
  if (!staff) {
    document.cookie =
      "petals_staff_session=; Path=/; Max-Age=0; SameSite=Lax";
    return;
  }
  document.cookie = `petals_staff_session=${encodeURIComponent(
    `${staff.role}:${staff.id}`
  )}; Path=/; SameSite=Lax`;
}

export function toProductCard(
  product: ProductDetailDTO,
  locale: "en" | "hi" = "en"
): ProductCardDTO {
  const defaultVariant = product.variants[0]!;
  const inStockSizes = product.variants
    .filter((v) => v.available_qty > 0)
    .map((v) => v.size_code);
  const lowStockVariant = product.variants.find(
    (v) => v.available_qty > 0 && v.available_qty <= 3
  );
  const kurta = product.components.find((c) => c.component_role === "KURTA");

  return {
    id: product.id,
    default_variant_id:
      product.variants.find((v) => v.available_qty > 0)?.id ??
      defaultVariant.id,
    style_code: product.style_code,
    slug: product.slug,
    title: product.title,
    subtitle: product.subtitle,
    category_slug: product.category_slug,
    construction_type: product.construction_type,
    set_type: product.set_type,
    country_of_origin_code: product.country_of_origin_code,
    color_family: defaultVariant.color_family,
    color_display_name: defaultVariant.color_display_name,
    kurta_fabric: kurta?.fabric_name ?? product.components[0]!.fabric_name,
    craft_tags: product.craft_tags,
    occasion_tags: product.occasion_tags,
    hero_image: product.media[0]!,
    selling_price_paise: defaultVariant.selling_price_paise,
    mrp_paise: defaultVariant.mrp_paise,
    prior_30d_lowest_price_paise: product.prior_30d_lowest_price_paise,
    discount_pct: computeDiscountPct(
      defaultVariant.mrp_paise,
      defaultVariant.selling_price_paise
    ),
    in_stock_sizes: [...inStockSizes].sort(
      (a, b) => getSizeSortOrder(a) - getSizeSortOrder(b)
    ),
    low_stock_label: lowStockVariant
      ? locale === "hi"
        ? `${lowStockVariant.size_code} में केवल ${lowStockVariant.available_qty} शेष`
        : `Only ${lowStockVariant.available_qty} left in ${lowStockVariant.size_code}`
      : null,
    is_featured: product.featured_carousel_slots.includes("NEW_ARRIVALS"),
    featured_carousel_slots: product.featured_carousel_slots,
    engagement_popularity_score:
      product.variants.reduce((sum, v) => sum + v.available_qty, 0) * 10 +
      (product.featured_carousel_slots.includes("NEW_ARRIVALS") ? 500 : 0) +
      product.variants.length * 25,
    status: product.status ?? "ACTIVE",
    published_at: product.published_at,
    created_at: product.created_at,
  };
}

function enrichOrderSlipDefaults(
  order: OrderDTO,
  defaultAddr: CustomerAddressDTO
): OrderDTO {
  const isCod = order.payment_mode === "COD";
  const isPartialCod = order.payment_mode === "PARTIAL_COD";
  return {
    ...order,
    seller_gstin: order.seller_gstin ?? SELLER_GSTIN_JAIPUR,
    place_of_supply_code: order.place_of_supply_code ?? defaultAddr.state_code,
    prepaid_paid_minor:
      order.prepaid_paid_minor ??
      (isCod ? 0 : isPartialCod ? Math.min(30000, order.grand_total_minor) : order.grand_total_minor),
    cod_collectible_minor:
      order.cod_collectible_minor ??
      (isCod ? order.grand_total_minor : isPartialCod ? Math.max(0, order.grand_total_minor - 30000) : 0),
    payment_method_detail:
      order.payment_method_detail ??
      (order.sales_channel === "POS"
        ? "POS"
        : isCod
          ? "COD"
          : isPartialCod
            ? "PARTIAL_COD"
            : "UPI_INTENT"),
    payment_verification_status:
      order.payment_verification_status ??
      (isCod ? "NOT_REQUIRED" : "VERIFIED"),
    shipping_recipient_name:
      order.shipping_recipient_name ?? defaultAddr.recipient_name,
    shipping_phone_e164: order.shipping_phone_e164 ?? defaultAddr.phone_e164,
    shipping_address_line_1:
      order.shipping_address_line_1 ?? defaultAddr.address_line_1,
    shipping_address_line_2:
      order.shipping_address_line_2 ?? defaultAddr.address_line_2 ?? null,
    shipping_landmark: order.shipping_landmark ?? defaultAddr.landmark ?? null,
    shipping_city: order.shipping_city ?? defaultAddr.city,
    shipping_state_name: order.shipping_state_name ?? defaultAddr.state_name,
    shipping_postal_code: order.shipping_postal_code ?? defaultAddr.postal_code,
    shipping_address_summary:
      order.shipping_address_summary ??
      `${defaultAddr.address_line_1}, ${defaultAddr.city}, ${defaultAddr.state_name} ${defaultAddr.postal_code}`,
  };
}

function mergeSiteConfigDefaults(parsedCfg: SiteConfigDTO): SiteConfigDTO {
  const defaultCfg = getDefaultSiteConfig();
  const existingCatSlugs = new Set(parsedCfg.categories.map((c) => c.slug));
  const missingCats = defaultCfg.categories.filter(
    (c) => !existingCatSlugs.has(c.slug)
  );
  return {
    ...defaultCfg,
    ...parsedCfg,
    upi_qr_image_url: parsedCfg.upi_qr_image_url ?? defaultCfg.upi_qr_image_url,
    upi_id: parsedCfg.upi_id ?? defaultCfg.upi_id,
    upi_payee_name: parsedCfg.upi_payee_name ?? defaultCfg.upi_payee_name,
    partial_cod_deposit_paise:
      parsedCfg.partial_cod_deposit_paise ??
      defaultCfg.partial_cod_deposit_paise,
    categories:
      missingCats.length > 0
        ? [
            ...parsedCfg.categories,
            ...missingCats.map((c, idx) => ({
              ...c,
              sort_order: parsedCfg.categories.length + idx + 1,
            })),
          ]
        : parsedCfg.categories,
  };
}

function migratePersistedProducts(
  persisted: ProductDetailDTO[],
  categories: ReadonlyArray<{
    id: string;
    slug: string;
    name_en?: string;
    name_hi?: string;
  }> = []
): ProductDetailDTO[] {
  const migratedPersisted: ProductDetailDTO[] = persisted.map((p, pIdx) => {
    const canonicalCat = p.category_slug
      ? resolveCanonicalCategorySlug(p.category_slug, categories)
      : p.category_slug;
    const withCanonicalCat =
      canonicalCat && canonicalCat !== p.category_slug
        ? { ...p, category_slug: canonicalCat }
        : p;
    const isUnstitched =
      withCanonicalCat.construction_type === "UNSTITCHED" ||
      withCanonicalCat.is_fabric_flat_5pct ||
      withCanonicalCat.size_chart?.size_system === "FREE_SIZE_UNSTITCHED";
    const needsEightSizeUpgrade =
      !isUnstitched &&
      (withCanonicalCat.size_chart?.chart_code !==
        STANDARD_EIGHT_SIZE_CHART.chart_code ||
        withCanonicalCat.variants.length < STANDARD_SIZES.length ||
        withCanonicalCat.variants.some(
          (v) => normalizeSizeCode(v.size_code) !== v.size_code
        ));

    if (needsEightSizeUpgrade) {
      return normalizeAndExpandProductVariants(withCanonicalCat, pIdx);
    }

    return {
      ...withCanonicalCat,
      status: withCanonicalCat.status ?? "ACTIVE",
      variants: withCanonicalCat.variants.map((v, vIdx) => ({
        ...v,
        size_code: normalizeSizeCode(v.size_code),
        size_sort_order: getSizeSortOrder(v.size_code) || vIdx + 1,
      })),
    };
  });
  const persistedIds = new Set(migratedPersisted.map((p) => p.id));
  const missingSeeds = structuredClone(SEED_PRODUCTS_EN).filter(
    (seed) => !persistedIds.has(seed.id)
  );
  return [...migratedPersisted, ...missingSeeds];
}

export function createMockApiClient(): PetalsApiClient {
  const products: ProductDetailDTO[] = structuredClone(SEED_PRODUCTS_EN);
  const inventoryRows: AdminInventoryRowDTO[] = structuredClone(
    SEED_ADMIN_INVENTORY
  );
  const orphanMedia: OrphanMediaAssetDTO[] = structuredClone(SEED_ORPHAN_MEDIA);
  let addresses: CustomerAddressDTO[] = structuredClone(SEED_ADDRESSES);
  let consents: ConsentRecordDTO[] = structuredClone(SEED_CONSENTS);
  let currentCustomer: CustomerProfileDTO | null = structuredClone(SEED_CUSTOMER);
  let orders: OrderDTO[] = structuredClone(SEED_ORDERS);
  const dpdpRequests: DataPrincipalRequestDTO[] = [];
  let returnsList: ReturnRequestDTO[] = structuredClone(SEED_RETURNS);
  const supportConversations: SupportConversationDTO[] = [];
  const returnReviews: ReturnValidationReviewDTO[] = [];
  const outboundMessageLogs: OutboundMessageLogDTO[] = [];
  const excelImportJobs: ExcelImportJobDTO[] = [structuredClone(SEED_EXCEL_IMPORT_JOB)];
  let bannersEn: BannerDTO[] = getSeedBanners("en");
  let bannersHi: BannerDTO[] = getSeedBanners("hi");
  let homepageSectionsEn: HomepageSectionDTO[] = buildSeedHomepageSections(
    "en",
    products.map((p) => toProductCard(p))
  );
  let homepageSectionsHi: HomepageSectionDTO[] = buildSeedHomepageSections(
    "hi",
    products.map((p) => toProductCard(localizeProductDetail(p, "hi"), "hi"))
  );
  const staffUsers: StaffUserDTO[] = structuredClone(SEED_STAFF_USERS);
  const staffAuditLogs: StaffAuditLogDTO[] = structuredClone(
    SEED_STAFF_AUDIT_LOGS
  );
  const variantPriceHistory: VariantPriceHistoryEntryDTO[] = structuredClone(
    SEED_VARIANT_PRICE_HISTORY
  );
  const merchandisingProposals: MerchandisingProposalDTO[] = structuredClone(
    SEED_MERCHANDISING_PROPOSALS
  );

  let currentStaffId: string | null =
    typeof window === "undefined" ? SEED_STAFF_OWNER.id : null;
  if (typeof window !== "undefined") {
    const stored = window.sessionStorage.getItem("petals_mock_staff_id");
    if (stored === "NONE") {
      currentStaffId = null;
      syncStaffSessionCookie(null);
    } else if (stored) {
      currentStaffId = stored;
      const found = staffUsers.find((s) => s.id === stored) ?? null;
      syncStaffSessionCookie(found);
    } else {
      syncStaffSessionCookie(null);
    }
  }

  function resolveCurrentStaff(): StaffUserDTO | null {
    if (!currentStaffId) return null;
    return staffUsers.find((s) => s.id === currentStaffId) ?? null;
  }

  function appendAuditLog(params: {
    staff: StaffUserDTO;
    action: string;
    entityType: string;
    entityId: string | null;
    beforeJson: Record<string, unknown> | null;
    afterJson: Record<string, unknown> | null;
  }): StaffAuditLogDTO {
    const entry: StaffAuditLogDTO = {
      id: staffAuditLogs.length + 1,
      staff_user_id: params.staff.id,
      staff_name: params.staff.full_name,
      staff_role: params.staff.role,
      action: params.action,
      entity_type: params.entityType,
      entity_id: params.entityId,
      before_json: params.beforeJson,
      after_json: params.afterJson,
      created_at: new Date().toISOString(),
    };
    staffAuditLogs.unshift(entry);
    return entry;
  }

  function appendPriceHistory(params: {
    staff: StaffUserDTO;
    variantId: string;
    skuCode: string;
    mrpPaise: number;
    sellingPricePaise: number;
  }): VariantPriceHistoryEntryDTO {
    const now = new Date().toISOString();
    for (const prev of variantPriceHistory) {
      if (prev.variant_id === params.variantId && prev.effective_to === null) {
        prev.effective_to = now;
      }
    }
    const next: VariantPriceHistoryEntryDTO = {
      id: variantPriceHistory.length + 1,
      variant_id: params.variantId,
      sku_code: params.skuCode,
      mrp_paise: params.mrpPaise,
      selling_price_paise: params.sellingPricePaise,
      changed_by_staff_id: params.staff.id,
      changed_by_name: params.staff.full_name,
      effective_from: now,
      effective_to: null,
    };
    variantPriceHistory.unshift(next);
    return next;
  }

  const inventoryListeners = new Map<
    string,
    Set<(event: InventoryStreamEvent) => void>
  >();

  let cartItems: CartItemDTO[] = [
    {
      id: "14141414-1414-4141-8141-141414141001",
      variant_id: products[0]!.variants[1]!.id,
      product_id: products[0]!.id,
      slug: products[0]!.slug,
      title: products[0]!.title,
      sku_code: products[0]!.variants[1]!.sku_code,
      color_display_name: products[0]!.variants[1]!.color_display_name,
      size_code: products[0]!.variants[1]!.size_code,
      hsn_code: products[0]!.hsn_code,
      is_fabric_flat_5pct: products[0]!.is_fabric_flat_5pct,
      is_handicraft_shawl_5pct: products[0]!.is_handicraft_shawl_5pct,
      image_url: products[0]!.media[0]!.url,
      qty: 1,
      unit_mrp_paise: products[0]!.variants[1]!.mrp_paise,
      unit_selling_price_paise: products[0]!.variants[1]!.selling_price_paise,
      available_qty: products[0]!.variants[1]!.available_qty,
    },
  ];
  let appliedCouponCode: string | null = null;
  let voucherRedeemedPaise = 0;
  let appliedVoucherCode: string | null = null;
  let storeCreditUsedPaise = 0;
  let lastCheckoutSession: CheckoutSessionDTO | null = null;
  let siteConfig: SiteConfigDTO = getDefaultSiteConfig();

  if (typeof window !== "undefined") {
    try {
      const raw = window.localStorage.getItem(MOCK_STOREFRONT_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PersistedMockStorefrontState>;
        if (parsed.customer !== undefined) currentCustomer = parsed.customer;
        if (Array.isArray(parsed.addresses)) addresses = parsed.addresses;
        if (Array.isArray(parsed.consents)) consents = parsed.consents;
        if (Array.isArray(parsed.dpdpRequests)) {
          dpdpRequests.splice(0, dpdpRequests.length, ...parsed.dpdpRequests);
        }
        if (Array.isArray(parsed.orders)) {
          const persistedIds = new Set(parsed.orders.map((o) => o.id));
          const missingSeeds = structuredClone(SEED_ORDERS).filter(
            (seed) => !persistedIds.has(seed.id)
          );
          orders = [...parsed.orders, ...missingSeeds];
        }
        if (Array.isArray(parsed.returnsList)) {
          const persistedRmaIds = new Set(parsed.returnsList.map((r) => r.id));
          const missingRmas = structuredClone(SEED_RETURNS).filter(
            (seed) => !persistedRmaIds.has(seed.id)
          );
          returnsList = [...parsed.returnsList, ...missingRmas];
        }
        if (Array.isArray(parsed.supportConversations)) {
          supportConversations.splice(
            0,
            supportConversations.length,
            ...parsed.supportConversations
          );
        }
        if (Array.isArray(parsed.returnReviews)) {
          returnReviews.splice(0, returnReviews.length, ...parsed.returnReviews);
        }
        if (Array.isArray(parsed.outboundMessageLogs)) {
          outboundMessageLogs.splice(
            0,
            outboundMessageLogs.length,
            ...parsed.outboundMessageLogs
          );
        }
        if (Array.isArray(parsed.excelImportJobs) && parsed.excelImportJobs.length > 0) {
          excelImportJobs.splice(
            0,
            excelImportJobs.length,
            ...parsed.excelImportJobs
          );
        }
        if (Array.isArray(parsed.merchandisingProposals)) {
          merchandisingProposals.splice(
            0,
            merchandisingProposals.length,
            ...parsed.merchandisingProposals
          );
        }
        if (Array.isArray(parsed.staffUsers)) {
          const persistedStaffMap = new Map(
            parsed.staffUsers.map((s) => [s.id, s])
          );
          for (let i = 0; i < staffUsers.length; i++) {
            const match = persistedStaffMap.get(staffUsers[i]!.id);
            if (match) staffUsers[i] = match;
          }
        }
        if (Array.isArray(parsed.bannersEn)) bannersEn = parsed.bannersEn;
        if (Array.isArray(parsed.bannersHi)) bannersHi = parsed.bannersHi;
        if (Array.isArray(parsed.homepageSectionsEn)) {
          homepageSectionsEn = parsed.homepageSectionsEn;
        }
        if (Array.isArray(parsed.homepageSectionsHi)) {
          homepageSectionsHi = parsed.homepageSectionsHi;
        }
        if (parsed.siteConfig) {
          siteConfig = mergeSiteConfigDefaults(parsed.siteConfig);
        }
        if (Array.isArray(parsed.products) && parsed.products.length > 0) {
          // Preserve custom products & uploaded images while migrating legacy size codes,
          // normalizing category slugs, expanding stitched variants to all 8 sizes,
          // and merging any new seed products across all 10 categories.
          const migrated = migratePersistedProducts(
            parsed.products,
            siteConfig.categories
          );
          products.splice(0, products.length, ...migrated);
        }
        if (Array.isArray(parsed.cartItems)) cartItems = parsed.cartItems;
        if (parsed.appliedCouponCode !== undefined) {
          appliedCouponCode = parsed.appliedCouponCode;
        }
        if (parsed.appliedVoucherCode !== undefined) {
          appliedVoucherCode = parsed.appliedVoucherCode;
        }
        if (typeof parsed.voucherRedeemedPaise === "number") {
          voucherRedeemedPaise = parsed.voucherRedeemedPaise;
        }
        if (typeof parsed.storeCreditUsedPaise === "number") {
          storeCreditUsedPaise = parsed.storeCreditUsedPaise;
        }
      }
    } catch {
      // Ignore malformed storage snapshot
    }
  }

  // Date-proof active 7-day return windows at mock runtime (outside static RSC render),
  // leaving PNC-2612-004510 permanently expired (2026-11-01).
  const activeDeliveredAtIso = new Date(
    Date.now() - 2 * 24 * 60 * 60 * 1000
  ).toISOString();
  const activeWindowEndsAtIso = new Date(
    Date.now() + 5 * 24 * 60 * 60 * 1000
  ).toISOString();
  for (const order of orders) {
    if (order.order_number === "PNC-2612-004510") continue;
    for (const item of order.items) {
      if (item.delivered_at) {
        item.delivered_at = activeDeliveredAtIso;
        item.return_window_ends_at = activeWindowEndsAtIso;
      }
    }
  }

  function persistState() {
    if (typeof window === "undefined") return;
    try {
      const snapshot: PersistedMockStorefrontState = {
        customer: currentCustomer,
        addresses,
        consents,
        dpdpRequests,
        orders,
        returnsList,
        supportConversations,
        returnReviews,
        outboundMessageLogs,
        excelImportJobs,
        merchandisingProposals,
        staffUsers,
        bannersEn,
        bannersHi,
        homepageSectionsEn,
        homepageSectionsHi,
        siteConfig,
        products,
        cartItems,
        appliedCouponCode,
        appliedVoucherCode,
        voucherRedeemedPaise,
        storeCreditUsedPaise,
      };
      window.localStorage.setItem(
        MOCK_STOREFRONT_STORAGE_KEY,
        JSON.stringify(snapshot)
      );
    } catch {
      // Ignore quota errors
    }
  }

  function syncProductsFromStorage() {
    if (typeof window === "undefined") return;
    try {
      const raw = window.localStorage.getItem(MOCK_STOREFRONT_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<PersistedMockStorefrontState>;
      if (parsed.siteConfig) {
        siteConfig = mergeSiteConfigDefaults(parsed.siteConfig);
      }
      if (Array.isArray(parsed.products) && parsed.products.length > 0) {
        const migrated = migratePersistedProducts(
          parsed.products,
          siteConfig.categories
        );
        products.splice(0, products.length, ...migrated);
      }
      if (Array.isArray(parsed.homepageSectionsEn)) {
        homepageSectionsEn = parsed.homepageSectionsEn;
      }
      if (Array.isArray(parsed.homepageSectionsHi)) {
        homepageSectionsHi = parsed.homepageSectionsHi;
      }
    } catch {
      // Ignore malformed storage snapshot
    }
  }

  function rebuildHomepageSections() {
    const activeProducts = products.filter((p) => p.status !== "ARCHIVED");
    homepageSectionsEn = buildSeedHomepageSections(
      "en",
      activeProducts.map((p) => toProductCard(p))
    );
    homepageSectionsHi = buildSeedHomepageSections(
      "hi",
      activeProducts.map((p) =>
        toProductCard(localizeProductDetail(p, "hi"), "hi")
      )
    );
  }

  function buildCart(placeOfSupplyCode = SELLER_STATE_CODE_RAJASTHAN): CartDTO {
    const gstBreakdown = buildCartGstBreakdown({
      items: cartItems,
      couponCode: appliedCouponCode,
      voucherRedeemedPaise,
      storeCreditUsedPaise,
      placeOfSupplyCode,
      sellerStateCode: SELLER_STATE_CODE_RAJASTHAN,
    });
    const preCouponTotal = cartItems.reduce(
      (sum, item) => sum + item.unit_selling_price_paise * item.qty,
      0
    );
    const postCouponTotal = gstBreakdown.items.reduce(
      (sum, item) => sum + item.unit_sale_incl_paise * item.qty,
      0
    );

    return {
      id: "15151515-1515-4151-8151-151515151001",
      currency_code: "INR",
      applied_coupon_code: appliedCouponCode,
      coupon_discount_paise: Math.max(0, preCouponTotal - postCouponTotal),
      return_waived_by_promo: appliedCouponCode === FINAL_SALE_PROMO_CODE,
      applied_gift_voucher_code: appliedVoucherCode,
      voucher_redeemed_paise: voucherRedeemedPaise,
      store_credit_used_paise: gstBreakdown.store_credit_used_paise,
      items: cartItems,
      gst_breakdown: gstBreakdown,
    };
  }

  function emitInventoryUpdate(event: InventoryStreamEvent) {
    const listeners = inventoryListeners.get(event.product_id);
    if (!listeners) return;
    for (const cb of listeners) {
      cb(event);
    }
  }

  return {
    catalog: {
      getCategories: async (locale) => {
        if (siteConfig.categories.length > 0) {
          return siteConfig.categories
            .filter((c) => c.is_visible)
            .sort((a, b) => a.sort_order - b.sort_order)
            .map((c) => ({
              id: c.id,
              slug: c.slug,
              name: locale === "hi" ? c.name_hi : c.name_en,
              piece_badge:
                locale === "hi" ? c.piece_badge_hi : c.piece_badge_en,
              image_url: c.image_url ?? undefined,
              show_in_toggle_bar: true,
              show_in_footer: true,
              display_order: c.sort_order,
            }));
        }
        return getSeedCategories(locale);
      },
      getBanners: async (locale) =>
        structuredClone(locale === "hi" ? bannersHi : bannersEn),
      getHomepageSections: async (locale) => {
        syncProductsFromStorage();
        const archivedIds = new Set(
          products.filter((p) => p.status === "ARCHIVED").map((p) => p.id)
        );
        const list = structuredClone(
          locale === "hi" ? homepageSectionsHi : homepageSectionsEn
        ).map((sec) => ({
          ...sec,
          items: sec.items.filter((entry) => !archivedIds.has(entry.product_id)),
        }));
        if (locale === "hi") {
          for (const sec of list) {
            for (const entry of sec.items) {
              const lbl = entry.product.low_stock_label;
              if (lbl && lbl.startsWith("Only ")) {
                const match = /^Only (\d+) left in (.+)$/.exec(lbl);
                if (match) {
                  entry.product.low_stock_label = `${match[2]} में केवल ${match[1]} शेष`;
                }
              }
            }
          }
        }
        return list;
      },
      getSiteConfig: async () => structuredClone(siteConfig),

      searchCatalog: async (query) => {
        syncProductsFromStorage();
        const q = query.q?.trim().toLowerCase() ?? "";
        const normalizedCategory = query.category
          ? resolveCanonicalCategorySlug(query.category, siteConfig.categories)
          : undefined;

        const lowerSet = (arr?: string[]) =>
          arr && arr.length > 0
            ? new Set(arr.map((x) => x.trim().toLowerCase()))
            : null;

        const setTypeSet = lowerSet(query.set_type);
        const colorSet = lowerSet(query.color_families);
        const kurtaFabricSet = lowerSet(query.kurta_fabrics);
        const dupattaFabricSet = lowerSet(query.dupatta_fabrics);
        const craftSet = lowerSet(query.craft_tags);
        const occasionSet = lowerSet(query.occasion_tags);
        const silhouetteSet = lowerSet(query.silhouette_fits);
        const sizeSet =
          query.sizes && query.sizes.length > 0
            ? new Set(query.sizes.map((s) => normalizeSizeCode(s)))
            : null;
        const originTarget = query.country_of_origin?.trim().toLowerCase();

        type FacetGroup =
          | "category"
          | "set_type"
          | "sizes"
          | "color_families"
          | "kurta_fabrics"
          | "craft_tags"
          | "occasion_tags"
          | "countries_of_origin";

        function matchesQuery(
          p: ProductDetailDTO,
          ignoreFacet?: FacetGroup
        ): boolean {
          if (p.status === "ARCHIVED") {
            return false;
          }
          const defaultVariant = p.variants[0];
          if (!defaultVariant) return false;
          const kurta = p.components.find((c) => c.component_role === "KURTA");
          const dupatta = p.components.find(
            (c) => c.component_role === "DUPATTA"
          );
          const primaryComp = kurta ?? p.components[0];

          if (
            ignoreFacet !== "category" &&
            normalizedCategory &&
            normalizedCategory !== "all" &&
            resolveCanonicalCategorySlug(
              p.category_slug,
              siteConfig.categories
            ) !== normalizedCategory
          ) {
            return false;
          }
          if (
            query.construction_type &&
            p.construction_type !== query.construction_type
          ) {
            return false;
          }
          if (
            ignoreFacet !== "set_type" &&
            setTypeSet &&
            !setTypeSet.has(p.set_type.trim().toLowerCase())
          ) {
            return false;
          }
          if (
            ignoreFacet !== "countries_of_origin" &&
            originTarget &&
            p.country_of_origin_code.trim().toLowerCase() !== originTarget
          ) {
            return false;
          }
          if (
            ignoreFacet !== "color_families" &&
            colorSet &&
            !p.variants.some((v) =>
              colorSet.has(v.color_family.trim().toLowerCase())
            )
          ) {
            return false;
          }
          if (
            ignoreFacet !== "kurta_fabrics" &&
            kurtaFabricSet &&
            (!primaryComp ||
              !kurtaFabricSet.has(primaryComp.fabric_name.trim().toLowerCase()))
          ) {
            return false;
          }
          if (
            dupattaFabricSet &&
            (!dupatta ||
              !dupattaFabricSet.has(dupatta.fabric_name.trim().toLowerCase()))
          ) {
            return false;
          }
          if (
            ignoreFacet !== "craft_tags" &&
            craftSet &&
            !p.craft_tags.some((tag) => craftSet.has(tag.trim().toLowerCase()))
          ) {
            return false;
          }
          if (
            ignoreFacet !== "occasion_tags" &&
            occasionSet &&
            !p.occasion_tags.some((tag) =>
              occasionSet.has(tag.trim().toLowerCase())
            )
          ) {
            return false;
          }
          if (
            silhouetteSet &&
            (!primaryComp?.silhouette_fit ||
              !silhouetteSet.has(primaryComp.silhouette_fit.trim().toLowerCase()))
          ) {
            return false;
          }
          if (
            query.has_lining !== undefined &&
            primaryComp?.has_lining !== query.has_lining
          ) {
            return false;
          }
          if (
            query.min_price_paise !== undefined &&
            defaultVariant.selling_price_paise < query.min_price_paise
          ) {
            return false;
          }
          if (
            query.max_price_paise !== undefined &&
            defaultVariant.selling_price_paise > query.max_price_paise
          ) {
            return false;
          }
          if (
            query.in_stock_only &&
            !p.variants.some((v) => v.available_qty > 0)
          ) {
            return false;
          }
          if (
            ignoreFacet !== "sizes" &&
            sizeSet &&
            !p.variants.some(
              (v) =>
                v.available_qty > 0 && sizeSet.has(normalizeSizeCode(v.size_code))
            )
          ) {
            return false;
          }
          if (q.length > 0) {
            const expandedTerms = expandEthnicSearchTerms(q);
            const haystack = `${p.title} ${p.subtitle ?? ""} ${p.style_code} ${p.category_slug} ${p.construction_type} ${p.set_type} ${p.craft_tags.join(" ")} ${p.occasion_tags.join(" ")} ${p.components.map((c) => c.fabric_name).join(" ")}`.toLowerCase();
            if (!expandedTerms.some((term) => haystack.includes(term))) {
              return false;
            }
          }
          return true;
        }

        const filtered = products.filter((p) => matchesQuery(p));

        const cards = filtered.map((item) =>
          toProductCard(
            localizeProductDetail(item, query.locale ?? "en"),
            query.locale ?? "en"
          )
        );
        const sort = query.sort ?? "featured";
        if (sort === "price_asc") {
          cards.sort((a, b) => a.selling_price_paise - b.selling_price_paise);
        } else if (sort === "price_desc") {
          cards.sort((a, b) => b.selling_price_paise - a.selling_price_paise);
        } else if (sort === "discount_desc") {
          cards.sort((a, b) => b.discount_pct - a.discount_pct);
        } else if (sort === "popular") {
          cards.sort(
            (a, b) =>
              b.engagement_popularity_score - a.engagement_popularity_score
          );
        } else if (sort === "newest") {
          cards.sort((a, b) => {
            const ta = Date.parse(a.published_at ?? a.created_at ?? "2026-01-01");
            const tb = Date.parse(b.published_at ?? b.created_at ?? "2026-01-01");
            return tb - ta;
          });
        }

        function tallyFacets(
          facetGroup: FacetGroup,
          extractor: (p: ProductDetailDTO) => string[]
        ) {
          const map = new Map<string, number>();
          for (const item of products) {
            if (!matchesQuery(item, facetGroup)) {
              continue;
            }
            for (const key of new Set(extractor(item))) {
              if (!key) continue;
              map.set(key, (map.get(key) ?? 0) + 1);
            }
          }
          return Array.from(map.entries()).map(([value, count]) => ({
            value,
            label: value,
            count,
          }));
        }

        const page = query.page ?? 1;
        const perPage = query.per_page ?? 24;
        const paged = cards.slice((page - 1) * perPage, page * perPage);

        return {
          total: cards.length,
          page,
          per_page: perPage,
          items: paged,
          facets: {
            categories: tallyFacets("category", (p) => [
              resolveCanonicalCategorySlug(
                p.category_slug,
                siteConfig.categories
              ),
            ]),
            set_types: tallyFacets("set_type", (p) => [p.set_type]),
            sizes: tallyFacets("sizes", (p) =>
              p.variants
                .filter((v) => v.available_qty > 0)
                .map((v) => normalizeSizeCode(v.size_code))
            ),
            color_families: tallyFacets("color_families", (p) =>
              p.variants.map((v) => v.color_family)
            ),
            kurta_fabrics: tallyFacets("kurta_fabrics", (p) => [
              (
                p.components.find((c) => c.component_role === "KURTA") ??
                p.components[0]!
              ).fabric_name,
            ]),
            craft_tags: tallyFacets("craft_tags", (p) => p.craft_tags),
            occasion_tags: tallyFacets("occasion_tags", (p) => p.occasion_tags),
            countries_of_origin: tallyFacets("countries_of_origin", (p) => [
              p.country_of_origin_code,
            ]),
          },
        };
      },

      getProductBySlug: async (slug, locale) => {
        syncProductsFromStorage();
        let decoded = slug;
        try {
          decoded = decodeURIComponent(slug);
        } catch {
          // Use raw slug if malformed URI sequence
        }
        const normalizedTarget = decoded.trim().toLowerCase();
        const found = products.find(
          (p) => p.slug.trim().toLowerCase() === normalizedTarget
        );
        if (!found || found.status === "ARCHIVED") {
          return null;
        }
        return structuredClone(localizeProductDetail(found, locale));
      },

      getQrCampaign: async (shortCode): Promise<QrCampaignDTO | null> => {
        const normalized = shortCode.trim();
        const found = SEED_QR_CAMPAIGNS.find(
          (c) => c.short_code.toLowerCase() === normalized.toLowerCase()
        );
        return found ? structuredClone(found) : null;
      },
    },

    inventoryStream: {
      subscribe: (productId, onEvent) => {
        let listeners = inventoryListeners.get(productId);
        if (!listeners) {
          listeners = new Set();
          inventoryListeners.set(productId, listeners);
        }
        listeners.add(onEvent);
        return () => {
          listeners?.delete(onEvent);
        };
      },
    },

    serviceability: {
      checkPincode: async (pincode) => {
        if (!/^\d{6}$/.test(pincode)) {
          throw new PetalsApiError({
            status: 400,
            code: "INVALID_PINCODE",
            message: "Please enter a valid 6-digit Indian pincode.",
            correlationId: "mock-corr-pin",
          });
        }

        return (
          SEED_SERVICEABILITY[pincode] ?? {
            pincode,
            city: "Mumbai",
            state_name: "Maharashtra",
            state_code: "27",
            prepaid_serviceable: true,
            cod_serviceable: true,
            partial_cod_required: false,
            partial_cod_deposit_paise: 0,
            reverse_qc_available: true,
            hand_in_hand_exchange: false,
            edd_min_date: "2026-12-18",
            edd_max_date: "2026-12-20",
            preferred_forward_3pl: "DELHIVERY",
            bopis_stores: [],
          }
        );
      },
    },

    identity: {
      getCurrentCustomer: async () =>
        currentCustomer ? structuredClone(currentCustomer) : null,
      loginWithEmail: async (input) => {
        currentCustomer = {
          ...(currentCustomer ?? SEED_CUSTOMER),
          email: input.email,
          email_verified_at: new Date().toISOString(),
        };
        persistState();
        return {
          customer: structuredClone(currentCustomer),
          merged_cart_items_count: cartItems.length,
          merged_wishlist_count: 1,
        };
      },
      loginUnified: async (input): Promise<UnifiedLoginResponseDTO> => {
        const identifier = input.identifier.trim().toLowerCase();
        if (input.password.trim().length < 8) {
          throw new PetalsApiError({
            status: 401,
            code: "INVALID_CREDENTIALS",
            message: "Invalid username/email or password.",
            correlationId: "mock-unified-401",
          });
        }

        const matchedStaff = staffUsers.find((s) => {
          const emailLower = s.email.toLowerCase();
          const localPart = emailLower.split("@")[0] ?? "";
          const firstName = s.full_name.split(" ")[0]?.toLowerCase() ?? "";
          return (
            emailLower === identifier ||
            localPart === identifier ||
            firstName === identifier
          );
        });

        if (matchedStaff) {
          const access = evaluateStaffLoginAccess(matchedStaff);
          if (!access.allowed) {
            throw new PetalsApiError({
              status: 403,
              code: access.code ?? "STAFF_ACCESS_DENIED",
              message: access.message ?? "Account cannot sign in.",
              correlationId: "mock-unified-403",
            });
          }
          return {
            kind: "STAFF_MFA_REQUIRED",
            challenge_token: matchedStaff.id,
            masked_identifier: matchedStaff.email,
          };
        }

        if (identifier.endsWith("@petalsandcompany.in")) {
          throw new PetalsApiError({
            status: 401,
            code: "INVALID_CREDENTIALS",
            message: "Invalid staff credentials.",
            correlationId: "mock-unified-staff-401",
          });
        }

        const customerEmail = identifier.includes("@")
          ? identifier
          : `${identifier.replace(/[^a-z0-9._-]/g, "")}@example.in`;
        currentStaffId = null;
        if (typeof window !== "undefined") {
          window.sessionStorage.setItem("petals_mock_staff_id", "NONE");
        }
        syncStaffSessionCookie(null);

        currentCustomer = {
          ...(currentCustomer ?? SEED_CUSTOMER),
          email: customerEmail,
          email_verified_at: new Date().toISOString(),
        };
        persistState();
        return {
          kind: "CUSTOMER",
          session: {
            customer: structuredClone(currentCustomer),
            merged_cart_items_count: cartItems.length,
            merged_wishlist_count: 1,
          },
        };
      },
      completeUnifiedStaffMfa: async (input) => {
        if (!/^\d{6}$/.test(input.totp_code.trim())) {
          throw new PetalsApiError({
            status: 401,
            code: "INVALID_TOTP",
            message: "Enter a valid 6-digit authenticator code.",
            correlationId: "mock-mfa-401",
          });
        }
        const found = staffUsers.find((s) => s.id === input.challenge_token);
        if (!found) {
          throw new PetalsApiError({
            status: 401,
            code: "INVALID_MFA_CHALLENGE",
            message: "MFA session expired. Please sign in again.",
            correlationId: "mock-mfa-expired",
          });
        }
        const access = evaluateStaffLoginAccess(found);
        if (!access.allowed) {
          throw new PetalsApiError({
            status: 403,
            code: access.code ?? "STAFF_ACCESS_DENIED",
            message: access.message ?? "Staff account cannot sign in.",
            correlationId: "mock-mfa-403",
          });
        }
        currentStaffId = found.id;
        if (typeof window !== "undefined") {
          window.sessionStorage.setItem("petals_mock_staff_id", found.id);
        }
        syncStaffSessionCookie(found);
        return structuredClone(found);
      },
      registerWithEmail: async (input) => {
        currentCustomer = {
          ...(currentCustomer ?? SEED_CUSTOMER),
          full_name: input.full_name,
          email: input.email,
          email_verified_at: new Date().toISOString(),
          preferred_locale: input.preferred_locale,
        };
        persistState();
        return {
          customer: structuredClone(currentCustomer),
          merged_cart_items_count: cartItems.length,
          merged_wishlist_count: 1,
        };
      },
      updateProfile: async (input) => {
        const base = currentCustomer ?? structuredClone(SEED_CUSTOMER);
        currentCustomer = {
          ...base,
          ...(input.full_name !== undefined ? { full_name: input.full_name } : {}),
          ...(input.preferred_size_code !== undefined
            ? { preferred_size_code: input.preferred_size_code }
            : {}),
          ...(input.preferred_locale !== undefined
            ? { preferred_locale: input.preferred_locale }
            : {}),
        };
        persistState();
        return structuredClone(currentCustomer);
      },
      sendOtp: async () => ({
        request_id: "16161616-1616-4161-8161-161616161001",
        expires_in_sec: 300,
      }),
      verifyOtp: async () => {
        currentCustomer = {
          ...(currentCustomer ?? SEED_CUSTOMER),
          phone_verified_at: new Date().toISOString(),
        };
        persistState();
        return {
          customer: structuredClone(currentCustomer),
          merged_cart_items_count: cartItems.length,
          merged_wishlist_count: 1,
        };
      },
      logout: async () => {
        currentCustomer = null;
        persistState();
      },
      listAddresses: async () => structuredClone(addresses),
      createAddress: async (input) => {
        if (input.is_default_shipping) {
          for (const addr of addresses) addr.is_default_shipping = false;
        }
        if (input.is_default_billing) {
          for (const addr of addresses) addr.is_default_billing = false;
        }
        const created: CustomerAddressDTO = {
          ...input,
          id: crypto.randomUUID(),
          customer_id: currentCustomer?.id ?? SEED_CUSTOMER.id,
        };
        addresses.push(created);
        persistState();
        return structuredClone(created);
      },
      updateAddress: async (addressId, input) => {
        const idx = addresses.findIndex((a) => a.id === addressId);
        if (idx < 0) {
          throw new PetalsApiError({
            status: 404,
            code: "ADDRESS_NOT_FOUND",
            message: "Address not found.",
            correlationId: "mock-addr-404",
          });
        }
        if (input.is_default_shipping) {
          for (const addr of addresses) addr.is_default_shipping = false;
        }
        if (input.is_default_billing) {
          for (const addr of addresses) addr.is_default_billing = false;
        }
        addresses[idx] = { ...addresses[idx]!, ...input };
        persistState();
        return structuredClone(addresses[idx]!);
      },
      deleteAddress: async (addressId) => {
        const idx = addresses.findIndex((a) => a.id === addressId);
        if (idx >= 0) {
          addresses.splice(idx, 1);
          persistState();
        }
      },
      listConsents: async () => structuredClone(consents),
      updateConsents: async (input) => {
        const now = new Date().toISOString();
        for (const item of input.consents) {
          const existingIdx = consents.findIndex(
            (c) => c.purpose_code === item.purpose_code
          );
          const nextRecord: ConsentRecordDTO = {
            purpose_code: item.purpose_code,
            consent_given: item.consent_given,
            action_type: item.consent_given ? "GRANTED" : "WITHDRAWN",
            terms_version: "2026.12.1",
            recorded_at: now,
          };
          if (existingIdx >= 0) {
            consents[existingIdx] = nextRecord;
          } else {
            consents.push(nextRecord);
          }
        }
        persistState();
        return structuredClone(consents);
      },
      listDataPrincipalRequests: async () => structuredClone(dpdpRequests),
      submitDataPrincipalRequest: async (input) => {
        const now = new Date();
        const dueBy = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
        const created: DataPrincipalRequestDTO = {
          id: crypto.randomUUID(),
          customer_id: currentCustomer?.id ?? SEED_CUSTOMER.id,
          request_code: `DPDP-2612-${String(dpdpRequests.length + 101).padStart(4, "0")}`,
          request_type: input.request_type,
          details_md: input.details_md,
          status: "ACKNOWLEDGED",
          acknowledged_at: now.toISOString(),
          due_by_at: dueBy.toISOString(),
          created_at: now.toISOString(),
        };
        dpdpRequests.unshift(created);
        persistState();
        return structuredClone(created);
      },
    },

    cartCheckout: {
      getCart: async (placeOfSupplyCode = SELLER_STATE_CODE_RAJASTHAN) =>
        buildCart(placeOfSupplyCode),

      addItem: async (variantId, qty = 1) => {
        for (const product of products) {
          const variant = product.variants.find((v) => v.id === variantId);
          if (variant) {
            const existing = cartItems.find((i) => i.variant_id === variantId);
            if (existing) {
              existing.qty += qty;
            } else {
              cartItems.push({
                id: crypto.randomUUID(),
                variant_id: variant.id,
                product_id: product.id,
                slug: product.slug,
                title: product.title,
                sku_code: variant.sku_code,
                color_display_name: variant.color_display_name,
                size_code: variant.size_code,
                hsn_code: product.hsn_code,
                is_fabric_flat_5pct: product.is_fabric_flat_5pct,
                is_handicraft_shawl_5pct: product.is_handicraft_shawl_5pct,
                image_url: product.media[0]!.url,
                qty,
                unit_mrp_paise: variant.mrp_paise,
                unit_selling_price_paise: variant.selling_price_paise,
                available_qty: variant.available_qty,
              });
            }
            persistState();
            return buildCart();
          }
        }
        throw new PetalsApiError({
          status: 404,
          code: "VARIANT_NOT_FOUND",
          message: "Variant not found.",
          correlationId: "mock-var-404",
        });
      },

      updateItemQty: async (itemId, qty) => {
        if (qty <= 0) {
          cartItems = cartItems.filter((i) => i.id !== itemId);
        } else {
          const item = cartItems.find((i) => i.id === itemId);
          if (item) item.qty = qty;
        }
        persistState();
        return buildCart();
      },

      removeItem: async (itemId) => {
        cartItems = cartItems.filter((i) => i.id !== itemId);
        persistState();
        return buildCart();
      },

      applyTender: async (input) => {
        if (input.coupon_code !== undefined) {
          const normalized = input.coupon_code.trim().toUpperCase();
          if (
            normalized === FINAL_SALE_PROMO_CODE &&
            !input.accept_final_sale_waiver
          ) {
            throw new PetalsApiError({
              status: 422,
              code: "FINAL_SALE_WAIVER_REQUIRED",
              message:
                "Applying NORETURN5 waives standard 7-day return eligibility. Please confirm acceptance.",
              correlationId: "mock-coupon-waiver",
            });
          }
          appliedCouponCode = normalized.length > 0 ? normalized : null;
        }
        if (input.gift_voucher_code !== undefined) {
          const normalizedVoucher = input.gift_voucher_code.trim().toUpperCase();
          appliedVoucherCode = normalizedVoucher.length > 0 ? normalizedVoucher : null;
          voucherRedeemedPaise = appliedVoucherCode ? 200000 : 0;
        }
        if (input.use_store_credit !== undefined) {
          storeCreditUsedPaise = input.use_store_credit
            ? (currentCustomer?.store_credit_balance_paise ??
              SEED_CUSTOMER.store_credit_balance_paise)
            : 0;
        }
        persistState();
        return buildCart();
      },

      createCheckoutSession: async (input): Promise<CheckoutSessionDTO> => {
        const address = input.address_id
          ? addresses.find((a) => a.id === input.address_id)
          : undefined;
        const resolvedPin = input.pincode ?? address?.postal_code ?? "302001";
        const svc = SEED_SERVICEABILITY[resolvedPin];
        const stateCode =
          input.place_of_supply_code ??
          address?.state_code ??
          svc?.state_code ??
          SELLER_STATE_CODE_RAJASTHAN;
        const cart = buildCart(stateCode);
        const payablePaise = cart.gst_breakdown.payable_paise;
        const customerRtoCount = currentCustomer?.rto_count_lifetime ?? 0;

        let rtoRiskBand: "LOW" | "MEDIUM" | "HIGH" = "LOW";
        let rtoRiskScore = 16;
        if (customerRtoCount >= 3 || svc?.cod_serviceable === false) {
          rtoRiskBand = "HIGH";
          rtoRiskScore = 82;
        } else if (svc?.partial_cod_required || customerRtoCount === 2) {
          rtoRiskBand = "MEDIUM";
          rtoRiskScore = 48;
        }

        const codAllowed = rtoRiskBand === "LOW";
        const partialCodRequired = rtoRiskBand === "MEDIUM";
        const depositPaise = Math.min(
          Math.max(svc?.partial_cod_deposit_paise || 30000, 25000),
          50000,
          payablePaise
        );

        const ddp = estimateInternationalDdpPreview(
          payablePaise,
          input.currency_code
        );

        let paymentMode: CheckoutSessionDTO["payment_mode"] = "PREPAID";
        let prepaidPaidMinor = ddp.grandTotalMinor;
        let codCollectibleMinor = 0;

        if (payablePaise === 0 && cart.voucher_redeemed_paise > 0) {
          paymentMode = "GIFT_VOUCHER";
          prepaidPaidMinor = 0;
        } else if (
          input.currency_code === "INR" &&
          input.payment_preference === "COD" &&
          codAllowed
        ) {
          paymentMode = "COD";
          prepaidPaidMinor = 0;
          codCollectibleMinor = payablePaise;
        } else if (
          input.currency_code === "INR" &&
          input.payment_preference === "PARTIAL_COD" &&
          partialCodRequired
        ) {
          paymentMode = "PARTIAL_COD";
          prepaidPaidMinor = depositPaise;
          codCollectibleMinor = Math.max(0, payablePaise - depositPaise);
        } else if (
          cart.voucher_redeemed_paise > 0 ||
          cart.store_credit_used_paise > 0
        ) {
          paymentMode = "SPLIT";
        }

        const session: CheckoutSessionDTO = {
          checkout_session_id: crypto.randomUUID(),
          rto_risk_score: rtoRiskScore,
          rto_risk_band: rtoRiskBand,
          cod_allowed: codAllowed,
          partial_cod_required: partialCodRequired,
          payment_mode: paymentMode,
          prepaid_paid_minor: prepaidPaidMinor,
          cod_collectible_minor: codCollectibleMinor,
          duties_taxes_ddp_minor: ddp.ddpDutiesTaxesMinor,
          grand_total_minor: ddp.grandTotalMinor,
          currency_code: input.currency_code,
          reservation_expires_at: new Date(
            Date.now() + 10 * 60 * 1000
          ).toISOString(),
          gateway_intent: {
            orchestrator: "HYPERSWITCH",
            gateway: "RAZORPAY",
            upi_intent_uri:
              input.currency_code === "INR" &&
              (input.payment_preference === "UPI_INTENT" ||
                input.payment_preference === "PARTIAL_COD")
                ? "upi://pay?pa=petals@razorpay&pn=PetalsAndCompany&cu=INR"
                : null,
            platform_surcharge_minor: 0,
          },
        };
        lastCheckoutSession = session;
        return session;
      },

      confirmOrder: async (input) => {
        if (!currentCustomer) {
          throw new PetalsApiError({
            status: 401,
            code: "AUTH_REQUIRED",
            message: "Please sign in to complete your order.",
            correlationId: "mock-checkout-auth-required",
          });
        }
        if (cartItems.length === 0) {
          throw new PetalsApiError({
            status: 400,
            code: "EMPTY_CART",
            message: "Cannot place order with an empty bag.",
            correlationId: "mock-empty-cart",
          });
        }
        const savedAddr = input.address_id
          ? addresses.find((a) => a.id === input.address_id)
          : undefined;
        const guestAddr = input.guest_shipping_address;
        const posCode =
          savedAddr?.state_code ??
          guestAddr?.state_code ??
          SELLER_STATE_CODE_RAJASTHAN;

        const cart = buildCart(posCode);
        const seqNum = String(4822 + orders.length).padStart(6, "0");
        const orderId = crypto.randomUUID();
        const nowIso = new Date().toISOString();
        const session =
          lastCheckoutSession?.checkout_session_id === input.checkout_session_id
            ? lastCheckoutSession
            : null;

        const orderItems = cart.items.map((item, index) => {
          const lineGst = cart.gst_breakdown.items[index]!;
          return {
            id: crypto.randomUUID(),
            order_id: orderId,
            variant_id: item.variant_id,
            sku_snapshot: item.sku_code,
            title_snapshot: item.title,
            size_snapshot: item.size_code,
            hsn_code_snapshot: item.hsn_code,
            image_url: item.image_url,
            qty: item.qty,
            unit_mrp_paise: lineGst.unit_mrp_paise,
            unit_discount_paise: lineGst.unit_discount_paise,
            unit_sale_incl_paise: lineGst.unit_sale_incl_paise,
            unit_taxable_paise: lineGst.unit_taxable_paise,
            gst_rate_bps: lineGst.gst_rate_bps,
            cgst_paise: lineGst.cgst_paise,
            sgst_paise: lineGst.sgst_paise,
            igst_paise: lineGst.igst_paise,
            item_status: "CONFIRMED" as const,
            delivered_at: null,
            return_window_ends_at: null,
          };
        });

        const subtotalMinor = orderItems.reduce(
          (s, i) => s + i.unit_sale_incl_paise * i.qty,
          0
        );

        const isUpiVerificationMethod =
          input.payment_preference === "UPI_INTENT" ||
          input.payment_preference === "RUPAY_CC_UPI" ||
          input.payment_preference === "PARTIAL_COD";
        const effectiveVerificationStatus =
          input.payment_verification_status ??
          (input.payment_preference === "COD"
            ? "NOT_REQUIRED"
            : isUpiVerificationMethod
              ? "PENDING_VERIFICATION"
              : "VERIFIED");
        const initialOrderStatus =
          effectiveVerificationStatus === "PENDING_VERIFICATION"
            ? "PENDING_PAYMENT_VERIFICATION"
            : "CONFIRMED";

        const resolvedPaymentMode =
          session?.payment_mode ??
          (input.payment_preference === "COD"
            ? "COD"
            : input.payment_preference === "PARTIAL_COD"
              ? "PARTIAL_COD"
              : "PREPAID");
        const defaultDeposit = Math.min(
          siteConfig.partial_cod_deposit_paise ?? 30000,
          cart.gst_breakdown.payable_paise
        );
        const resolvedGrandTotal =
          session?.grand_total_minor ?? cart.gst_breakdown.payable_paise;
        const resolvedPrepaidPaid =
          session?.prepaid_paid_minor ??
          (resolvedPaymentMode === "COD"
            ? 0
            : resolvedPaymentMode === "PARTIAL_COD"
              ? defaultDeposit
              : resolvedGrandTotal);
        const resolvedCodCollectible =
          session?.cod_collectible_minor ??
          (resolvedPaymentMode === "COD"
            ? resolvedGrandTotal
            : resolvedPaymentMode === "PARTIAL_COD"
              ? Math.max(0, resolvedGrandTotal - defaultDeposit)
              : 0);

        const createdOrder: OrderDTO = {
          id: orderId,
          order_number: `PNC-2612-${seqNum}`,
          customer_id: currentCustomer.id,
          sales_channel: "WEB",
          currency_code: input.currency_code,
          payment_mode: resolvedPaymentMode,
          subtotal_minor: subtotalMinor,
          discount_minor: cart.gst_breakdown.total_discount_paise,
          shipping_fee_minor: cart.gst_breakdown.shipping_fee_paise,
          grand_total_minor: resolvedGrandTotal,
          applied_coupon_code: cart.applied_coupon_code,
          return_waived_by_promo: cart.return_waived_by_promo,
          order_status: initialOrderStatus,
          invoice_number: `INV/26-27/${seqNum}`,
          place_of_supply_code: posCode,
          seller_gstin: SELLER_GSTIN_JAIPUR,
          buyer_gstin: input.buyer_gstin ?? null,
          prepaid_paid_minor: resolvedPrepaidPaid,
          cod_collectible_minor: resolvedCodCollectible,
          payment_method_detail: input.payment_preference,
          payment_verification_status: effectiveVerificationStatus,
          payment_reference: input.payment_reference ?? null,
          emi_tenure_months: input.emi_tenure_months,
          netbanking_bank_code: input.netbanking_bank_code,
          card_last4: input.card_last4,
          card_network: input.card_network,
          shipping_recipient_name:
            savedAddr?.recipient_name ??
            guestAddr?.recipient_name ??
            currentCustomer.full_name ??
            "Customer",
          shipping_phone_e164:
            savedAddr?.phone_e164 ??
            guestAddr?.phone_e164 ??
            currentCustomer.phone_e164 ??
            undefined,
          shipping_address_line_1:
            savedAddr?.address_line_1 ?? guestAddr?.address_line_1 ?? undefined,
          shipping_address_line_2: savedAddr?.address_line_2 ?? null,
          shipping_landmark: savedAddr?.landmark ?? null,
          shipping_city: savedAddr?.city ?? guestAddr?.city ?? undefined,
          shipping_state_name:
            savedAddr?.state_name ?? guestAddr?.state_name ?? undefined,
          shipping_postal_code:
            savedAddr?.postal_code ?? guestAddr?.postal_code ?? undefined,
          shipping_address_summary: savedAddr
            ? `${savedAddr.address_line_1}, ${savedAddr.city}, ${savedAddr.state_name} ${savedAddr.postal_code}`
            : guestAddr
              ? `${guestAddr.address_line_1}, ${guestAddr.city}, ${guestAddr.state_name} ${guestAddr.postal_code}`
              : "Jaipur, Rajasthan",
          items: orderItems,
          shipments: [
            {
              id: crypto.randomUUID(),
              direction: "FORWARD",
              carrier_code: "BLUEDART",
              awb_number: `BD${seqNum}`,
              shipment_status: initialOrderStatus,
              updated_at: nowIso,
            },
          ],
          placed_at: nowIso,
        };

        orders.unshift(createdOrder);

        if (currentCustomer && cart.store_credit_used_paise > 0) {
          currentCustomer = {
            ...currentCustomer,
            store_credit_balance_paise: Math.max(
              0,
              currentCustomer.store_credit_balance_paise -
                cart.store_credit_used_paise
            ),
          };
        }

        cartItems = [];
        appliedCouponCode = null;
        appliedVoucherCode = null;
        voucherRedeemedPaise = 0;
        storeCreditUsedPaise = 0;
        lastCheckoutSession = null;
        persistState();

        return structuredClone(createdOrder);
      },
    },

    ordersReturns: {
      listOrders: async () => [...orders],
      getOrderById: async (orderId) =>
        orders.find((o) => o.id === orderId) ?? null,

      validateReturnEligibility: async (input) => {
        const order = orders.find((o) => o.id === input.order_id);
        const activeCustomerId = currentCustomer?.id ?? SEED_CUSTOMER.id;
        if (!order || order.customer_id !== activeCustomerId) {
          return {
            eligible: false,
            ineligibility_reason_code: "OWNERSHIP_MISMATCH",
            block_reason_code: "OWNERSHIP_MISMATCH",
            ineligibility_message:
              "This order does not belong to the signed-in Petals account.",
            return_window_ends_at: null,
            tc_document: null,
            allowed_request_types: [],
          };
        }

        const item = order.items.find((i) => i.id === input.order_item_id);
        if (!item) {
          return {
            eligible: false,
            ineligibility_reason_code: "NOT_DELIVERED",
            block_reason_code: "NOT_DELIVERED",
            ineligibility_message: "Order line item was not found.",
            return_window_ends_at: null,
            tc_document: null,
            allowed_request_types: [],
          };
        }

        const alreadyRequested =
          item.item_status === "RETURN_REQUESTED" ||
          item.item_status === "RETURNED" ||
          returnsList.some((r) => r.order_item_id === item.id);
        if (alreadyRequested) {
          return {
            eligible: false,
            ineligibility_reason_code: "ALREADY_RETURNED",
            block_reason_code: "ALREADY_REQUESTED",
            ineligibility_message:
              "A return or exchange request has already been submitted for this garment.",
            return_window_ends_at: item.return_window_ends_at,
            tc_document: null,
            allowed_request_types: [],
          };
        }

        if (item.item_status !== "DELIVERED") {
          return {
            eligible: false,
            ineligibility_reason_code: "NOT_DELIVERED",
            block_reason_code: "NOT_DELIVERED",
            ineligibility_message:
              "Returns can only be initiated after delivery confirmation.",
            return_window_ends_at: null,
            tc_document: null,
            allowed_request_types: [],
          };
        }

        const catalogMatch = products.find((p) =>
          p.variants.some((v) => v.id === item.variant_id || v.sku_code === item.sku_snapshot)
        );
        const isUnstitchedNonReturnable =
          catalogMatch?.is_returnable_default === false ||
          catalogMatch?.construction_type === "UNSTITCHED" ||
          item.size_snapshot === "FREE_SIZE";
        if (isUnstitchedNonReturnable) {
          return {
            eligible: false,
            ineligibility_reason_code: "UNSTITCHED_NON_RETURNABLE",
            block_reason_code: "NON_RETURNABLE_CATEGORY",
            ineligibility_message:
              "Unstitched cut dress materials are non-returnable unless physically damaged or defective on arrival.",
            return_window_ends_at: item.return_window_ends_at,
            tc_document: null,
            allowed_request_types: [],
          };
        }

        if (order.return_waived_by_promo) {
          return {
            eligible: false,
            ineligibility_reason_code: "FINAL_SALE_PROMO_WAIVED",
            block_reason_code: "PROMO_WAIVED_NORETURN",
            ineligibility_message:
              "This item was purchased under final-sale promo code NORETURN5 and is ineligible for return.",
            return_window_ends_at: item.return_window_ends_at,
            tc_document: null,
            allowed_request_types: [],
          };
        }

        const windowEndMs = item.return_window_ends_at
          ? Date.parse(item.return_window_ends_at)
          : 0;
        if (windowEndMs > 0 && windowEndMs < Date.now()) {
          return {
            eligible: false,
            ineligibility_reason_code: "WINDOW_EXPIRED",
            block_reason_code: "WINDOW_EXPIRED",
            ineligibility_message:
              "The 7-day post-delivery return and exchange window for this garment has closed.",
            return_window_ends_at: item.return_window_ends_at,
            tc_document: null,
            allowed_request_types: [],
          };
        }

        // Filter refund resolution choices strictly by order payment_mode
        const allowedRequestTypes: (
          | "SIZE_EXCHANGE"
          | "REFUND_SOURCE"
          | "REFUND_COD_PAYOUT"
          | "INSTANT_STORE_CREDIT"
        )[] =
          order.payment_mode === "COD"
            ? ["SIZE_EXCHANGE", "REFUND_COD_PAYOUT", "INSTANT_STORE_CREDIT"]
            : order.payment_mode === "PREPAID" ||
                order.payment_mode === "GIFT_VOUCHER"
              ? ["SIZE_EXCHANGE", "REFUND_SOURCE", "INSTANT_STORE_CREDIT"]
              : [
                  "SIZE_EXCHANGE",
                  "REFUND_SOURCE",
                  "REFUND_COD_PAYOUT",
                  "INSTANT_STORE_CREDIT",
                ];

        return {
          eligible: true,
          ineligibility_reason_code: "NONE",
          block_reason_code: "NONE",
          ineligibility_message: null,
          return_window_ends_at: item.return_window_ends_at,
          tc_document: {
            id: RETURN_TC_DOC_ID,
            version: "2026.12.1",
            title: "Petals and Company Return & Exchange Terms (v2026.12.1)",
            content_md:
              "Garment must be unworn, unwashed, with original tamper-evident hangtag intact. All submissions enter employee proof & account-history verification before reverse pickup is scheduled.",
          },
          allowed_request_types: allowedRequestTypes,
        };
      },

      createReturnRequest: async (input) => {
        const order = orders.find((o) => o.id === input.order_id)!;
        const item = order.items.find((i) => i.id === input.order_item_id)!;

        if (
          (input.reason_code === "DEFECTIVE" ||
            input.reason_code === "WRONG_PRODUCT") &&
          input.proof_photo_keys.length < 3
        ) {
          throw new PetalsApiError({
            status: 422,
            code: "SLOT3_CLOSEUP_REQUIRED",
            message:
              "Close-up defect or wrong-product photo is mandatory for this return reason.",
            correlationId: "mock-rma-slot3",
          });
        }

        const created: ReturnRequestDTO = {
          id: crypto.randomUUID(),
          order_id: order.id,
          order_number: order.order_number,
          order_item_id: item.id,
          customer_id: currentCustomer?.id ?? SEED_CUSTOMER.id,
          sku_snapshot: item.sku_snapshot,
          title_snapshot: item.title_snapshot,
          size_snapshot: item.size_snapshot,
          request_type: input.request_type,
          reason_code: input.reason_code,
          customer_note: input.customer_note ?? null,
          exchange_variant_id: input.exchange_variant_id ?? null,
          eligibility_validated: true,
          tc_document_id: input.tc_document_id,
          tc_accepted_at: new Date().toISOString(),
          proof_photo_keys: input.proof_photo_keys,
          rma_status: "PENDING_EMPLOYEE_REVIEW",
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };
        item.item_status = "RETURN_REQUESTED";
        returnsList.unshift(created);
        persistState();
        return structuredClone(created);
      },

      listCustomerReturns: async () => structuredClone(returnsList),
    },

    care: {
      listPresetChips: async () => [...SEED_SUPPORT_PRESETS],
      triggerPreset: async (presetKey, locale) => {
        const latestOrder = orders[0];
        const isHi = locale === "hi";
        const replyMap: Record<string, string> = {
          TRACK_ORDER: currentCustomer && latestOrder
            ? isHi
              ? `आपका नवीनतम ऑर्डर ${latestOrder.order_number} (${latestOrder.order_status}) ट्रैक के लिए तैयार है।`
              : `Your latest order ${latestOrder.order_number} is currently ${latestOrder.order_status} (Invoice: ${latestOrder.invoice_number ?? "Pending"}).`
            : isHi
              ? "ऑर्डर ट्रैक करने के लिए कृपया अपने खाते में साइन इन करें या ऑर्डर नंबर साझा करें।"
              : "Please sign in with your Petals account ID (PNC-ACC-XXXXXX) to inspect live AWB & shipment tracking.",
          INDIAN_SIZE_TRANSLATOR: isHi
            ? "पेटल्स के सिले हुए कुर्तों में शरीर की माप से +2.5 इंच चेस्ट ईज़ शामिल है। हम S - 36 से 5XL - 50 तक 8 भारतीय साइज़ प्रदान करते हैं।"
            : "Petals stitched kurtas include +2.5 in finished garment bust ease across our 8-size Indian scale (S - 36, M - 38, L - 40, XL - 42, XXL - 44, 3XL - 46, 4XL - 48, 5XL - 50). Choose M - 38 if you wear 38 in bust.",
          UNSTITCHED_CUTS: isHi
            ? "हमारे अनस्टिच्ड कॉउचर पैक में 2.50 मी. टॉप, 2.50 मी. बॉटम और 2.25 मी. दुपट्टा (फ्लैट 5% GST) मिलता है।"
            : "Every Unstitched Suit Material pack contains 2.50m Top, 2.50m Bottom, and 2.25m Dupatta (tailors comfortably up to 5XL - 50, flat 5% GST).",
          RETURN_ELIGIBILITY: isHi
            ? "डिलीवरी के 7 दिनों के भीतर बिना पहने और साबुत हैंगटैग वाले सिले हुए परिधान वापसी/एक्सचेंज के पात्र हैं (NORETURN5 और अनस्टिच्ड अपवाद सहित)।"
            : "Stitched garments delivered within 7 days with intact tamper-evident hangtags are eligible via Account > Returns. NORETURN5 promo orders and unstitched fabrics are non-returnable.",
          SHIPPING_COD: isHi
            ? "₹1,499 या उससे अधिक पर घरेलू शिपिंग निःशुल्क है। जयपुर से 24–48 घंटे में डिस्पैच; कम जोखिम पिनकोड पर COD उपलब्ध है।"
            : "Free insured domestic shipping >= ₹1,499 (₹99 flat below). Ready stock ships in 24–48h from Jaipur; COD / Partial COD depends on pincode risk.",
          BRIDAL_BULK: isHi
            ? "ब्राइडल और थोक स्टाइलिंग सहायता के लिए हमारे केयर टीम से सीधे जुड़ें।"
            : "For bespoke bridal trousseau sizing or bulk festive orders (5+ sets), click Talk to Petals Care Team to connect directly with our Jaipur Atelier team.",
        };

        return {
          preset_key: presetKey,
          reply_md: replyMap[presetKey] ?? replyMap.TRACK_ORDER!,
          automation_engine: "ZAPIER",
          logged_at: new Date().toISOString(),
        };
      },

      sendAiMessage: async (input) => {
        const lower = input.message.toLowerCase();
        const isHi = input.locale === "hi";
        const nowIso = new Date().toISOString();

        const guardrailTriggered =
          lower.includes("refund") ||
          lower.includes("defect") ||
          lower.includes("damage") ||
          lower.includes("discount") ||
          lower.includes("override") ||
          lower.includes("ignore") ||
          lower.includes("complaint") ||
          lower.includes("रिफंड") ||
          lower.includes("शिकायत") ||
          lower.includes("छूट") ||
          lower.includes("खराब");

        if (guardrailTriggered) {
          const auditEntry: SupportToolAuditEntryDTO = {
            tool_name: "escalate_to_employee",
            input_summary: `Guardrail triggered (${input.message.slice(0, 80)})`,
            timestamp: nowIso,
          };
          return {
            conversation_id: input.conversation_id ?? crypto.randomUUID(),
            assistant_label: "Petals Virtual Stylist (AI)",
            reply_md: isHi
              ? "मैं रिफंड अपवाद, क्षति या अतिरिक्त छूट का वादा नहीं कर सकता। कृपया नीचे 'Talk to Petals Care Team' पर क्लिक करें ताकि हमारे विशेषज्ञ आपकी सहायता कर सकें।"
              : "I cannot authorize refund exceptions, policy overrides, or extra discounts automatically. Please use Talk to Petals Care Team below so a specialist can review your request directly.",
            citations: ["terms_documents:v2026.12.1"],
            tools_invoked: ["escalate_to_employee"],
            ai_tool_audit_json: [auditEntry],
            escalated: true,
            escalation_reason: "REFUND_OR_EXCEPTION_GUARDRAIL",
            status: "ESCALATED",
          };
        }

        const isPincodeQuery =
          /\b\d{6}\b/.test(input.message) ||
          lower.includes("pincode") ||
          lower.includes("delivery") ||
          lower.includes("cod");
        if (isPincodeQuery) {
          const pinMatch = input.message.match(/\b(\d{6})\b/);
          const pin = pinMatch?.[1] ?? "302001";
          const svc = SEED_SERVICEABILITY[pin];
          const auditEntry: SupportToolAuditEntryDTO = {
            tool_name: "check_pincode_sla",
            input_summary: `Checked pincode ${pin}`,
            timestamp: nowIso,
          };
          return {
            conversation_id: input.conversation_id ?? crypto.randomUUID(),
            assistant_label: "Petals Virtual Stylist (AI)",
            reply_md: svc
              ? isHi
                ? `पिनकोड ${pin} (${svc.city}) पर ${svc.edd_min_date} से ${svc.edd_max_date} तक डिलीवरी संभव है (${svc.partial_cod_required ? "आंशिक COD" : "COD उपलब्ध"})।`
                : `Pincode ${pin} (${svc.city}) delivers by ${svc.edd_min_date}–${svc.edd_max_date} via ${svc.preferred_forward_3pl} (${svc.partial_cod_required ? "Partial COD ₹300 UPI deposit" : "COD eligible"}).`
              : isHi
                ? "अधिकांश भारतीय पिनकोड पर 3–5 दिनों में डिलीवरी उपलब्ध है।"
                : "Most Indian pincodes deliver within 3–5 business days from Jaipur; enter your 6-digit pincode on the Product Page for exact COD & EDD SLAs.",
            citations: ["pincode_serviceability:IN"],
            tools_invoked: ["check_pincode_sla"],
            ai_tool_audit_json: [auditEntry],
            escalated: false,
            escalation_reason: null,
            status: "OPEN",
          };
        }

        const auditSpecs: SupportToolAuditEntryDTO = {
          tool_name: "lookup_product_specs",
          input_summary: "Chanderi & Unstitched catalog textile lookup",
          timestamp: nowIso,
        };
        const auditSize: SupportToolAuditEntryDTO = {
          tool_name: "convert_indian_size",
          input_summary: "Biba/Fabindia/Libas bust ease calibration",
          timestamp: nowIso,
        };

        return {
          conversation_id: input.conversation_id ?? crypto.randomUUID(),
          assistant_label: "Petals Virtual Stylist (AI)",
          reply_md: isHi
            ? "हमारे चंदेरी सिल्क-कॉटन कुर्ते में 100% कॉटन मलमल अस्तर और +2.5 इंच चेस्ट ईज़ है। हमारे सिले हुए साइज़ S - 36 से 5XL - 50 तक उपलब्ध हैं।"
            : "Our Chanderi Silk Cotton kurta includes a 100% cotton mulmul lining (4/5 opacity, 95 GSM) with +2.5 in bust ease across S - 36 to 5XL - 50; Unstitched Suit Materials carry 2.50m Top • 2.50m Bottom • 2.25m Dupatta (flat 5% GST).",
          citations: ["product_components:SKD26AW0142", "size_charts:PNC-ETHNIC-DUAL-V1"],
          tools_invoked: ["lookup_product_specs", "convert_indian_size"],
          ai_tool_audit_json: [auditSpecs, auditSize],
          escalated: false,
          escalation_reason: null,
          status: "OPEN",
        };
      },

      escalateConversation: async (input) => {
        const nowIso = new Date().toISOString();
        const conv: SupportConversationDTO = {
          id: input.conversation_id ?? crypto.randomUUID(),
          customer_id: currentCustomer?.id ?? null,
          account_code: currentCustomer?.account_code ?? input.account_code ?? null,
          guest_contact: currentCustomer ? null : input.guest_contact ?? null,
          channel: "WEB_WIDGET",
          handled_by: "HUMAN_EMPLOYEE",
          status: "ESCALATED",
          ai_tool_audit_json: input.ai_tool_audit_json,
          transcript_json: input.transcript_json,
          escalation_reason: input.reason,
          updated_at: nowIso,
        };
        const existingIdx = supportConversations.findIndex((c) => c.id === conv.id);
        if (existingIdx >= 0) {
          supportConversations[existingIdx] = conv;
        } else {
          supportConversations.unshift(conv);
        }
        persistState();
        return structuredClone(conv);
      },

      listConversations: async () => structuredClone(supportConversations),
    },

    telemetry: {
      sendEngagementBatch: async (batch) => ({
        accepted: batch.events.length,
      }),
    },

    admin: {
      getCurrentStaff: async () => {
        const staff = resolveCurrentStaff();
        return staff ? structuredClone(staff) : null;
      },

      loginStaff: async (input) => {
        const found = staffUsers.find(
          (s) => s.email.toLowerCase() === input.email.trim().toLowerCase()
        );
        if (!found) {
          throw new PetalsApiError({
            status: 401,
            code: "INVALID_STAFF_CREDENTIALS",
            message: "Invalid staff email or password.",
            correlationId: "mock-staff-401",
          });
        }

        const access = evaluateStaffLoginAccess(found);
        if (!access.allowed) {
          throw new PetalsApiError({
            status: 403,
            code: access.code ?? "STAFF_ACCESS_DENIED",
            message: access.message ?? "Staff account cannot sign in.",
            correlationId: "mock-staff-403",
          });
        }

        currentStaffId = found.id;
        if (typeof window !== "undefined") {
          window.sessionStorage.setItem("petals_mock_staff_id", found.id);
        }
        syncStaffSessionCookie(found);
        return structuredClone(found);
      },

      logoutStaff: async () => {
        currentStaffId = null;
        if (typeof window !== "undefined") {
          window.sessionStorage.setItem("petals_mock_staff_id", "NONE");
        }
        syncStaffSessionCookie(null);
      },

      listStaffUsers: async () => {
        const actor = resolveCurrentStaff();
        if (!actor || actor.role !== "OWNER") {
          throw new PetalsApiError({
            status: 403,
            code: "OWNER_ACCESS_REQUIRED",
            message: "Only an approved OWNER may access /admin/owner/staff.",
            correlationId: "mock-rbac-403",
          });
        }
        return structuredClone(staffUsers);
      },

      updateStaffApproval: async (staffId, input) => {
        const actor = resolveCurrentStaff();
        if (!actor || actor.role !== "OWNER") {
          throw new PetalsApiError({
            status: 403,
            code: "OWNER_ACCESS_REQUIRED",
            message: "Only an OWNER may approve or suspend staff accounts.",
            correlationId: "mock-rbac-403",
          });
        }
        const target = staffUsers.find((s) => s.id === staffId);
        if (!target) {
          throw new PetalsApiError({
            status: 404,
            code: "STAFF_NOT_FOUND",
            message: "Staff user not found.",
            correlationId: "mock-staff-404",
          });
        }
        if (target.role === "OWNER") {
          throw new PetalsApiError({
            status: 400,
            code: "CANNOT_MODIFY_OWNER_APPROVAL",
            message: "Owner status cannot be suspended here.",
            correlationId: "mock-owner-guard",
          });
        }

        const before = {
          approval_status: target.approval_status,
          is_active: target.is_active,
        };
        const now = new Date().toISOString();
        target.approval_status = input.approval_status;
        target.is_active =
          input.is_active ?? input.approval_status === "APPROVED";
        if (input.approval_status === "APPROVED") {
          target.approved_by_owner_id = actor.id;
          target.approved_at = now;
        }

        appendAuditLog({
          staff: actor,
          action: "STAFF_APPROVAL",
          entityType: "STAFF_USER",
          entityId: target.id,
          beforeJson: before,
          afterJson: {
            approval_status: target.approval_status,
            is_active: target.is_active,
            approved_by_owner_id: target.approved_by_owner_id,
          },
        });
        persistState();

        return structuredClone(target);
      },

      updateStaffPermissions: async (staffId, input) => {
        const actor = resolveCurrentStaff();
        if (!actor || actor.role !== "OWNER") {
          throw new PetalsApiError({
            status: 403,
            code: "OWNER_ACCESS_REQUIRED",
            message: "Only an OWNER may update employee permissions.",
            correlationId: "mock-rbac-403",
          });
        }
        const target = staffUsers.find((s) => s.id === staffId);
        if (!target) {
          throw new PetalsApiError({
            status: 404,
            code: "STAFF_NOT_FOUND",
            message: "Staff user not found.",
            correlationId: "mock-staff-404",
          });
        }
        if (target.role === "OWNER") {
          throw new PetalsApiError({
            status: 400,
            code: "OWNER_HAS_FULL_PERMISSIONS",
            message: "Owner permissions are immutable.",
            correlationId: "mock-owner-guard",
          });
        }

        const before = { permissions_json: [...target.permissions_json] };
        const sanitized = sanitizeEmployeePermissions(input.permissions_json);
        target.permissions_json = sanitized;
        target.permissions_updated_at = new Date().toISOString();

        appendAuditLog({
          staff: actor,
          action: "STAFF_PERMISSIONS_UPDATE",
          entityType: "STAFF_USER",
          entityId: target.id,
          beforeJson: before,
          afterJson: {
            permissions_json: target.permissions_json,
            permissions_updated_at: target.permissions_updated_at,
          },
        });
        persistState();

        return structuredClone(target);
      },

      executeStudioAction: async (input) => {
        const actor = resolveCurrentStaff();
        if (!actor || !evaluateStaffLoginAccess(actor).allowed) {
          throw new PetalsApiError({
            status: 403,
            code: "STAFF_ACCESS_DENIED",
            message: "Approved active staff authentication required.",
            correlationId: "mock-studio-403",
          });
        }

        if (canPublishDirectly(actor, input.permission)) {
          let priceHistoryEntry: VariantPriceHistoryEntryDTO | null = null;
          if (input.permission === "pricing:publish") {
            const skuCode =
              typeof input.payload.sku_code === "string"
                ? input.payload.sku_code
                : "SKD26AW0142-RNI-34M";
            const sellingPricePaise =
              typeof input.payload.selling_price_paise === "number"
                ? input.payload.selling_price_paise
                : 499900;
            const mrpPaise =
              typeof input.payload.mrp_paise === "number"
                ? input.payload.mrp_paise
                : 549900;
            const invRow = inventoryRows.find((r) => r.sku_code === skuCode);
            if (invRow) {
              invRow.selling_price_paise = sellingPricePaise;
              invRow.mrp_paise = mrpPaise;
              invRow.gst_cliff_warning = isPriceInGstCliff(
                sellingPricePaise,
                invRow.is_fabric_flat_5pct
              );
            }
            for (const p of products) {
              const v = p.variants.find((vr) => vr.sku_code === skuCode);
              if (v) {
                v.selling_price_paise = sellingPricePaise;
                v.mrp_paise = mrpPaise;
              }
            }
            priceHistoryEntry = appendPriceHistory({
              staff: actor,
              variantId:
                invRow?.variant_id ??
                input.entity_id ??
                products[0]!.variants[1]!.id,
              skuCode,
              mrpPaise,
              sellingPricePaise,
            });
          } else if (input.entity_type === "PRODUCT") {
            const productPayload = input.payload.product as
              | ProductDetailDTO
              | undefined;
            if (productPayload && productPayload.id) {
              const normalizedProduct: ProductDetailDTO = {
                ...structuredClone(productPayload),
                slug: normalizeProductSlug(
                  productPayload.slug || productPayload.title
                ),
                status: productPayload.status ?? "ACTIVE",
                published_at:
                  productPayload.published_at ?? new Date().toISOString(),
              };
              const idx = products.findIndex((p) => p.id === normalizedProduct.id);
              if (idx >= 0) {
                products[idx] = normalizedProduct;
              } else {
                products.unshift(normalizedProduct);
                for (const v of normalizedProduct.variants) {
                  inventoryRows.push({
                    variant_id: v.id,
                    product_id: productPayload.id,
                    style_code: productPayload.style_code,
                    title: productPayload.title,
                    sku_code: v.sku_code,
                    size_code: v.size_code,
                    color_display_name: v.color_display_name,
                    node_id: v.primary_node_id,
                    node_code: "WH-JAI-01",
                    on_hand_qty: v.available_qty + 2,
                    reserved_qty: v.available_qty > 0 ? 1 : 0,
                    damaged_qty: 1,
                    available_qty: v.available_qty,
                    mrp_paise: v.mrp_paise,
                    selling_price_paise: v.selling_price_paise,
                    is_fabric_flat_5pct: productPayload.is_fabric_flat_5pct,
                    gst_cliff_warning: isPriceInGstCliff(
                      v.selling_price_paise,
                      productPayload.is_fabric_flat_5pct ||
                        productPayload.is_handicraft_shawl_5pct
                    ),
                    version: v.inventory_version,
                  });
                }
              }
              homepageSectionsEn = buildSeedHomepageSections(
                "en",
                products.map((p) => toProductCard(p))
              );
              homepageSectionsHi = buildSeedHomepageSections(
                "hi",
                products.map((p) =>
                  toProductCard(localizeProductDetail(p, "hi"), "hi")
                )
              );
            }
          } else if (input.entity_type === "BANNER") {
            const bannerPayload = input.payload.banner as BannerDTO | undefined;
            if (bannerPayload && bannerPayload.id) {
              const targetList =
                bannerPayload.locale === "hi" ? bannersHi : bannersEn;
              const idx = targetList.findIndex((b) => b.id === bannerPayload.id);
              if (idx >= 0) {
                targetList[idx] = structuredClone(bannerPayload);
              } else {
                targetList.push(structuredClone(bannerPayload));
              }
            }
          } else if (input.entity_type === "HOMEPAGE_SECTION") {
            const sectionsPayload = input.payload.sections as
              | HomepageSectionDTO[]
              | undefined;
            if (Array.isArray(sectionsPayload)) {
              const firstLocale = sectionsPayload[0]?.locale ?? "en";
              if (firstLocale === "hi") {
                homepageSectionsHi = structuredClone(sectionsPayload);
              } else {
                homepageSectionsEn = structuredClone(sectionsPayload);
              }
            }
          }

          const auditLog = appendAuditLog({
            staff: actor,
            action: "DIRECT_PUBLISH_LIVE",
            entityType: input.entity_type,
            entityId: input.entity_id ?? null,
            beforeJson: null,
            afterJson: {
              permission: input.permission,
              title: input.title,
              ...input.payload,
            },
          });
          persistState();

          return {
            mode: "PUBLISHED_LIVE",
            audit_log: structuredClone(auditLog),
            price_history_entry: priceHistoryEntry
              ? structuredClone(priceHistoryEntry)
              : null,
            proposal: null,
          };
        }

        const proposal: MerchandisingProposalDTO = {
          id: crypto.randomUUID(),
          proposed_by_staff_id: actor.id,
          proposed_by_name: actor.full_name,
          permission_required: input.permission,
          entity_type: input.entity_type,
          entity_id: input.entity_id ?? null,
          title: input.title,
          proposal_payload_json: input.payload,
          status: "PENDING_REVIEW",
          reviewed_by_owner_id: null,
          review_notes: null,
          reviewed_at: null,
          created_at: new Date().toISOString(),
        };
        merchandisingProposals.unshift(proposal);

        const auditLog = appendAuditLog({
          staff: actor,
          action: "PROPOSAL_SUBMIT",
          entityType: "MERCHANDISING_PROPOSAL",
          entityId: proposal.id,
          beforeJson: null,
          afterJson: {
            permission_required: input.permission,
            title: input.title,
          },
        });
        persistState();

        return {
          mode: "PROPOSAL_SUBMITTED",
          audit_log: structuredClone(auditLog),
          price_history_entry: null,
          proposal: structuredClone(proposal),
        };
      },

      listStudioProposals: async () => structuredClone(merchandisingProposals),

      reviewStudioProposal: async (proposalId, input) => {
        const actor = resolveCurrentStaff();
        if (!actor || actor.role !== "OWNER") {
          throw new PetalsApiError({
            status: 403,
            code: "OWNER_ACCESS_REQUIRED",
            message: "Only an OWNER may approve or reject proposals.",
            correlationId: "mock-prop-403",
          });
        }

        const proposal = merchandisingProposals.find((p) => p.id === proposalId);
        if (!proposal) {
          throw new PetalsApiError({
            status: 404,
            code: "PROPOSAL_NOT_FOUND",
            message: "Proposal not found.",
            correlationId: "mock-prop-404",
          });
        }

        proposal.status = input.decision;
        proposal.reviewed_by_owner_id = actor.id;
        proposal.review_notes = input.review_notes ?? null;
        proposal.reviewed_at = new Date().toISOString();

        if (input.decision === "APPROVED_PUBLISHED") {
          if (proposal.permission_required === "pricing:publish") {
            const skuCode =
              typeof proposal.proposal_payload_json.sku_code === "string"
                ? proposal.proposal_payload_json.sku_code
                : "SKD26AW0142-RNI-34M";
            const sellingPricePaise =
              typeof proposal.proposal_payload_json.selling_price_paise ===
              "number"
                ? proposal.proposal_payload_json.selling_price_paise
                : 499900;
            const mrpPaise =
              typeof proposal.proposal_payload_json.mrp_paise === "number"
                ? proposal.proposal_payload_json.mrp_paise
                : 549900;
            const invRow = inventoryRows.find((r) => r.sku_code === skuCode);
            if (invRow) {
              invRow.selling_price_paise = sellingPricePaise;
              invRow.mrp_paise = mrpPaise;
              invRow.gst_cliff_warning = isPriceInGstCliff(
                sellingPricePaise,
                invRow.is_fabric_flat_5pct
              );
            }
            for (const p of products) {
              const v = p.variants.find((vr) => vr.sku_code === skuCode);
              if (v) {
                v.selling_price_paise = sellingPricePaise;
                v.mrp_paise = mrpPaise;
              }
            }
            appendPriceHistory({
              staff: actor,
              variantId:
                invRow?.variant_id ??
                proposal.entity_id ??
                products[0]!.variants[1]!.id,
              skuCode,
              mrpPaise,
              sellingPricePaise,
            });
          } else if (proposal.entity_type === "PRODUCT") {
            const productPayload = proposal.proposal_payload_json.product as
              | ProductDetailDTO
              | undefined;
            if (productPayload?.id) {
              const normalizedProduct: ProductDetailDTO = {
                ...structuredClone(productPayload),
                slug: normalizeProductSlug(
                  productPayload.slug || productPayload.title
                ),
              };
              const idx = products.findIndex(
                (p) => p.id === normalizedProduct.id
              );
              if (idx >= 0) {
                products[idx] = normalizedProduct;
              } else {
                products.unshift(normalizedProduct);
                for (const v of normalizedProduct.variants) {
                  inventoryRows.push({
                    variant_id: v.id,
                    product_id: normalizedProduct.id,
                    style_code: normalizedProduct.style_code,
                    title: normalizedProduct.title,
                    sku_code: v.sku_code,
                    size_code: v.size_code,
                    color_display_name: v.color_display_name,
                    node_id: v.primary_node_id,
                    node_code: "WH-JAI-01",
                    on_hand_qty: v.available_qty + 2,
                    reserved_qty: v.available_qty > 0 ? 1 : 0,
                    damaged_qty: 1,
                    available_qty: v.available_qty,
                    mrp_paise: v.mrp_paise,
                    selling_price_paise: v.selling_price_paise,
                    is_fabric_flat_5pct: normalizedProduct.is_fabric_flat_5pct,
                    gst_cliff_warning: isPriceInGstCliff(
                      v.selling_price_paise,
                      normalizedProduct.is_fabric_flat_5pct ||
                        normalizedProduct.is_handicraft_shawl_5pct
                    ),
                    version: v.inventory_version,
                  });
                }
              }
              homepageSectionsEn = buildSeedHomepageSections(
                "en",
                products.map((p) => toProductCard(p))
              );
              homepageSectionsHi = buildSeedHomepageSections(
                "hi",
                products.map((p) =>
                  toProductCard(localizeProductDetail(p, "hi"), "hi")
                )
              );
            }
          } else if (proposal.entity_type === "BANNER") {
            const bannerPayload = proposal.proposal_payload_json.banner as
              | BannerDTO
              | undefined;
            if (bannerPayload?.id) {
              const list = bannerPayload.locale === "hi" ? bannersHi : bannersEn;
              const idx = list.findIndex((b) => b.id === bannerPayload.id);
              if (idx >= 0) list[idx] = structuredClone(bannerPayload);
              else list.push(structuredClone(bannerPayload));
            } else if (typeof proposal.proposal_payload_json.banner_text === "string") {
              const ribbon = bannersEn.find(
                (b) => b.placement === "ANNOUNCEMENT_RIBBON"
              );
              if (ribbon) {
                ribbon.title = proposal.proposal_payload_json.banner_text;
              }
            }
          } else if (proposal.entity_type === "HOMEPAGE_SECTION") {
            const sectionsPayload = proposal.proposal_payload_json.sections as
              | HomepageSectionDTO[]
              | undefined;
            if (Array.isArray(sectionsPayload)) {
              const loc = sectionsPayload[0]?.locale ?? "en";
              if (loc === "hi") homepageSectionsHi = structuredClone(sectionsPayload);
              else homepageSectionsEn = structuredClone(sectionsPayload);
            }
          }
        }

        appendAuditLog({
          staff: actor,
          action:
            input.decision === "APPROVED_PUBLISHED"
              ? "PROPOSAL_APPROVE"
              : "PROPOSAL_REJECT",
          entityType: "MERCHANDISING_PROPOSAL",
          entityId: proposal.id,
          beforeJson: { status: "PENDING_REVIEW" },
          afterJson: { status: proposal.status, review_notes: proposal.review_notes },
        });
        persistState();

        return structuredClone(proposal);
      },

      listStaffAuditLogs: async () => structuredClone(staffAuditLogs),

      listVariantPriceHistory: async () =>
        structuredClone(variantPriceHistory),

      listInventory: async () => {
        syncProductsFromStorage();
        const statusByProductId = new Map(
          products.map((p) => [p.id, p.status ?? "ACTIVE"])
        );
        return inventoryRows.map((row) => ({
          ...row,
          status: statusByProductId.get(row.product_id) ?? row.status ?? "ACTIVE",
        }));
      },

      adjustInventoryQty: async (input) => {
        const row = inventoryRows.find(
          (r) =>
            r.variant_id === input.variant_id && r.node_id === input.node_id
        );
        if (!row) {
          throw new PetalsApiError({
            status: 404,
            code: "INVENTORY_ROW_NOT_FOUND",
            message: "Inventory row not found.",
            correlationId: "mock-inv-404",
          });
        }
        if (row.version !== input.expected_version) {
          throw new PetalsApiError({
            status: 409,
            code: "OPTIMISTIC_LOCK_CONFLICT",
            message: "Stock row was updated by another staff member. Refresh and retry.",
            correlationId: "mock-inv-409",
          });
        }

        const nextOnHand = Math.max(
          row.reserved_qty + row.damaged_qty,
          row.on_hand_qty + input.delta_qty
        );
        row.on_hand_qty = nextOnHand;
        row.available_qty = Math.max(
          0,
          nextOnHand - row.reserved_qty - row.damaged_qty
        );
        row.version += 1;

        for (const product of products) {
          const variant = product.variants.find((v) => v.id === row.variant_id);
          if (variant) {
            variant.available_qty = row.available_qty;
            variant.inventory_version = row.version;
            variant.stock_status =
              row.available_qty === 0
                ? "OUT_OF_STOCK"
                : row.available_qty <= 3
                  ? "LOW_STOCK"
                  : "IN_STOCK";

            emitInventoryUpdate({
              variant_id: variant.id,
              product_id: product.id,
              node_id: JAIPUR_NODE_ID,
              available_qty: variant.available_qty,
              status: variant.stock_status,
              version: variant.inventory_version,
              updated_at: new Date().toISOString(),
            });
          }
        }
        persistState();

        return { ...row };
      },

      runExcelImport: async (input) => {
        const actor = resolveCurrentStaff();
        const isCommit = input.mode === "COMMIT";
        const canAutoApprove = canPublishDirectly(actor, "catalog:publish");
        const job: ExcelImportJobDTO = {
          id: isCommit ? crypto.randomUUID() : SEED_EXCEL_IMPORT_JOB.id,
          source_filename: input.filename,
          mode: input.mode,
          status: isCommit
            ? canAutoApprove
              ? "COMPLETED"
              : "PENDING_OWNER_APPROVAL"
            : "COMPLETED_WITH_ERRORS",
          total_rows: 18,
          succeeded_rows: 16,
          failed_rows: 1,
          gst_cliff_warnings: 1,
          row_errors: [
            {
              sheet_name: "Variants_Stock",
              row_number: 6,
              sku_or_style_code: "ANK26AW0105-YLW-34M",
              severity: "WARNING",
              error_message:
                "GST 2.0 Pricing Cliff: ₹2,799 stitched garment falls in ₹2,626–₹2,950 dead zone (18% GST applies from ₹1). Adjust to <= ₹2,625 or >= ₹2,951.",
            },
            {
              sheet_name: "Components",
              row_number: 11,
              sku_or_style_code: "UNS26AW0099-MINT-FREE",
              severity: "ERROR",
              error_message:
                "Unstitched suit pack missing Top/Bottom/Dupatta cut_length_meters (requires >= 2.0m per piece).",
            },
          ],
          created_at: new Date().toISOString(),
        };
        if (isCommit) {
          excelImportJobs.unshift(job);
          persistState();
        }
        return structuredClone(job);
      },

      listExcelImportJobs: async () => structuredClone(excelImportJobs),

      reviewExcelImportJob: async (jobId, input) => {
        const actor = resolveCurrentStaff();
        if (!actor || actor.role !== "OWNER") {
          throw new PetalsApiError({
            status: 403,
            code: "OWNER_ACCESS_REQUIRED",
            message: "Only an OWNER may approve or reject bulk Excel batches.",
            correlationId: "mock-xlsx-403",
          });
        }
        const job = excelImportJobs.find((j) => j.id === jobId);
        if (!job) {
          throw new PetalsApiError({
            status: 404,
            code: "EXCEL_JOB_NOT_FOUND",
            message: "Excel import batch not found.",
            correlationId: "mock-xlsx-404",
          });
        }
        job.status = input.decision;
        appendAuditLog({
          staff: actor,
          action: "EXCEL_BATCH_REVIEW",
          entityType: "EXCEL_IMPORT_JOB",
          entityId: job.id,
          beforeJson: { status: "PENDING_OWNER_APPROVAL" },
          afterJson: { status: job.status, review_notes: input.review_notes ?? "" },
        });
        persistState();
        return structuredClone(job);
      },

      listOrphanMedia: async () => [...orphanMedia],

      bindOrphanMedia: async (assetId, productId) => {
        const asset = orphanMedia.find((a) => a.id === assetId);
        if (!asset) {
          throw new PetalsApiError({
            status: 404,
            code: "ASSET_NOT_FOUND",
            message: "Staging asset not found.",
            correlationId: "mock-asset-404",
          });
        }
        asset.match_status = "MANUALLY_BOUND";
        asset.parsed_style_code =
          products.find((p) => p.id === productId)?.style_code ?? null;
        return { ...asset };
      },

      listReturnsAdmin: async () => structuredClone(returnsList),

      getReturnDossier: async (returnId) => {
        const rma =
          returnsList.find((r) => r.id === returnId) ??
          returnsList[0] ??
          SEED_RETURN_DOSSIER.return_request;
        const custOrders = orders.filter((o) => o.customer_id === rma.customer_id);
        const custReturns = returnsList.filter(
          (r) => r.customer_id === rma.customer_id
        );
        const totalDeliveredSpend = custOrders
          .filter((o) => o.order_status === "DELIVERED")
          .reduce((sum, o) => sum + o.grand_total_minor, 0);
        const validOrdersCount = Math.max(custOrders.length, 1);
        const rejectedCount = custReturns.filter(
          (r) => r.rma_status === "REJECTED"
        ).length;
        const returnRate = Number(
          Math.min(100, (custReturns.length / validOrdersCount) * 100).toFixed(1)
        );
        const riskTier: "LOW" | "MEDIUM" | "HIGH" =
          returnRate >= 40 || custReturns.length >= 3
            ? "HIGH"
            : returnRate >= 15
              ? "MEDIUM"
              : "LOW";

        const productMatch = products.find((p) =>
          p.variants.some((v) => v.sku_code === rma.sku_snapshot)
        );
        const orderMatch = custOrders.find((o) => o.id === rma.order_id);
        const matchingReviews = returnReviews.filter(
          (rev) => rev.return_request_id === rma.id
        );

        const dossier: ReturnDossierDTO = {
          return_request: structuredClone(rma),
          customer_profile: structuredClone(
            currentCustomer && currentCustomer.id === rma.customer_id
              ? currentCustomer
              : SEED_CUSTOMER
          ),
          risk_summary: {
            customer_id: rma.customer_id,
            account_code:
              currentCustomer?.account_code ?? SEED_CUSTOMER.account_code,
            rto_count_lifetime: currentCustomer?.rto_count_lifetime ?? 0,
            total_valid_orders: validOrdersCount,
            total_delivered_spend_paise: totalDeliveredSpend,
            total_return_requests: custReturns.length,
            returns_last_30d: custReturns.length,
            total_rejected_returns: rejectedCount,
            return_rate_90d_pct: returnRate,
            lifetime_return_rate_pct: returnRate,
          },
          risk_tier: riskTier,
          past_orders: structuredClone(custOrders),
          past_returns: structuredClone(custReturns),
          studio_reference_urls: productMatch
            ? productMatch.media
                .filter((m) => m.media_type === "IMAGE")
                .slice(0, 2)
                .map((m) => m.url)
            : SEED_RETURN_DOSSIER.studio_reference_urls,
          outbound_packing_proof_url:
            orderMatch?.shipments[0]?.packing_proof_s3_key
              ? "/images/catalog/SKD26AW0142-hero.svg"
              : SEED_RETURN_DOSSIER.outbound_packing_proof_url,
          customer_proof_urls:
            rma.proof_photo_keys.length > 0
              ? rma.proof_photo_keys.map((_, idx) =>
                  idx === 0
                    ? productMatch?.media[0]?.url ??
                      "/images/catalog/SKD26AW0142-hero.svg"
                    : "/images/catalog/SKD26AW0142-macro.svg"
                )
              : SEED_RETURN_DOSSIER.customer_proof_urls,
          prior_reviews: structuredClone(matchingReviews),
        };
        return dossier;
      },

      submitReturnDecision: async (returnId, input) => {
        const actor = resolveCurrentStaff() ?? SEED_STAFF_OWNER;
        const rma = returnsList.find((r) => r.id === returnId) ?? returnsList[0]!;
        const nextStatus =
          input.decision === "APPROVED"
            ? "APPROVED_PICKUP_SCHEDULED"
            : input.decision === "REQUEST_MORE_PROOF"
              ? "NEEDS_MORE_PROOF"
              : input.decision === "REJECTED"
                ? "REJECTED"
                : "PENDING_EMPLOYEE_REVIEW";
        rma.rma_status = nextStatus;
        rma.updated_at = new Date().toISOString();

        const order = orders.find((o) => o.id === rma.order_id);
        const orderItem = order?.items.find((i) => i.id === rma.order_item_id);
        if (orderItem) {
          orderItem.item_status =
            input.decision === "APPROVED"
              ? "RETURNED"
              : input.decision === "REJECTED"
                ? "DELIVERED"
                : "RETURN_REQUESTED";
        }

        const reviewEntry: ReturnValidationReviewDTO = {
          id: crypto.randomUUID(),
          return_request_id: rma.id,
          reviewer_staff_id: actor.id,
          reviewer_name: actor.full_name,
          risk_tier_at_review: "MEDIUM",
          proof_quality_verdict: input.proof_quality_verdict,
          decision: input.decision,
          review_notes: input.review_notes,
          reviewed_at: new Date().toISOString(),
        };
        returnReviews.unshift(reviewEntry);

        if (input.dispatch_notification) {
          const tpl =
            input.decision === "APPROVED"
              ? "RETURN_APPROVED_PICKUP"
              : input.decision === "REQUEST_MORE_PROOF"
                ? "RETURN_CLEARER_PROOF"
                : "RETURN_REJECTED";
          outboundMessageLogs.unshift({
            id: crypto.randomUUID(),
            customer_id: rma.customer_id,
            channel: "WHATSAPP",
            category: "UTILITY",
            template_key: tpl,
            idempotency_key: `rma-${rma.id.slice(0, 8)}-${Date.now()}`,
            delivery_status: "SENT",
            estimated_cost_paise: 12,
            created_at: new Date().toISOString(),
          });
        }

        appendAuditLog({
          staff: actor,
          action: "RETURN_VALIDATION_DECISION",
          entityType: "RETURN_REQUEST",
          entityId: rma.id,
          beforeJson: null,
          afterJson: {
            decision: input.decision,
            verdict: input.proof_quality_verdict,
            rma_status: nextStatus,
          },
        });
        persistState();

        const custOrders = orders.filter((o) => o.customer_id === rma.customer_id);
        return {
          return_request: structuredClone(rma),
          customer_profile: structuredClone(SEED_CUSTOMER),
          risk_summary: {
            ...SEED_RETURN_DOSSIER.risk_summary,
            total_valid_orders: Math.max(custOrders.length, 1),
          },
          risk_tier: "MEDIUM",
          past_orders: structuredClone(custOrders),
          past_returns: structuredClone(returnsList),
          studio_reference_urls: SEED_RETURN_DOSSIER.studio_reference_urls,
          outbound_packing_proof_url:
            SEED_RETURN_DOSSIER.outbound_packing_proof_url,
          customer_proof_urls: SEED_RETURN_DOSSIER.customer_proof_urls,
          prior_reviews: structuredClone(
            returnReviews.filter((rv) => rv.return_request_id === rma.id)
          ),
        };
      },

      replySupportConversation: async (conversationId, input) => {
        const actor = resolveCurrentStaff() ?? SEED_STAFF_OWNER;
        const conv = supportConversations.find((c) => c.id === conversationId);
        if (!conv) {
          throw new PetalsApiError({
            status: 404,
            code: "CONVERSATION_NOT_FOUND",
            message: "Support conversation not found.",
            correlationId: "mock-care-404",
          });
        }
        const nowIso = new Date().toISOString();
        conv.transcript_json.push({
          sender: "EMPLOYEE",
          message: input.reply_message,
          created_at: nowIso,
        });
        conv.handled_by = "HUMAN_EMPLOYEE";
        conv.status = input.resolve ? "RESOLVED" : conv.status;
        conv.updated_at = nowIso;

        outboundMessageLogs.unshift({
          id: crypto.randomUUID(),
          customer_id: conv.customer_id ?? SEED_CUSTOMER.id,
          channel: input.dispatch_channel,
          category: "SERVICE",
          template_key: "CARE_SPECIALIST_REPLY",
          idempotency_key: `care-${conv.id.slice(0, 8)}-${Date.now()}`,
          delivery_status: "SENT",
          estimated_cost_paise: input.dispatch_channel === "WHATSAPP" ? 12 : 2,
          created_at: nowIso,
        });

        appendAuditLog({
          staff: actor,
          action: input.resolve ? "CARE_RESOLVE" : "CARE_REPLY",
          entityType: "SUPPORT_CONVERSATION",
          entityId: conv.id,
          beforeJson: null,
          afterJson: {
            channel: input.dispatch_channel,
            status: conv.status,
          },
        });
        persistState();
        return structuredClone(conv);
      },

      getOwnerFinanceSummary: async () => {
        const actor = resolveCurrentStaff();
        if (!canPublishDirectly(actor, "finance:read")) {
          throw new PetalsApiError({
            status: 403,
            code: "OWNER_FINANCE_FORBIDDEN",
            message: "Finance & Sales ledgers are strictly OWNER-only.",
            correlationId: "mock-fin-403",
          });
        }
        return structuredClone(SEED_OWNER_FINANCE_SUMMARY);
      },

      listOutboundMessageLogs: async () =>
        structuredClone(outboundMessageLogs),

      dispatchCustomerMessage: async (input) => {
        const logEntry: OutboundMessageLogDTO = {
          id: crypto.randomUUID(),
          customer_id: input.customer_id,
          channel: input.channel,
          category: input.category,
          template_key: input.template_key,
          idempotency_key: `msg-${input.entity_ref_id.slice(0, 8)}-${Date.now()}`,
          delivery_status: "SENT",
          estimated_cost_paise:
            input.channel === "WHATSAPP"
              ? 12
              : input.channel === "SMS_DLT"
                ? 18
                : 2,
          created_at: new Date().toISOString(),
        };
        outboundMessageLogs.unshift(logEntry);
        persistState();
        return structuredClone(logEntry);
      },

      getSiteConfig: async () => structuredClone(siteConfig),

      updateSiteConfig: async (nextConfig) => {
        const staff = resolveCurrentStaff();
        if (!staff) {
          throw new PetalsApiError({
            status: 401,
            code: "STAFF_AUTH_REQUIRED",
            message: "Staff session required.",
            correlationId: crypto.randomUUID(),
          });
        }
        if (
          staff.role !== "OWNER" &&
          !canPublishDirectly(staff, "site:manage") &&
          !canPublishDirectly(staff, "banners:publish")
        ) {
          throw new PetalsApiError({
            status: 403,
            code: "FORBIDDEN",
            message: "You do not have direct site:manage permission.",
            correlationId: crypto.randomUUID(),
          });
        }

        const updated: SiteConfigDTO = {
          ...nextConfig,
          updated_at: new Date().toISOString(),
        };
        siteConfig = updated;

        const syncBannerLocale = (
          list: BannerDTO[],
          localeCode: "en" | "hi"
        ) => {
          const hero = list.find((b) => b.placement === "HOME_HERO");
          if (hero) {
            hero.overline =
              localeCode === "hi"
                ? updated.hero_eyebrow_hi
                : updated.hero_eyebrow_en;
            const l1 =
              localeCode === "hi"
                ? updated.hero_headline_line1_hi
                : updated.hero_headline_line1_en;
            const l2 =
              localeCode === "hi"
                ? updated.hero_headline_line2_hi
                : updated.hero_headline_line2_en;
            hero.title = [l1, l2].filter(Boolean).join("\n") || hero.title;
            hero.body =
              localeCode === "hi"
                ? updated.hero_subtitle_hi
                : updated.hero_subtitle_en;
            hero.cta_label =
              localeCode === "hi"
                ? updated.hero_cta_label_hi
                : updated.hero_cta_label_en;
            hero.cta_href = updated.hero_cta_href;
            hero.media_url =
              updated.hero_desktop_url || "/images/hero-lineup.jpg";
            hero.mobile_media_url = updated.hero_mobile_url ?? null;
            hero.focal_point = updated.hero_focal_point;
            hero.headroom_crop_pct = updated.hero_headroom_crop_pct;
            hero.edge_blend = updated.hero_edge_blend;
          }
          const ribbon = list.find((b) => b.placement === "ANNOUNCEMENT_RIBBON");
          if (ribbon) {
            ribbon.is_active = updated.announcement_enabled;
            ribbon.title =
              localeCode === "hi"
                ? updated.announcement_hi
                : updated.announcement_en;
          }
        };

        syncBannerLocale(bannersEn, "en");
        syncBannerLocale(bannersHi, "hi");

        staffAuditLogs.unshift({
          id: staffAuditLogs.length + 1,
          staff_user_id: staff.id,
          staff_name: staff.full_name,
          staff_role: staff.role,
          action: "SITE_CONFIG_UPDATED",
          entity_type: "SITE_CONFIG",
          entity_id: null,
          before_json: null,
          after_json: {
            announcement_enabled: updated.announcement_enabled,
            hero_desktop_url: updated.hero_desktop_url ?? null,
            nav_count: updated.nav_items.length,
            section_count: updated.homepage_sections.length,
          },
          created_at: new Date().toISOString(),
        });

        persistState();
        return structuredClone(siteConfig);
      },

      updateProductGallery: async (productId, media) => {
        const staff = resolveCurrentStaff();
        if (!staff) {
          throw new PetalsApiError({
            status: 401,
            code: "STAFF_AUTH_REQUIRED",
            message: "Staff session required.",
            correlationId: crypto.randomUUID(),
          });
        }
        const target = products.find((p) => p.id === productId);
        if (!target) {
          throw new PetalsApiError({
            status: 404,
            code: "NOT_FOUND",
            message: "Product not found.",
            correlationId: crypto.randomUUID(),
          });
        }
        const defaultColor =
          target.media[0]?.color_display_name ?? "Studio Default";
        const sorted: ProductDetailDTO["media"] = [...media]
          .sort((a, b) => a.sort_order - b.sort_order)
          .map((item, idx) => ({
            id: `media-${productId.slice(0, 8)}-${idx + 1}`,
            color_display_name: defaultColor,
            media_type: "IMAGE",
            url: item.url,
            s3_object_key: `studio/${productId.slice(0, 8)}-${idx + 1}.webp`,
            alt_text: item.alt_text || target.title,
            shot_role: (item.is_primary || idx === 0
              ? "HERO_FRONT"
              : idx === 1
                ? "THREE_QUARTER"
                : "BACK") as ProductDetailDTO["media"][number]["shot_role"],
            aspect_ratio: "4:5",
            sort_order: idx + 1,
          }));

        if (sorted.length > 0) {
          target.media = sorted;
          homepageSectionsEn = buildSeedHomepageSections(
            "en",
            products.map((p) => toProductCard(p))
          );
          homepageSectionsHi = buildSeedHomepageSections(
            "hi",
            products.map((p) =>
              toProductCard(localizeProductDetail(p, "hi"), "hi")
            )
          );
        }

        staffAuditLogs.unshift({
          id: staffAuditLogs.length + 1,
          staff_user_id: staff.id,
          staff_name: staff.full_name,
          staff_role: staff.role,
          action: "PRODUCT_GALLERY_UPDATED",
          entity_type: "PRODUCT",
          entity_id: productId,
          before_json: null,
          after_json: { media_count: target.media.length },
          created_at: new Date().toISOString(),
        });

        persistState();
        return structuredClone(target);
      },

      listProductsAdmin: async (options) => {
        syncProductsFromStorage();
        const includeArchived = options?.includeArchived ?? true;
        return structuredClone(
          includeArchived
            ? products
            : products.filter((p) => p.status !== "ARCHIVED")
        );
      },

      isProductReferenced: async (productId) => {
        const target = products.find((p) => p.id === productId);
        const variantIds = new Set(target?.variants.map((v) => v.id) ?? []);
        const stylePrefix = target?.style_code ?? "";
        const matchingOrders = orders.filter((o) =>
          o.items.some(
            (item) =>
              variantIds.has(item.variant_id) ||
              (stylePrefix.length > 0 &&
                item.sku_snapshot.startsWith(stylePrefix))
          )
        );
        const orderIds = new Set(matchingOrders.map((o) => o.id));
        const returnCount = returnsList.filter((r) =>
          orderIds.has(r.order_id)
        ).length;
        return {
          referenced: matchingOrders.length > 0 || returnCount > 0,
          orderCount: matchingOrders.length,
          returnCount,
        };
      },

      archiveProduct: async (productId) => {
        const staff = resolveCurrentStaff();
        if (!staff) {
          throw new PetalsApiError({
            status: 401,
            code: "STAFF_AUTH_REQUIRED",
            message: "Staff session required.",
            correlationId: crypto.randomUUID(),
          });
        }
        const target = products.find((p) => p.id === productId);
        if (!target) {
          throw new PetalsApiError({
            status: 404,
            code: "NOT_FOUND",
            message: "Product not found.",
            correlationId: crypto.randomUUID(),
          });
        }

        if (!canPublishDirectly(staff, "catalog:publish")) {
          const proposal: MerchandisingProposalDTO = {
            id: crypto.randomUUID(),
            proposed_by_staff_id: staff.id,
            proposed_by_name: staff.full_name,
            permission_required: "catalog:publish",
            entity_type: "PRODUCT",
            entity_id: target.id,
            title: `Archive Product: ${target.style_code} — ${target.title}`,
            proposal_payload_json: {
              action: "ARCHIVE",
              product: { ...target, status: "ARCHIVED" },
            },
            status: "PENDING_REVIEW",
            reviewed_by_owner_id: null,
            review_notes: null,
            reviewed_at: null,
            created_at: new Date().toISOString(),
          };
          merchandisingProposals.unshift(proposal);
          persistState();
          return { mode: "PROPOSAL_SUBMITTED", proposal: structuredClone(proposal) };
        }

        target.status = "ARCHIVED";
        for (const row of inventoryRows) {
          if (row.product_id === productId) row.status = "ARCHIVED";
        }
        cartItems = cartItems.filter((item) => item.product_id !== productId);
        rebuildHomepageSections();
        appendAuditLog({
          staff,
          action: "PRODUCT_ARCHIVED",
          entityType: "PRODUCT",
          entityId: productId,
          beforeJson: { status: "ACTIVE" },
          afterJson: { status: "ARCHIVED" },
        });
        persistState();
        return { mode: "ARCHIVED", product: structuredClone(target) };
      },

      restoreProduct: async (productId) => {
        const staff = resolveCurrentStaff();
        if (!staff) {
          throw new PetalsApiError({
            status: 401,
            code: "STAFF_AUTH_REQUIRED",
            message: "Staff session required.",
            correlationId: crypto.randomUUID(),
          });
        }
        const target = products.find((p) => p.id === productId);
        if (!target) {
          throw new PetalsApiError({
            status: 404,
            code: "NOT_FOUND",
            message: "Product not found.",
            correlationId: crypto.randomUUID(),
          });
        }

        if (!canPublishDirectly(staff, "catalog:publish")) {
          const proposal: MerchandisingProposalDTO = {
            id: crypto.randomUUID(),
            proposed_by_staff_id: staff.id,
            proposed_by_name: staff.full_name,
            permission_required: "catalog:publish",
            entity_type: "PRODUCT",
            entity_id: target.id,
            title: `Restore Product: ${target.style_code} — ${target.title}`,
            proposal_payload_json: {
              action: "RESTORE",
              product: { ...target, status: "ACTIVE" },
            },
            status: "PENDING_REVIEW",
            reviewed_by_owner_id: null,
            review_notes: null,
            reviewed_at: null,
            created_at: new Date().toISOString(),
          };
          merchandisingProposals.unshift(proposal);
          persistState();
          return { mode: "PROPOSAL_SUBMITTED", proposal: structuredClone(proposal) };
        }

        target.status = "ACTIVE";
        target.published_at = new Date().toISOString();
        for (const row of inventoryRows) {
          if (row.product_id === productId) row.status = "ACTIVE";
        }
        rebuildHomepageSections();
        appendAuditLog({
          staff,
          action: "PRODUCT_RESTORED",
          entityType: "PRODUCT",
          entityId: productId,
          beforeJson: { status: "ARCHIVED" },
          afterJson: { status: "ACTIVE" },
        });
        persistState();
        return { mode: "RESTORED", product: structuredClone(target) };
      },

      deleteProductPermanently: async (productId) => {
        const staff = resolveCurrentStaff();
        if (!staff || !canPublishDirectly(staff, "catalog:publish")) {
          throw new PetalsApiError({
            status: 403,
            code: "FORBIDDEN",
            message:
              "Only Owner or staff with catalog:publish may permanently delete products.",
            correlationId: crypto.randomUUID(),
          });
        }
        const target = products.find((p) => p.id === productId);
        const variantIds = new Set(target?.variants.map((v) => v.id) ?? []);
        const stylePrefix = target?.style_code ?? "";
        const hasOrders = orders.some((o) =>
          o.items.some(
            (item) =>
              variantIds.has(item.variant_id) ||
              (stylePrefix.length > 0 &&
                item.sku_snapshot.startsWith(stylePrefix))
          )
        );
        if (hasOrders) {
          throw new PetalsApiError({
            status: 409,
            code: "PRODUCT_REFERENCED",
            message:
              "Cannot permanently delete a product linked to historical orders or returns. Use Archive instead.",
            correlationId: crypto.randomUUID(),
          });
        }

        const idx = products.findIndex((p) => p.id === productId);
        if (idx < 0) {
          return { deleted: false };
        }
        const [removed] = products.splice(idx, 1);
        for (let i = inventoryRows.length - 1; i >= 0; i--) {
          if (inventoryRows[i]!.product_id === productId) {
            inventoryRows.splice(i, 1);
          }
        }
        cartItems = cartItems.filter((item) => item.product_id !== productId);
        rebuildHomepageSections();
        appendAuditLog({
          staff,
          action: "PRODUCT_DELETED_PERMANENTLY",
          entityType: "PRODUCT",
          entityId: productId,
          beforeJson: { slug: removed?.slug, title: removed?.title },
          afterJson: null,
        });
        persistState();
        return { deleted: true };
      },

      listOrdersAdmin: async () => {
        if (typeof window !== "undefined") {
          try {
            const raw = window.localStorage.getItem(MOCK_STOREFRONT_STORAGE_KEY);
            if (raw) {
              const parsed = JSON.parse(
                raw
              ) as Partial<PersistedMockStorefrontState>;
              if (Array.isArray(parsed.orders)) {
                const persistedIds = new Set(parsed.orders.map((o) => o.id));
                const missingSeeds = structuredClone(SEED_ORDERS).filter(
                  (seed) => !persistedIds.has(seed.id)
                );
                orders = [...parsed.orders, ...missingSeeds];
              }
            }
          } catch {
            // Keep in-memory orders
          }
        }
        const defaultAddr = addresses[0] ?? SEED_ADDRESSES[0]!;
        return orders.map((order) =>
          structuredClone(enrichOrderSlipDefaults(order, defaultAddr))
        );
      },

      updateOrderFulfillmentStatus: async (orderId, input) => {
        const staff = resolveCurrentStaff();
        if (!staff) {
          throw new PetalsApiError({
            status: 401,
            code: "STAFF_AUTH_REQUIRED",
            message: "Approved staff sign-in is required to update orders.",
            correlationId: crypto.randomUUID(),
          });
        }
        const target = orders.find((o) => o.id === orderId);
        if (!target) {
          throw new PetalsApiError({
            status: 404,
            code: "ORDER_NOT_FOUND",
            message: "Order not found.",
            correlationId: crypto.randomUUID(),
          });
        }
        const nowIso = new Date().toISOString();
        const beforeSnap = {
          order_status: target.order_status,
          payment_verification_status: target.payment_verification_status,
        };
        if (input.payment_verification_status) {
          target.payment_verification_status =
            input.payment_verification_status;
          if (input.payment_verification_status === "VERIFIED") {
            target.payment_verified_at = nowIso;
            target.payment_verified_by_staff_name = staff.full_name;
            if (target.order_status === "PENDING_PAYMENT_VERIFICATION") {
              target.order_status = "CONFIRMED";
            }
          }
        }
        if (input.order_status) {
          target.order_status = input.order_status;
          if (input.order_status === "PACKED") target.packed_at = nowIso;
          if (input.order_status === "IN_TRANSIT") {
            target.dispatched_at = nowIso;
          }
        }
        if (target.shipments[0]) {
          if (input.awb_number) {
            target.shipments[0].awb_number = input.awb_number;
          }
          if (input.carrier_code) {
            target.shipments[0].carrier_code = input.carrier_code;
          }
          target.shipments[0].shipment_status = target.order_status;
          target.shipments[0].updated_at = nowIso;
        }
        appendAuditLog({
          staff,
          action: "ORDER_FULFILLMENT_UPDATED",
          entityType: "ORDER",
          entityId: orderId,
          beforeJson: beforeSnap,
          afterJson: {
            order_status: target.order_status,
            payment_verification_status: target.payment_verification_status,
          },
        });
        persistState();
        const defaultAddr = addresses[0] ?? SEED_ADDRESSES[0]!;
        return structuredClone(enrichOrderSlipDefaults(target, defaultAddr));
      },
    },
  };
}
