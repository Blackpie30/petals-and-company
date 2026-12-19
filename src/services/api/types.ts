import type {
  AdminInventoryRowDTO,
  AIChatRequest,
  AIChatResponseDTO,
  ApplyTenderRequest,
  AuthOtpSendRequest,
  AuthOtpVerifyRequest,
  AuthSessionDTO,
  BannerDTO,
  CartDTO,
  CatalogSearchQuery,
  CatalogSearchResponseDTO,
  CategoryDTO,
  CheckoutSessionDTO,
  CheckoutSessionRequest,
  ConfirmCheckoutOrderRequest,
  ConsentRecordDTO,
  ConsentUpdateRequest,
  CreateDataPrincipalRequestInput,
  CreateReturnRequestInput,
  CustomerAddressDTO,
  CustomerProfileDTO,
  DataPrincipalRequestDTO,
  EmailLoginRequest,
  EmailRegisterRequest,
  EngagementBeaconBatch,
  EscalateSupportRequest,
  ExcelBatchReviewRequest,
  ExcelImportJobDTO,
  HomepageSectionDTO,
  InventoryStreamEvent,
  Locale,
  MerchandisingProposalDTO,
  OrderDTO,
  OrphanMediaAssetDTO,
  OutboundMessageDispatchRequest,
  OutboundMessageLogDTO,
  OwnerFinanceSummaryDTO,
  ProductDetailDTO,
  QrCampaignDTO,
  ReplySupportConversationInput,
  ReturnDecisionRequest,
  ReturnDossierDTO,
  ReturnEligibilityRequest,
  ReturnEligibilityResponseDTO,
  ReturnRequestDTO,
  ServiceabilityDTO,
  SiteConfigDTO,
  StaffAuditLogDTO,
  StaffLoginRequest,
  StaffUserDTO,
  StudioActionRequest,
  StudioActionResponseDTO,
  SupportConversationDTO,
  SupportPresetChipDTO,
  SupportPresetTriggerResponseDTO,
  UpdateCustomerProfileInput,
  UpdateStaffApprovalRequest,
  UpdateStaffPermissionsRequest,
  UpsertCustomerAddressInput,
  VariantPriceHistoryEntryDTO,
} from "@/contracts";

export interface CatalogService {
  getCategories(locale: Locale): Promise<CategoryDTO[]>;
  getBanners(locale: Locale): Promise<BannerDTO[]>;
  getHomepageSections(locale: Locale): Promise<HomepageSectionDTO[]>;
  getSiteConfig(): Promise<SiteConfigDTO>;
  searchCatalog(
    query: Partial<CatalogSearchQuery>
  ): Promise<CatalogSearchResponseDTO>;
  getProductBySlug(
    slug: string,
    locale: Locale
  ): Promise<ProductDetailDTO | null>;
  getQrCampaign(shortCode: string): Promise<QrCampaignDTO | null>;
}

export interface InventoryStreamService {
  subscribe(
    productId: string,
    onEvent: (event: InventoryStreamEvent) => void
  ): () => void;
}

export interface ServiceabilityService {
  checkPincode(
    pincode: string,
    options?: { sku?: string; cartValuePaise?: number }
  ): Promise<ServiceabilityDTO>;
}

export interface IdentityService {
  getCurrentCustomer(): Promise<CustomerProfileDTO | null>;
  loginWithEmail(input: EmailLoginRequest): Promise<AuthSessionDTO>;
  loginUnified(input: import("@/contracts").UnifiedLoginRequest): Promise<import("@/contracts").UnifiedLoginResponseDTO>;
  completeUnifiedStaffMfa(
    input: import("@/contracts").UnifiedStaffMfaRequest
  ): Promise<StaffUserDTO>;
  registerWithEmail(input: EmailRegisterRequest): Promise<AuthSessionDTO>;
  updateProfile(input: UpdateCustomerProfileInput): Promise<CustomerProfileDTO>;
  sendOtp(
    input: AuthOtpSendRequest
  ): Promise<{ request_id: string; expires_in_sec: number }>;
  verifyOtp(input: AuthOtpVerifyRequest): Promise<AuthSessionDTO>;
  logout(): Promise<void>;
  listAddresses(): Promise<CustomerAddressDTO[]>;
  createAddress(input: UpsertCustomerAddressInput): Promise<CustomerAddressDTO>;
  updateAddress(
    addressId: string,
    input: Partial<UpsertCustomerAddressInput>
  ): Promise<CustomerAddressDTO>;
  deleteAddress(addressId: string): Promise<void>;
  listConsents(): Promise<ConsentRecordDTO[]>;
  updateConsents(input: ConsentUpdateRequest): Promise<ConsentRecordDTO[]>;
  listDataPrincipalRequests(): Promise<DataPrincipalRequestDTO[]>;
  submitDataPrincipalRequest(
    input: CreateDataPrincipalRequestInput
  ): Promise<DataPrincipalRequestDTO>;
}

export interface CartCheckoutService {
  getCart(placeOfSupplyCode?: string): Promise<CartDTO>;
  addItem(variantId: string, qty?: number): Promise<CartDTO>;
  updateItemQty(itemId: string, qty: number): Promise<CartDTO>;
  removeItem(itemId: string): Promise<CartDTO>;
  applyTender(input: ApplyTenderRequest): Promise<CartDTO>;
  createCheckoutSession(
    input: CheckoutSessionRequest
  ): Promise<CheckoutSessionDTO>;
  confirmOrder(input: ConfirmCheckoutOrderRequest): Promise<OrderDTO>;
}

