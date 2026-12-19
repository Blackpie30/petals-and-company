import { z } from "zod";
import {
  AdminInventoryRowSchema,
  AIChatResponseSchema,
  AuthSessionSchema,
  BannerSchema,
  CartSchema,
  CatalogSearchResponseSchema,
  CategorySchema,
  CheckoutSessionSchema,
  ConsentRecordSchema,
  CustomerAddressSchema,
  CustomerProfileSchema,
  DataPrincipalRequestSchema,
  ExcelImportJobSchema,
  HomepageSectionSchema,
  InventoryStreamEventSchema,
  MerchandisingProposalSchema,
  OrderSchema,
  OrphanMediaAssetSchema,
  OutboundMessageLogSchema,
  OwnerFinanceSummarySchema,
  ProductDetailSchema,
  QrCampaignSchema,
  ReturnDossierSchema,
  ReturnEligibilityResponseSchema,
  ReturnRequestSchema,
  ServiceabilitySchema,
  SiteConfigSchema,
  StaffAuditLogSchema,
  StaffUserSchema,
  StudioActionResponseSchema,
  SupportConversationSchema,
  SupportPresetChipSchema,
  SupportPresetTriggerResponseSchema,
  UnifiedLoginResponseSchema,
  VariantPriceHistoryEntrySchema,
} from "@/contracts";
import { getApiBaseUrl } from "../config";
import { apiFetch } from "./http-client";
import type { PetalsApiClient } from "./types";

