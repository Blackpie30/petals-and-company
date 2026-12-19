import { z } from "zod";
import { IndianSizeCodeSchema } from "./common";

export const StaffRoleSchema = z.enum(["OWNER", "EMPLOYEE"]);
export type StaffRole = z.infer<typeof StaffRoleSchema>;

export const StaffApprovalStatusSchema = z.enum([
  "PENDING_APPROVAL",
  "APPROVED",
  "SUSPENDED",
]);
export type StaffApprovalStatus = z.infer<typeof StaffApprovalStatusSchema>;

export const ToggleableEmployeePermissionSchema = z.enum([
  "inventory:stock_update",
  "returns:validate",
  "catalog:publish",
  "pricing:publish",
  "banners:publish",
  "homepage:publish",
  "site:manage",
]);
export type ToggleableEmployeePermission = z.infer<
  typeof ToggleableEmployeePermissionSchema
>;

export const StudioPublishPermissionSchema = z.enum([
  "catalog:publish",
  "pricing:publish",
  "banners:publish",
  "homepage:publish",
  "site:manage",
]);
export type StudioPublishPermission = z.infer<
  typeof StudioPublishPermissionSchema
>;

export const StaffPermissionSchema = z.enum([
  "inventory:stock_update",
  "returns:validate",
  "catalog:publish",
  "pricing:publish",
  "banners:publish",
  "homepage:publish",
  "site:manage",
  "catalog:draft",
  "catalog:excel_import",
  "inventory:adjust_qty",
  "order:fulfill",
  "rma:review_proof",
  "care:reply",
  "msg:trigger_template",
  "finance:read",
  "finance:export",
  "pricing:edit",
  "catalog:approve_publish",
  "catalog:delete",
  "rma:override",
  "staff:manage",
  "audit:read",
]);
export type StaffPermission = z.infer<typeof StaffPermissionSchema>;

export const StaffUserSchema = z.object({
  id: z.uuid(),
  email: z.email(),
  full_name: z.string().min(1),
  role: StaffRoleSchema,
  approval_status: StaffApprovalStatusSchema,
  approved_by_owner_id: z.uuid().nullable(),
  approved_at: z.iso.datetime().nullable(),
  permissions_json: z.array(StaffPermissionSchema),
  permissions_updated_at: z.iso.datetime().nullable(),
  is_active: z.boolean(),
});
export type StaffUserDTO = z.infer<typeof StaffUserSchema>;

export const StaffLoginRequestSchema = z.object({
  email: z.email(),
  password: z.string().min(8),
  totp_code: z.string().regex(/^\d{6}$/),
});
export type StaffLoginRequest = z.infer<typeof StaffLoginRequestSchema>;

export const UpdateStaffApprovalRequestSchema = z.object({
  approval_status: StaffApprovalStatusSchema,
  is_active: z.boolean().optional(),
});
export type UpdateStaffApprovalRequest = z.infer<
  typeof UpdateStaffApprovalRequestSchema
>;

export const UpdateStaffPermissionsRequestSchema = z.object({
  permissions_json: z.array(ToggleableEmployeePermissionSchema),
});
export type UpdateStaffPermissionsRequest = z.infer<
  typeof UpdateStaffPermissionsRequestSchema
>;

export const StaffAuditLogSchema = z.object({
  id: z.number().int().positive(),
  staff_user_id: z.uuid(),
  staff_name: z.string().min(1),
  staff_role: StaffRoleSchema,
  action: z.string().min(1),
  entity_type: z.string().min(1),
  entity_id: z.uuid().nullable(),
  before_json: z.record(z.string(), z.unknown()).nullable(),
  after_json: z.record(z.string(), z.unknown()).nullable(),
  created_at: z.iso.datetime(),
});
export type StaffAuditLogDTO = z.infer<typeof StaffAuditLogSchema>;

export const VariantPriceHistoryEntrySchema = z.object({
  id: z.number().int().positive(),
  variant_id: z.uuid(),
  sku_code: z.string().min(1),
  mrp_paise: z.number().int().positive(),
  selling_price_paise: z.number().int().positive(),
  changed_by_staff_id: z.uuid().nullable(),
  changed_by_name: z.string().nullable(),
  effective_from: z.iso.datetime(),
  effective_to: z.iso.datetime().nullable(),
});
export type VariantPriceHistoryEntryDTO = z.infer<
  typeof VariantPriceHistoryEntrySchema
>;

export const MerchandisingProposalStatusSchema = z.enum([
  "PENDING_REVIEW",
  "APPROVED_PUBLISHED",
  "REJECTED",
]);
export type MerchandisingProposalStatus = z.infer<
  typeof MerchandisingProposalStatusSchema
