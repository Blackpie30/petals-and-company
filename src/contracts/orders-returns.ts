import { z } from "zod";
import { CurrencyCodeSchema, IndianSizeCodeSchema } from "./common";
import { CustomerProfileSchema } from "./identity-dpdp";

export const OrderItemSchema = z.object({
  id: z.uuid(),
  order_id: z.uuid(),
  variant_id: z.uuid(),
  sku_snapshot: z.string().min(1),
  title_snapshot: z.string().min(1),
  size_snapshot: IndianSizeCodeSchema,
  hsn_code_snapshot: z.string().length(8),
  image_url: z.string().min(1),
  qty: z.number().int().positive(),
  unit_mrp_paise: z.number().int().positive(),
  unit_discount_paise: z.number().int().nonnegative(),
  unit_sale_incl_paise: z.number().int().positive(),
  unit_taxable_paise: z.number().int().positive(),
  gst_rate_bps: z.union([z.literal(0), z.literal(500), z.literal(1800)]),
  cgst_paise: z.number().int().nonnegative(),
  sgst_paise: z.number().int().nonnegative(),
  igst_paise: z.number().int().nonnegative(),
  item_status: z.enum([
    "CONFIRMED",
    "PACKED",
    "IN_TRANSIT",
    "OUT_FOR_DELIVERY",
    "DELIVERED",
    "RETURN_REQUESTED",
    "RETURNED",
    "CANCELLED",
  ]),
  delivered_at: z.iso.datetime().nullable(),
  return_window_ends_at: z.iso.datetime().nullable(),
});
export type OrderItemDTO = z.infer<typeof OrderItemSchema>;

export const ShipmentSchema = z.object({
  id: z.uuid(),
  direction: z.enum(["FORWARD", "REVERSE", "EXCHANGE_PAIR"]),
  carrier_code: z.enum(["DELHIVERY", "SHADOWFAX", "BLUEDART", "DHL_CSBV"]),
  awb_number: z.string().min(1),
  shipment_status: z.string().min(1),
  packing_proof_s3_key: z.string().nullable().optional(),
  doorstep_qc_status: z.string().nullable().optional(),
  updated_at: z.iso.datetime(),
});
export type ShipmentDTO = z.infer<typeof ShipmentSchema>;

export const OrderSchema = z.object({
  id: z.uuid(),
  order_number: z.string().min(1),
  customer_id: z.uuid(),
  sales_channel: z.enum(["WEB", "WHATSAPP", "POS", "MARKETPLACE"]),
  currency_code: CurrencyCodeSchema,
  payment_mode: z.enum([
    "PREPAID",
    "COD",
    "PARTIAL_COD",
    "GIFT_VOUCHER",
    "SPLIT",
  ]),
  subtotal_minor: z.number().int().nonnegative(),
  discount_minor: z.number().int().nonnegative(),
  shipping_fee_minor: z.number().int().nonnegative(),
  grand_total_minor: z.number().int().nonnegative(),
  applied_coupon_code: z.string().nullable(),
  return_waived_by_promo: z.boolean(),
  order_status: z.string().min(1),
  invoice_number: z.string().nullable(),
  place_of_supply_code: z.string().length(2).optional(),
  seller_gstin: z.string().length(15).optional(),
  buyer_gstin: z.string().length(15).nullable().optional(),
  prepaid_paid_minor: z.number().int().nonnegative().optional(),
  cod_collectible_minor: z.number().int().nonnegative().optional(),
  payment_method_detail: z.string().optional(),
  payment_verification_status: z
    .enum(["NOT_REQUIRED", "VERIFIED", "PENDING_VERIFICATION", "FAILED"])
    .optional(),
  payment_reference: z.string().nullable().optional(),
  payment_verified_at: z.iso.datetime().nullable().optional(),
  payment_verified_by_staff_name: z.string().nullable().optional(),
  emi_tenure_months: z.number().int().positive().optional(),
  netbanking_bank_code: z.string().optional(),
  card_last4: z.string().optional(),
  card_network: z.string().optional(),
  packed_at: z.iso.datetime().nullable().optional(),
  dispatched_at: z.iso.datetime().nullable().optional(),
  shipping_recipient_name: z.string().optional(),
  shipping_phone_e164: z.string().optional(),
  shipping_address_line_1: z.string().optional(),
  shipping_address_line_2: z.string().nullable().optional(),
  shipping_landmark: z.string().nullable().optional(),
  shipping_city: z.string().optional(),
  shipping_state_name: z.string().optional(),
  shipping_postal_code: z.string().optional(),
  shipping_address_summary: z.string().optional(),
  items: z.array(OrderItemSchema),
  shipments: z.array(ShipmentSchema),
  placed_at: z.iso.datetime(),
});
export type OrderDTO = z.infer<typeof OrderSchema>;

