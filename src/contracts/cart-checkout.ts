import { z } from "zod";
import { CurrencyCodeSchema, IndianSizeCodeSchema } from "./common";

export const GSTBreakdownItemSchema = z.object({
  variant_id: z.uuid(),
  sku_code: z.string().min(1),
  hsn_code: z.string().length(8),
  qty: z.number().int().positive(),
  unit_mrp_paise: z.number().int().positive(),
  unit_discount_paise: z.number().int().nonnegative(),
  unit_sale_incl_paise: z.number().int().positive(),
  unit_taxable_paise: z.number().int().positive(),
  gst_rate_bps: z.union([z.literal(0), z.literal(500), z.literal(1800)]),
  cgst_paise: z.number().int().nonnegative(),
  sgst_paise: z.number().int().nonnegative(),
  igst_paise: z.number().int().nonnegative(),
  is_flat_5pct: z.boolean(),
});
export type GSTBreakdownItemDTO = z.infer<typeof GSTBreakdownItemSchema>;

export const GSTBreakdownSchema = z.object({
  place_of_supply_code: z.string().length(2),
  seller_state_code: z.string().length(2),
  total_mrp_paise: z.number().int().nonnegative(),
  total_discount_paise: z.number().int().nonnegative(),
  total_taxable_paise: z.number().int().nonnegative(),
  gst_5pct_taxable_paise: z.number().int().nonnegative(),
  gst_18pct_taxable_paise: z.number().int().nonnegative(),
  total_cgst_paise: z.number().int().nonnegative(),
  total_sgst_paise: z.number().int().nonnegative(),
  total_igst_paise: z.number().int().nonnegative(),
  shipping_fee_paise: z.number().int().nonnegative(),
  free_shipping_threshold_paise: z.number().int().nonnegative(),
  platform_fee_paise: z.literal(0),
  voucher_redeemed_paise: z.number().int().nonnegative(),
  store_credit_used_paise: z.number().int().nonnegative(),
  payable_paise: z.number().int().nonnegative(),
  items: z.array(GSTBreakdownItemSchema),
});
export type GSTBreakdownDTO = z.infer<typeof GSTBreakdownSchema>;

export const CartItemSchema = z.object({
  id: z.uuid(),
  variant_id: z.uuid(),
  product_id: z.uuid(),
  slug: z.string().min(1),
  title: z.string().min(1),
  sku_code: z.string().min(1),
  color_display_name: z.string().min(1),
  size_code: IndianSizeCodeSchema,
  hsn_code: z.string().length(8),
  is_fabric_flat_5pct: z.boolean(),
  is_handicraft_shawl_5pct: z.boolean(),
  image_url: z.string().min(1),
  qty: z.number().int().positive(),
  unit_mrp_paise: z.number().int().positive(),
  unit_selling_price_paise: z.number().int().positive(),
  available_qty: z.number().int().nonnegative(),
});
export type CartItemDTO = z.infer<typeof CartItemSchema>;

export const CartSchema = z.object({
  id: z.uuid(),
  currency_code: CurrencyCodeSchema,
  applied_coupon_code: z.string().nullable(),
  coupon_discount_paise: z.number().int().nonnegative(),
  return_waived_by_promo: z.boolean(),
  applied_gift_voucher_code: z.string().nullable(),
  voucher_redeemed_paise: z.number().int().nonnegative(),
  store_credit_used_paise: z.number().int().nonnegative(),
  items: z.array(CartItemSchema),
  gst_breakdown: GSTBreakdownSchema,
});
export type CartDTO = z.infer<typeof CartSchema>;

export const ApplyTenderRequestSchema = z.object({
  coupon_code: z.string().trim().max(40).optional(),
  gift_voucher_code: z.string().trim().max(40).optional(),
  voucher_otp: z.string().regex(/^\d{6}$/).optional(),
  use_store_credit: z.boolean().optional(),
  accept_final_sale_waiver: z.boolean().optional(),
});
export type ApplyTenderRequest = z.infer<typeof ApplyTenderRequestSchema>;