>;

export const MerchandisingProposalSchema = z.object({
  id: z.uuid(),
  proposed_by_staff_id: z.uuid(),
  proposed_by_name: z.string().min(1),
  permission_required: StudioPublishPermissionSchema,
  entity_type: z.enum([
    "PRODUCT",
    "VARIANT_PRICE",
    "BANNER",
    "HOMEPAGE_SECTION",
  ]),
  entity_id: z.uuid().nullable(),
  title: z.string().min(1),
  proposal_payload_json: z.record(z.string(), z.unknown()),
  status: MerchandisingProposalStatusSchema,
  reviewed_by_owner_id: z.uuid().nullable(),
  review_notes: z.string().nullable(),
  reviewed_at: z.iso.datetime().nullable(),
  created_at: z.iso.datetime(),
});
export type MerchandisingProposalDTO = z.infer<
  typeof MerchandisingProposalSchema
>;

export const StudioActionRequestSchema = z.object({
  permission: StudioPublishPermissionSchema,
  entity_type: z.enum([
    "PRODUCT",
    "VARIANT_PRICE",
    "BANNER",
    "HOMEPAGE_SECTION",
  ]),
  entity_id: z.uuid().nullable().optional(),
  title: z.string().min(3).max(200),
  payload: z.record(z.string(), z.unknown()),
});
export type StudioActionRequest = z.infer<typeof StudioActionRequestSchema>;

export const StudioActionResponseSchema = z.object({
  mode: z.enum(["PUBLISHED_LIVE", "PROPOSAL_SUBMITTED"]),
  audit_log: StaffAuditLogSchema.nullable(),
  price_history_entry: VariantPriceHistoryEntrySchema.nullable(),
  proposal: MerchandisingProposalSchema.nullable(),
});
export type StudioActionResponseDTO = z.infer<
  typeof StudioActionResponseSchema
>;

export const AdminInventoryRowSchema = z.object({
  variant_id: z.uuid(),
  product_id: z.uuid(),
  style_code: z.string().min(1),
  title: z.string().min(1),
  sku_code: z.string().min(1),
  size_code: IndianSizeCodeSchema,
  color_display_name: z.string().min(1),
  node_id: z.uuid(),
  node_code: z.string().min(1),
  on_hand_qty: z.number().int().nonnegative(),
  reserved_qty: z.number().int().nonnegative(),
  damaged_qty: z.number().int().nonnegative(),
  available_qty: z.number().int().nonnegative(),
  mrp_paise: z.number().int().positive(),
  selling_price_paise: z.number().int().positive(),
  is_fabric_flat_5pct: z.boolean(),
  gst_cliff_warning: z.boolean(),
  version: z.number().int().positive(),
  status: z.enum(["ACTIVE", "ARCHIVED"]).optional(),
});
export type AdminInventoryRowDTO = z.infer<typeof AdminInventoryRowSchema>;

export const ExcelDryRunRowErrorSchema = z.object({
  sheet_name: z.enum(["Products", "Components", "Variants_Stock"]),
  row_number: z.number().int().positive(),
  sku_or_style_code: z.string().nullable(),
  severity: z.enum(["ERROR", "WARNING"]),
  error_message: z.string().min(1),
});
export type ExcelDryRunRowErrorDTO = z.infer<typeof ExcelDryRunRowErrorSchema>;

export const ExcelImportJobSchema = z.object({
  id: z.uuid(),
  source_filename: z.string().min(1),
  mode: z.enum(["DRY_RUN", "COMMIT"]),
  status: z.enum([
    "QUEUED",
    "VALIDATING",
    "IMPORTING",
    "PENDING_OWNER_APPROVAL",
    "COMPLETED",
    "COMPLETED_WITH_ERRORS",
    "FAILED",
  ]),
  total_rows: z.number().int().nonnegative(),
  succeeded_rows: z.number().int().nonnegative(),
  failed_rows: z.number().int().nonnegative(),
  gst_cliff_warnings: z.number().int().nonnegative(),
  row_errors: z.array(ExcelDryRunRowErrorSchema),
  created_at: z.iso.datetime(),
});
export type ExcelImportJobDTO = z.infer<typeof ExcelImportJobSchema>;

export const OrphanMediaAssetSchema = z.object({
  id: z.uuid(),
  original_filename: z.string().min(1),
  s3_object_key: z.string().min(1),
  preview_url: z.string().min(1),
  width_px: z.number().int().positive(),
  height_px: z.number().int().positive(),
  parsed_style_code: z.string().nullable(),
  parsed_color_code: z.string().nullable(),
  match_status: z.enum([
    "UNMATCHED",
    "AUTO_MATCHED",
    "MANUALLY_BOUND",
    "PUBLISHED",
    "REJECTED",
  ]),
});
export type OrphanMediaAssetDTO = z.infer<typeof OrphanMediaAssetSchema>;