export interface OrdersReturnsService {
  listOrders(): Promise<OrderDTO[]>;
  getOrderById(orderId: string): Promise<OrderDTO | null>;
  validateReturnEligibility(
    input: ReturnEligibilityRequest
  ): Promise<ReturnEligibilityResponseDTO>;
  createReturnRequest(
    input: CreateReturnRequestInput
  ): Promise<ReturnRequestDTO>;
  listCustomerReturns(): Promise<ReturnRequestDTO[]>;
}

export interface CareService {
  listPresetChips(): Promise<SupportPresetChipDTO[]>;
  triggerPreset(
    presetKey: string,
    locale: Locale
  ): Promise<SupportPresetTriggerResponseDTO>;
  sendAiMessage(input: AIChatRequest): Promise<AIChatResponseDTO>;
  escalateConversation(
    input: EscalateSupportRequest
  ): Promise<SupportConversationDTO>;
  listConversations(): Promise<SupportConversationDTO[]>;
}

export interface TelemetryService {
  sendEngagementBatch(batch: EngagementBeaconBatch): Promise<{ accepted: number }>;
}

export interface AdminService {
  getCurrentStaff(): Promise<StaffUserDTO | null>;
  loginStaff(input: StaffLoginRequest): Promise<StaffUserDTO>;
  logoutStaff(): Promise<void>;
  listStaffUsers(): Promise<StaffUserDTO[]>;
  updateStaffApproval(
    staffId: string,
    input: UpdateStaffApprovalRequest
  ): Promise<StaffUserDTO>;
  updateStaffPermissions(
    staffId: string,
    input: UpdateStaffPermissionsRequest
  ): Promise<StaffUserDTO>;
  executeStudioAction(
    input: StudioActionRequest
  ): Promise<StudioActionResponseDTO>;
  listStudioProposals(): Promise<MerchandisingProposalDTO[]>;
  reviewStudioProposal(
    proposalId: string,
    input: {
      decision: "APPROVED_PUBLISHED" | "REJECTED";
      review_notes?: string;
    }
  ): Promise<MerchandisingProposalDTO>;
  listStaffAuditLogs(): Promise<StaffAuditLogDTO[]>;
  listVariantPriceHistory(): Promise<VariantPriceHistoryEntryDTO[]>;
  listInventory(locale?: Locale): Promise<AdminInventoryRowDTO[]>;
  adjustInventoryQty(input: {
    variant_id: string;
    node_id: string;
    delta_qty: number;
    expected_version: number;
  }): Promise<AdminInventoryRowDTO>;
  runExcelImport(input: {
    filename: string;
    mode: "DRY_RUN" | "COMMIT";
  }): Promise<ExcelImportJobDTO>;
  listExcelImportJobs(): Promise<ExcelImportJobDTO[]>;
  reviewExcelImportJob(
    jobId: string,
    input: ExcelBatchReviewRequest
  ): Promise<ExcelImportJobDTO>;
  listOrphanMedia(): Promise<OrphanMediaAssetDTO[]>;
  bindOrphanMedia(
    assetId: string,
    productId: string
  ): Promise<OrphanMediaAssetDTO>;
  listReturnsAdmin(): Promise<ReturnRequestDTO[]>;
  getReturnDossier(returnId: string): Promise<ReturnDossierDTO>;
  submitReturnDecision(
    returnId: string,
    input: ReturnDecisionRequest
  ): Promise<ReturnDossierDTO>;
  replySupportConversation(
    conversationId: string,
    input: ReplySupportConversationInput
  ): Promise<SupportConversationDTO>;
  getOwnerFinanceSummary(): Promise<OwnerFinanceSummaryDTO>;
  listOutboundMessageLogs(): Promise<OutboundMessageLogDTO[]>;
  dispatchCustomerMessage(
    input: OutboundMessageDispatchRequest
  ): Promise<OutboundMessageLogDTO>;
  getSiteConfig(): Promise<SiteConfigDTO>;
  updateSiteConfig(config: SiteConfigDTO): Promise<SiteConfigDTO>;
  updateProductGallery(
    productId: string,
    media: Array<{
      url: string;
      alt_text?: string;
      sort_order: number;
      is_primary?: boolean;
    }>
  ): Promise<ProductDetailDTO>;
  listProductsAdmin(options?: {
    includeArchived?: boolean;
  }): Promise<ProductDetailDTO[]>;
  isProductReferenced(productId: string): Promise<{
    referenced: boolean;
    orderCount: number;
    returnCount: number;
  }>;
  archiveProduct(productId: string): Promise<{
    mode: "ARCHIVED" | "PROPOSAL_SUBMITTED";
    product?: ProductDetailDTO;
    proposal?: MerchandisingProposalDTO;
  }>;
  restoreProduct(productId: string): Promise<{
    mode: "RESTORED" | "PROPOSAL_SUBMITTED";
    product?: ProductDetailDTO;
    proposal?: MerchandisingProposalDTO;
  }>;
  deleteProductPermanently(productId: string): Promise<{ deleted: boolean }>;
  listOrdersAdmin(): Promise<OrderDTO[]>;
  updateOrderFulfillmentStatus(
    orderId: string,
    input: {
      order_status?: string;
      payment_verification_status?: "VERIFIED" | "PENDING_VERIFICATION" | "FAILED";
      awb_number?: string;
      carrier_code?: "DELHIVERY" | "SHADOWFAX" | "BLUEDART" | "DHL_CSBV";
    }
  ): Promise<OrderDTO>;
}

export interface PetalsApiClient {
  catalog: CatalogService;
  inventoryStream: InventoryStreamService;
  serviceability: ServiceabilityService;
  identity: IdentityService;
  cartCheckout: CartCheckoutService;
  ordersReturns: OrdersReturnsService;
  care: CareService;
  telemetry: TelemetryService;
  admin: AdminService;
}