export const ReturnRequestTypeSchema = z.enum([
  "SIZE_EXCHANGE",
  "REFUND_SOURCE",
  "REFUND_COD_PAYOUT",
  "INSTANT_STORE_CREDIT",
]);
export type ReturnRequestType = z.infer<typeof ReturnRequestTypeSchema>;

export const ReturnEligibilityRequestSchema = z.object({
  order_id: z.uuid(),
  order_item_id: z.uuid(),
});
export type ReturnEligibilityRequest = z.infer<
  typeof ReturnEligibilityRequestSchema
>;

export const ReturnEligibilityResponseSchema = z.object({
  eligible: z.boolean(),
  ineligibility_reason_code: z
    .enum([
      "NONE",
      "OWNERSHIP_MISMATCH",
      "NOT_DELIVERED",
      "WINDOW_EXPIRED",
      "FINAL_SALE_PROMO_WAIVED",
      "ALREADY_RETURNED",
      "UNSTITCHED_NON_RETURNABLE",
    ])
    .default("NONE"),
  block_reason_code: z
    .enum([
      "NONE",
      "OWNERSHIP_MISMATCH",
      "NOT_DELIVERED",
      "WINDOW_EXPIRED",
      "PROMO_WAIVED_NORETURN",
      "NON_RETURNABLE_CATEGORY",
      "ALREADY_REQUESTED",
    ])
    .default("NONE"),
  ineligibility_message: z.string().nullable(),
  return_window_ends_at: z.iso.datetime().nullable(),
  tc_document: z
    .object({
      id: z.uuid(),
      version: z.string().min(1),
      title: z.string().min(1),
      content_md: z.string().min(1),
    })
    .nullable(),
  allowed_request_types: z.array(ReturnRequestTypeSchema),
});
export type ReturnEligibilityResponseDTO = z.infer<
  typeof ReturnEligibilityResponseSchema
>;

export const CreateReturnRequestSchema = z.object({
  order_id: z.uuid(),
  order_item_id: z.uuid(),
  request_type: ReturnRequestTypeSchema,
  reason_code: z.enum([
    "SIZE_ISSUE",
    "DEFECTIVE",
    "WRONG_PRODUCT",
    "FABRIC_COLOR_MISMATCH",
    "SIZE_TOO_SMALL",
    "SIZE_TOO_LARGE",
    "FABRIC_DEFECT",
    "WRONG_ITEM_SENT",
    "COLOR_MISMATCH",
    "DAMAGED_IN_TRANSIT",
  ]),
  customer_note: z.string().max(600).optional(),
  exchange_variant_id: z.uuid().optional(),
  tc_document_id: z.uuid(),
  tc_accepted: z.literal(true),
  proof_photo_keys: z.array(z.string().min(1)).min(2).max(6),
});
export type CreateReturnRequestInput = z.infer<
  typeof CreateReturnRequestSchema
>;

export const ReturnRmaStatusSchema = z.enum([
  "PENDING_EMPLOYEE_REVIEW",
  "NEEDS_MORE_PROOF",
  "APPROVED_PICKUP_SCHEDULED",
  "QC_PASSED",
  "EXCHANGE_DISPATCHED",
  "REFUND_SETTLED",
  "REJECTED",
]);
export type ReturnRmaStatus = z.infer<typeof ReturnRmaStatusSchema>;