export const SkuEngagementRoiRowSchema = z.object({
  product_id: z.uuid(),
  style_code: z.string().min(1),
  title: z.string().min(1),
  pdp_views: z.number().int().nonnegative(),
  avg_active_dwell_sec: z.number().nonnegative(),
  share_clicks: z.number().int().nonnegative(),
  atc_clicks: z.number().int().nonnegative(),
  orders_completed: z.number().int().nonnegative(),
  conversion_pct: z.number().min(0).max(100),
});
export type SkuEngagementRoiRowDTO = z.infer<typeof SkuEngagementRoiRowSchema>;

export const OwnerFinanceSummarySchema = z.object({
  period_label: z.string().min(1),
  gross_gmv_paise: z.number().int().nonnegative(),
  net_realized_revenue_paise: z.number().int().nonnegative(),
  aov_paise: z.number().int().nonnegative(),
  prepaid_share_pct: z.number().min(0).max(100),
  cod_share_pct: z.number().min(0).max(100),
  partial_cod_share_pct: z.number().min(0).max(100),
  cod_rto_rate_pct: z.number().min(0).max(100),
  return_rate_pct: z.number().min(0).max(100),
  gst_5pct_taxable_paise: z.number().int().nonnegative(),
  gst_18pct_taxable_paise: z.number().int().nonnegative(),
  cgst_total_paise: z.number().int().nonnegative(),
  sgst_total_paise: z.number().int().nonnegative(),
  igst_total_paise: z.number().int().nonnegative(),
  section34_credit_notes_paise: z.number().int().nonnegative(),
  gift_voucher_liability_paise: z.number().int().nonnegative(),
  gift_voucher_breakage_paise: z.number().int().nonnegative(),
  gateway_mdr_paise: z.number().int().nonnegative(),
  cod_remitted_paise: z.number().int().nonnegative(),
  cod_pending_remittance_paise: z.number().int().nonnegative(),
  sku_engagement_roi: z.array(SkuEngagementRoiRowSchema),
});
export type OwnerFinanceSummaryDTO = z.infer<typeof OwnerFinanceSummarySchema>;

export const OutboundMessageDispatchRequestSchema = z.object({
  customer_id: z.uuid(),
  channel: z.enum(["WHATSAPP", "SMS_DLT", "EMAIL"]),
  category: z.enum(["UTILITY", "AUTH", "SERVICE", "MARKETING"]),
  template_key: z.enum([
    "ORDER_CONFIRMED",
    "DISPATCH_TRACKING",
    "COD_CONFIRM_PROMPT",
    "RESTOCK_ALERT",
    "RETURN_APPROVED_PICKUP",
    "RETURN_CLEARER_PROOF",
    "RETURN_REJECTED",
    "CARE_SPECIALIST_REPLY",
  ]),
  entity_ref_type: z.enum([
    "ORDER",
    "RETURN_REQUEST",
    "VARIANT",
    "SUPPORT_CONVERSATION",
  ]),
  entity_ref_id: z.uuid(),
  variables: z.record(z.string(), z.string()).default({}),
});
export type OutboundMessageDispatchRequest = z.infer<
  typeof OutboundMessageDispatchRequestSchema
>;

export const OutboundMessageLogSchema = z.object({
  id: z.uuid(),
  customer_id: z.uuid(),
  channel: z.enum(["WHATSAPP", "SMS_DLT", "EMAIL"]),
  category: z.enum(["UTILITY", "AUTH", "SERVICE", "MARKETING"]),
  template_key: z.string().min(1),
  idempotency_key: z.string().optional(),
  delivery_status: z.enum(["QUEUED", "SENT", "DELIVERED", "FAILED"]),
  estimated_cost_paise: z.number().int().nonnegative(),
  created_at: z.iso.datetime(),
});
export type OutboundMessageLogDTO = z.infer<typeof OutboundMessageLogSchema>;

export const ReplySupportConversationSchema = z.object({
  reply_message: z.string().trim().min(2).max(1200),
  dispatch_channel: z.enum(["WHATSAPP", "EMAIL"]),
  resolve: z.boolean().default(false),
});
export type ReplySupportConversationInput = z.infer<
  typeof ReplySupportConversationSchema
>;

export const ExcelBatchReviewRequestSchema = z.object({
  decision: z.enum(["COMPLETED", "FAILED"]),
  review_notes: z.string().max(500).optional(),
});
export type ExcelBatchReviewRequest = z.infer<
  typeof ExcelBatchReviewRequestSchema
>;