export const PaymentPreferenceSchema = z.enum([
  "UPI_INTENT",
  "RUPAY_CC_UPI",
  "CARD_TOKEN",
  "NETBANKING",
  "NO_COST_EMI",
  "COD",
  "PARTIAL_COD",
  "APPLE_PAY",
]);
export type PaymentPreference = z.infer<typeof PaymentPreferenceSchema>;

export const CheckoutSessionRequestSchema = z.object({
  address_id: z.uuid().optional(),
  billing_address_id: z.uuid().optional(),
  pincode: z.string().regex(/^\d{6}$/).optional(),
  place_of_supply_code: z.string().length(2).optional(),
  payment_preference: PaymentPreferenceSchema,
  buyer_gstin: z.string().length(15).optional(),
  currency_code: CurrencyCodeSchema.default("INR"),
});
export type CheckoutSessionRequest = z.infer<typeof CheckoutSessionRequestSchema>;

export const GuestShippingAddressSchema = z.object({
  recipient_name: z.string().trim().min(2).max(120),
  phone_e164: z.string().regex(/^\+91\d{10}$/),
  address_line_1: z.string().trim().min(4).max(200),
  city: z.string().trim().min(2).max(96),
  state_name: z.string().trim().min(2).max(64),
  state_code: z.string().length(2),
  postal_code: z.string().regex(/^\d{6}$/),
});
export type GuestShippingAddressInput = z.infer<
  typeof GuestShippingAddressSchema
>;

export const ConfirmCheckoutOrderRequestSchema = z.object({
  checkout_session_id: z.uuid(),
  address_id: z.uuid().optional(),
  billing_address_id: z.uuid().optional(),
  guest_shipping_address: GuestShippingAddressSchema.optional(),
  payment_preference: PaymentPreferenceSchema,
  currency_code: CurrencyCodeSchema.default("INR"),
  buyer_gstin: z.string().length(15).optional(),
  upi_app_hint: z.enum(["GPAY", "PHONEPE", "PAYTM", "BHIM"]).optional(),
  card_token_id: z.string().max(64).optional(),
  card_last4: z.string().regex(/^\d{4}$/).optional(),
  card_network: z.enum(["VISA", "MASTERCARD", "RUPAY"]).optional(),
  netbanking_bank_code: z.string().max(24).optional(),
  emi_tenure_months: z.number().int().positive().optional(),
  payment_reference: z.string().trim().max(64).optional(),
  payment_verification_status: z
    .enum(["NOT_REQUIRED", "VERIFIED", "PENDING_VERIFICATION"])
    .optional(),
});
export type ConfirmCheckoutOrderRequest = z.infer<
  typeof ConfirmCheckoutOrderRequestSchema
>;

export const CheckoutSessionSchema = z.object({
  checkout_session_id: z.uuid(),
  rto_risk_score: z.number().int().min(0).max(100),
  rto_risk_band: z.enum(["LOW", "MEDIUM", "HIGH"]),
  cod_allowed: z.boolean(),
  partial_cod_required: z.boolean(),
  payment_mode: z.enum([
    "PREPAID",
    "COD",
    "PARTIAL_COD",
    "GIFT_VOUCHER",
    "SPLIT",
  ]),
  prepaid_paid_minor: z.number().int().nonnegative(),
  cod_collectible_minor: z.number().int().nonnegative(),
  duties_taxes_ddp_minor: z.number().int().nonnegative(),
  grand_total_minor: z.number().int().nonnegative(),
  currency_code: CurrencyCodeSchema,
  reservation_expires_at: z.iso.datetime(),
  gateway_intent: z.object({
    orchestrator: z.enum(["HYPERSWITCH"]),
    gateway: z.enum(["RAZORPAY", "CASHFREE"]),
    upi_intent_uri: z.string().nullable().optional(),
    platform_surcharge_minor: z.literal(0),
  }),
});
export type CheckoutSessionDTO = z.infer<typeof CheckoutSessionSchema>;