export function createLiveApiClient(): PetalsApiClient {
  return {
    catalog: {
      getCategories: (locale) =>
        apiFetch("/catalog/categories", {
          query: { locale },
          schema: z.array(CategorySchema),
        }),
      getBanners: (locale) =>
        apiFetch("/catalog/banners", {
          query: { locale },
          schema: z.array(BannerSchema),
        }),
      getHomepageSections: (locale) =>
        apiFetch("/catalog/homepage-sections", {
          query: { locale },
          schema: z.array(HomepageSectionSchema),
        }),
      getSiteConfig: () =>
        apiFetch("/catalog/site-config", {
          schema: SiteConfigSchema,
        }),
      searchCatalog: (query) =>
        apiFetch("/catalog/search", {
          query: query as Record<
            string,
            string | number | boolean | string[] | undefined
          >,
          schema: CatalogSearchResponseSchema,
        }),
      getProductBySlug: async (slug, locale) => {
        return apiFetch(`/catalog/products/${encodeURIComponent(slug)}`, {
          query: { locale },
          schema: ProductDetailSchema,
        });
      },
      getQrCampaign: (shortCode) =>
        apiFetch(`/qr/${encodeURIComponent(shortCode)}`, {
          schema: QrCampaignSchema.nullable(),
        }),
    },

    inventoryStream: {
      subscribe: (productId, onEvent) => {
        if (typeof EventSource === "undefined") {
          return () => {};
        }
        const source = new EventSource(
          `${getApiBaseUrl()}/stream/inventory?product_id=${encodeURIComponent(productId)}`,
          { withCredentials: true }
        );
        source.onmessage = (msg) => {
          try {
            const parsed = InventoryStreamEventSchema.safeParse(
              JSON.parse(msg.data)
            );
            if (parsed.success) {
              onEvent(parsed.data);
            }
          } catch {
            // Ignore malformed heartbeat payloads
          }
        };
        return () => {
          source.close();
        };
      },
    },

    serviceability: {
      checkPincode: (pincode, options) =>
        apiFetch(`/serviceability/${encodeURIComponent(pincode)}`, {
          query: {
            sku: options?.sku,
            cart_value_paise: options?.cartValuePaise,
          },
          schema: ServiceabilitySchema,
        }),
    },

    identity: {
      getCurrentCustomer: () =>
        apiFetch("/account/me", {
          schema: CustomerProfileSchema.nullable(),
        }),
      loginWithEmail: (input) =>
        apiFetch("/auth/login-email", {
          method: "POST",
          body: input,
          schema: AuthSessionSchema,
        }),
      loginUnified: (input) =>
        apiFetch("/auth/login-unified", {
          method: "POST",
          body: input,
          schema: UnifiedLoginResponseSchema,
        }),
      completeUnifiedStaffMfa: (input) =>
        apiFetch("/auth/login-unified/mfa", {
          method: "POST",
          body: input,
          schema: StaffUserSchema,
        }),
      registerWithEmail: (input) =>
        apiFetch("/auth/register-email", {
          method: "POST",
          body: input,
          schema: AuthSessionSchema,
        }),
      updateProfile: (input) =>
        apiFetch("/account/me", {
          method: "PATCH",
          body: input,
          schema: CustomerProfileSchema,
        }),
      sendOtp: (input) =>
        apiFetch("/auth/otp/send", {
          method: "POST",
          body: input,
          schema: z.object({
            request_id: z.uuid(),
            expires_in_sec: z.number().int().positive(),
          }),
        }),
      verifyOtp: (input) =>
        apiFetch("/auth/otp/verify", {
          method: "POST",
          body: input,
          schema: AuthSessionSchema,
        }),
      logout: () =>
        apiFetch("/auth/logout", {
          method: "POST",
        }),
      listAddresses: () =>
        apiFetch("/account/addresses", {
          schema: z.array(CustomerAddressSchema),
        }),
      createAddress: (input) =>
        apiFetch("/account/addresses", {
          method: "POST",
          body: input,
          schema: CustomerAddressSchema,
        }),
      updateAddress: (addressId, input) =>
        apiFetch(`/account/addresses/${encodeURIComponent(addressId)}`, {
          method: "PATCH",
          body: input,
          schema: CustomerAddressSchema,
        }),
      deleteAddress: (addressId) =>
        apiFetch(`/account/addresses/${encodeURIComponent(addressId)}`, {
          method: "DELETE",
        }),
      listConsents: () =>
        apiFetch("/account/consents", {
          schema: z.array(ConsentRecordSchema),
        }),
      updateConsents: (input) =>
        apiFetch("/account/consents", {
          method: "POST",
          body: input,
          schema: z.array(ConsentRecordSchema),
        }),
      listDataPrincipalRequests: () =>
        apiFetch("/account/dpdp-requests", {
          schema: z.array(DataPrincipalRequestSchema),
        }),
      submitDataPrincipalRequest: (input) =>
        apiFetch("/account/dpdp-requests", {
          method: "POST",
          body: input,
          schema: DataPrincipalRequestSchema,
        }),
    },

    cartCheckout: {
      getCart: (placeOfSupplyCode) =>
        apiFetch("/cart", {
          query: { place_of_supply_code: placeOfSupplyCode },
          schema: CartSchema,
        }),
      addItem: (variantId, qty = 1) =>
        apiFetch("/cart/items", {
          method: "POST",
          body: { variant_id: variantId, qty },
          schema: CartSchema,
        }),
      updateItemQty: (itemId, qty) =>
        apiFetch(`/cart/items/${encodeURIComponent(itemId)}`, {
          method: "PATCH",
          body: { qty },
          schema: CartSchema,
        }),
      removeItem: (itemId) =>
        apiFetch(`/cart/items/${encodeURIComponent(itemId)}`, {
          method: "DELETE",
          schema: CartSchema,
        }),
      applyTender: (input) =>
        apiFetch("/cart/apply-tender", {
          method: "POST",
          body: input,
          schema: CartSchema,
        }),
      createCheckoutSession: (input) =>
        apiFetch("/checkout/sessions", {
          method: "POST",
          body: input,
          schema: CheckoutSessionSchema,
        }),
      confirmOrder: (input) =>
        apiFetch("/checkout/confirm", {
          method: "POST",
          body: input,
          schema: OrderSchema,
        }),
    },

    ordersReturns: {
      listOrders: () =>
        apiFetch("/orders", {
          schema: z.array(OrderSchema),
        }),
      getOrderById: (orderId) =>
        apiFetch(`/orders/${encodeURIComponent(orderId)}`, {
          schema: OrderSchema.nullable(),
        }),
      validateReturnEligibility: (input) =>
        apiFetch("/returns/validate-eligibility", {
          method: "POST",
          body: input,
          schema: ReturnEligibilityResponseSchema,
        }),
      createReturnRequest: (input) =>
        apiFetch("/returns", {
          method: "POST",
          body: input,
          schema: ReturnRequestSchema,
        }),
      listCustomerReturns: () =>
        apiFetch("/returns", {
          schema: z.array(ReturnRequestSchema),
        }),
    },

    care: {
      listPresetChips: () =>
        apiFetch("/support/presets", {
          schema: z.array(SupportPresetChipSchema),
        }),
      triggerPreset: (presetKey, locale) =>
        apiFetch("/support/preset-trigger", {
          method: "POST",
          body: { preset_key: presetKey, locale },
          schema: SupportPresetTriggerResponseSchema,
        }),
      sendAiMessage: (input) =>
        apiFetch("/support/ai-chat", {
          method: "POST",
          body: input,
          schema: AIChatResponseSchema,
        }),
      escalateConversation: (input) =>
        apiFetch("/support/escalate", {
          method: "POST",
          body: input,
          schema: SupportConversationSchema,
        }),
      listConversations: () =>
        apiFetch("/support/conversations", {
          schema: z.array(SupportConversationSchema),
        }),
    },

    telemetry: {
      sendEngagementBatch: (batch) =>
        apiFetch("/telemetry/engagement", {
          method: "POST",
          body: batch,
          schema: z.object({ accepted: z.number().int().nonnegative() }),
        }),
    },

    admin: {
      getCurrentStaff: () =>
        apiFetch("/admin/me", {
          schema: StaffUserSchema.nullable(),
        }),
      loginStaff: (input) =>
        apiFetch("/admin/auth/login", {
          method: "POST",
          body: input,
          schema: StaffUserSchema,
        }),
      logoutStaff: () =>
        apiFetch("/admin/auth/logout", {
          method: "POST",
        }),
      listStaffUsers: () =>
        apiFetch("/admin/owner/staff", {
          schema: z.array(StaffUserSchema),
        }),
      updateStaffApproval: (staffId, input) =>
        apiFetch(`/admin/owner/staff/${encodeURIComponent(staffId)}/approval`, {
          method: "PATCH",
          body: input,
          schema: StaffUserSchema,
        }),
      updateStaffPermissions: (staffId, input) =>
        apiFetch(
          `/admin/owner/staff/${encodeURIComponent(staffId)}/permissions`,
          {
            method: "PATCH",
            body: input,
            schema: StaffUserSchema,
          }
        ),
      executeStudioAction: (input) =>
        apiFetch("/admin/studio/actions", {
          method: "POST",
          body: input,
          schema: StudioActionResponseSchema,
        }),
      listStudioProposals: () =>
        apiFetch("/admin/studio/proposals", {
          schema: z.array(MerchandisingProposalSchema),
        }),
      reviewStudioProposal: (proposalId, input) =>
        apiFetch(
          `/admin/studio/proposals/${encodeURIComponent(proposalId)}/decision`,
          {
            method: "POST",
            body: input,
            schema: MerchandisingProposalSchema,
          }
        ),
      listStaffAuditLogs: () =>
        apiFetch("/admin/owner/audit-logs", {
          schema: z.array(StaffAuditLogSchema),
        }),
      listVariantPriceHistory: () =>
        apiFetch("/admin/studio/price-history", {
          schema: z.array(VariantPriceHistoryEntrySchema),
        }),
      listInventory: (locale = "en") =>
        apiFetch("/admin/inventory", {
          query: { locale },
          schema: z.array(AdminInventoryRowSchema),
        }),
      adjustInventoryQty: (input) =>
        apiFetch("/admin/inventory/adjust", {
          method: "PATCH",
          body: input,
          schema: AdminInventoryRowSchema,
        }),
      runExcelImport: (input) =>
        apiFetch("/admin/inventory/excel-import", {
          method: "POST",
          body: input,
          schema: ExcelImportJobSchema,
        }),
      listExcelImportJobs: () =>
        apiFetch("/admin/inventory/excel-import/jobs", {
          schema: z.array(ExcelImportJobSchema),
        }),
      reviewExcelImportJob: (jobId, input) =>
        apiFetch(`/admin/inventory/excel-import/${encodeURIComponent(jobId)}/review`, {
          method: "POST",
          body: input,
          schema: ExcelImportJobSchema,
        }),
      listOrphanMedia: () =>
        apiFetch("/admin/media/staging", {
          schema: z.array(OrphanMediaAssetSchema),
        }),
      bindOrphanMedia: (assetId, productId) =>
        apiFetch(`/admin/media/staging/${encodeURIComponent(assetId)}/bind`, {
          method: "POST",
          body: { product_id: productId },
          schema: OrphanMediaAssetSchema,
        }),
      listReturnsAdmin: () =>
        apiFetch("/admin/returns", {
          schema: z.array(ReturnRequestSchema),
        }),
      getReturnDossier: (returnId) =>
        apiFetch(`/admin/returns/${encodeURIComponent(returnId)}/dossier`, {
          schema: ReturnDossierSchema,
        }),
      submitReturnDecision: (returnId, input) =>
        apiFetch(`/admin/returns/${encodeURIComponent(returnId)}/decision`, {
          method: "POST",
          body: input,
          schema: ReturnDossierSchema,
        }),
      replySupportConversation: (conversationId, input) =>
        apiFetch(`/admin/support/${encodeURIComponent(conversationId)}/reply`, {
          method: "POST",
          body: input,
          schema: SupportConversationSchema,
        }),
      getOwnerFinanceSummary: () =>
        apiFetch("/admin/owner/finance/summary", {
          schema: OwnerFinanceSummarySchema,
        }),
      listOutboundMessageLogs: () =>
        apiFetch("/admin/messages/logs", {
          schema: z.array(OutboundMessageLogSchema),
        }),
      dispatchCustomerMessage: (input) =>
        apiFetch("/admin/messages/dispatch", {
          method: "POST",
          body: input,
          schema: OutboundMessageLogSchema,
        }),
      getSiteConfig: () =>
        apiFetch("/admin/site-config", {
          schema: SiteConfigSchema,
        }),
      updateSiteConfig: (config) =>
        apiFetch("/admin/site-config", {
          method: "PUT",
          body: config,
          schema: SiteConfigSchema,
        }),
      updateProductGallery: (productId, media) =>
        apiFetch(`/admin/products/${encodeURIComponent(productId)}/gallery`, {
          method: "PUT",
          body: { media },
          schema: ProductDetailSchema,
        }),
      listProductsAdmin: (options) =>
        apiFetch("/admin/products", {
          query: options?.includeArchived ? { include_archived: "true" } : undefined,
          schema: z.array(ProductDetailSchema),
        }),
      isProductReferenced: (productId) =>
        apiFetch(`/admin/products/${encodeURIComponent(productId)}/references`, {
          schema: z.object({
            referenced: z.boolean(),
            orderCount: z.number().int().nonnegative(),
            returnCount: z.number().int().nonnegative(),
          }),
        }),
      archiveProduct: (productId) =>
        apiFetch(`/admin/products/${encodeURIComponent(productId)}/archive`, {
          method: "POST",
          schema: z.object({
            mode: z.enum(["ARCHIVED", "PROPOSAL_SUBMITTED"]),
            product: ProductDetailSchema.optional(),
            proposal: MerchandisingProposalSchema.optional(),
          }),
        }),
      restoreProduct: (productId) =>
        apiFetch(`/admin/products/${encodeURIComponent(productId)}/restore`, {
          method: "POST",
          schema: z.object({
            mode: z.enum(["RESTORED", "PROPOSAL_SUBMITTED"]),
            product: ProductDetailSchema.optional(),
            proposal: MerchandisingProposalSchema.optional(),
          }),
        }),
      deleteProductPermanently: (productId) =>
        apiFetch(`/admin/products/${encodeURIComponent(productId)}`, {
          method: "DELETE",
          schema: z.object({ deleted: z.boolean() }),
        }),
      listOrdersAdmin: () =>
        apiFetch("/admin/orders", {
          schema: z.array(OrderSchema),
        }),
      updateOrderFulfillmentStatus: (orderId, input) =>
        apiFetch(`/admin/orders/${encodeURIComponent(orderId)}/status`, {
          method: "PATCH",
          body: JSON.stringify(input),
          schema: OrderSchema,
        }),
    },
  };
}