export const ReturnRequestSchema = z.object({
  id: z.uuid(),
  order_id: z.uuid(),
  order_number: z.string().min(1),
  order_item_id: z.uuid(),
  customer_id: z.uuid(),
  sku_snapshot: z.string().min(1),
  title_snapshot: z.string().min(1),
  size_snapshot: IndianSizeCodeSchema,
  request_type: ReturnRequestTypeSchema,
  reason_code: z.string().min(1),
  customer_note: z.string().nullable(),
  exchange_variant_id: z.uuid().nullable(),
  eligibility_validated: z.boolean(),
  tc_document_id: z.uuid(),
  tc_accepted_at: z.iso.datetime(),
  proof_photo_keys: z.array(z.string().min(1)),
  rma_status: ReturnRmaStatusSchema,
  created_at: z.iso.datetime(),
  updated_at: z.iso.datetime(),
});
export type ReturnRequestDTO = z.infer<typeof ReturnRequestSchema>;

export const CustomerPurchaseRiskSummarySchema = z.object({
  customer_id: z.uuid(),
  account_code: z.string().min(1),
  rto_count_lifetime: z.number().int().nonnegative(),
  total_valid_orders: z.number().int().nonnegative(),
  total_delivered_spend_paise: z.number().int().nonnegative(),
  total_return_requests: z.number().int().nonnegative(),
  returns_last_30d: z.number().int().nonnegative(),
  total_rejected_returns: z.number().int().nonnegative(),
  return_rate_90d_pct: z.number().min(0).max(100),
  lifetime_return_rate_pct: z.number().min(0).max(100),
});
export type CustomerPurchaseRiskSummaryDTO = z.infer<
  typeof CustomerPurchaseRiskSummarySchema
>;

export const ReturnRiskTierSchema = z.enum(["LOW", "MEDIUM", "HIGH"]);
export type ReturnRiskTier = z.infer<typeof ReturnRiskTierSchema>;

export const ReturnValidationReviewSchema = z.object({
  id: z.uuid(),
  return_request_id: z.uuid(),
  reviewer_staff_id: z.uuid(),
  reviewer_name: z.string().min(1),
  risk_tier_at_review: ReturnRiskTierSchema,
  proof_quality_verdict: z.enum([
    "VALID",
    "INSUFFICIENT",
    "SUSPECTED_WARDROBING",
    "SUSPECTED_SWAP",
  ]),
  decision: z.enum([
    "APPROVED",
    "REQUEST_MORE_PROOF",
    "REJECTED",
    "ESCALATED_TO_OWNER",
  ]),
  review_notes: z.string().min(1),
  reviewed_at: z.iso.datetime(),
});
export type ReturnValidationReviewDTO = z.infer<
  typeof ReturnValidationReviewSchema
>;

export const ReturnDossierSchema = z.object({
  return_request: ReturnRequestSchema,
  customer_profile: CustomerProfileSchema,
  risk_summary: CustomerPurchaseRiskSummarySchema,
  risk_tier: ReturnRiskTierSchema,
  past_orders: z.array(OrderSchema),
  past_returns: z.array(ReturnRequestSchema),
  studio_reference_urls: z.array(z.string().min(1)),
  outbound_packing_proof_url: z.string().nullable(),
  customer_proof_urls: z.array(z.string().min(1)),
  prior_reviews: z.array(ReturnValidationReviewSchema),
});
export type ReturnDossierDTO = z.infer<typeof ReturnDossierSchema>;

export const ReturnDecisionRequestSchema = z.object({
  decision: z.enum([
    "APPROVED",
    "REQUEST_MORE_PROOF",
    "REJECTED",
    "ESCALATED_TO_OWNER",
  ]),
  proof_quality_verdict: z.enum([
    "VALID",
    "INSUFFICIENT",
    "SUSPECTED_WARDROBING",
    "SUSPECTED_SWAP",
  ]),
  review_notes: z.string().min(5).max(1000),
  dispatch_notification: z.boolean().default(true),
  book_reverse_carrier: z.enum(["SHADOWFAX", "DELHIVERY"]).optional(),
});
export type ReturnDecisionRequest = z.infer<typeof ReturnDecisionRequestSchema>;
