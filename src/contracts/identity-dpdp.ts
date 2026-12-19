import { z } from "zod";
import { IndianSizeCodeSchema, LocaleSchema } from "./common";

export const AddressLabelSchema = z.enum(["HOME", "WORK", "GIFT", "OTHER"]);
export type AddressLabel = z.infer<typeof AddressLabelSchema>;

export const CustomerAddressSchema = z.object({
  id: z.uuid(),
  customer_id: z.uuid(),
  label: AddressLabelSchema,
  recipient_name: z.string().min(2).max(120),
  phone_e164: z.string().regex(/^\+\d{8,15}$/),
  address_line_1: z.string().min(4).max(200),
  address_line_2: z.string().max(200).nullable().optional(),
  landmark: z.string().max(120).nullable().optional(),
  city: z.string().min(2).max(96),
  state_name: z.string().min(2).max(64),
  state_code: z.string().length(2),
  country_code: z.string().length(2),
  postal_code: z.string().min(4).max(16),
  is_default_shipping: z.boolean(),
  is_default_billing: z.boolean(),
});
export type CustomerAddressDTO = z.infer<typeof CustomerAddressSchema>;

export const UpsertCustomerAddressSchema = CustomerAddressSchema.omit({
  id: true,
  customer_id: true,
});
export type UpsertCustomerAddressInput = z.infer<typeof UpsertCustomerAddressSchema>;

export const CustomerProfileSchema = z.object({
  id: z.uuid(),
  account_code: z.string().regex(/^PNC-ACC-\d{6}$/),
  email: z.email().nullable(),
  email_verified_at: z.iso.datetime().nullable(),
  phone_e164: z.string().regex(/^\+\d{8,15}$/).nullable(),
  phone_verified_at: z.iso.datetime().nullable(),
  full_name: z.string().nullable(),
  preferred_locale: LocaleSchema,
  preferred_size_code: IndianSizeCodeSchema.nullable(),
  rto_count_lifetime: z.number().int().nonnegative(),
  store_credit_balance_paise: z.number().int().nonnegative(),
  status: z.enum(["ACTIVE", "SUSPENDED", "ERASURE_PENDING", "ANONYMIZED"]),
});
export type CustomerProfileDTO = z.infer<typeof CustomerProfileSchema>;

export const DPDPPurposeCodeSchema = z.enum([
  "ORDER_FULFILMENT",
  "ANALYTICS_ENGAGEMENT",
  "MARKETING_WHATSAPP",
  "MARKETING_EMAIL",
  "AD_PERSONALIZATION",
  "RETURN_TC_ACCEPTANCE",
]);
export type DPDPPurposeCode = z.infer<typeof DPDPPurposeCodeSchema>;

export const ConsentRecordSchema = z.object({
  purpose_code: DPDPPurposeCodeSchema,
  consent_given: z.boolean(),
  action_type: z.enum(["GRANTED", "WITHDRAWN"]),
  terms_version: z.string().min(1),
  recorded_at: z.iso.datetime(),
});
export type ConsentRecordDTO = z.infer<typeof ConsentRecordSchema>;

export const ConsentUpdateRequestSchema = z.object({
  consents: z.array(
    z.object({
      purpose_code: DPDPPurposeCodeSchema,
      consent_given: z.boolean(),
    })
  ),
  locale: LocaleSchema.default("en"),
});
export type ConsentUpdateRequest = z.infer<typeof ConsentUpdateRequestSchema>;

export const EmailLoginRequestSchema = z.object({
  email: z.email(),
  password: z.string().min(8).max(128),
  guest_cart_id: z.uuid().optional(),
});
export type EmailLoginRequest = z.infer<typeof EmailLoginRequestSchema>;

export const AuthOtpSendRequestSchema = z.object({
  phone_e164: z.string().regex(/^\+91\d{10}$/).optional(),
  email: z.email().optional(),
  channel: z.enum(["SMS", "WHATSAPP", "EMAIL"]),
  purpose: z.enum(["LOGIN", "LINK_IDENTIFIER", "VOUCHER_REDEEM"]),
});
export type AuthOtpSendRequest = z.infer<typeof AuthOtpSendRequestSchema>;

export const AuthOtpVerifyRequestSchema = z.object({
  request_id: z.uuid(),
  otp: z.string().regex(/^\d{6}$/),
  guest_cart_id: z.uuid().optional(),
});
export type AuthOtpVerifyRequest = z.infer<typeof AuthOtpVerifyRequestSchema>;

export const AuthSessionSchema = z.object({
  customer: CustomerProfileSchema,
  merged_cart_items_count: z.number().int().nonnegative(),
  merged_wishlist_count: z.number().int().nonnegative(),
});
export type AuthSessionDTO = z.infer<typeof AuthSessionSchema>;

export const EmailRegisterRequestSchema = z.object({
  full_name: z.string().trim().min(2).max(120),
  email: z.email(),
  password: z.string().min(8).max(128),
  preferred_locale: LocaleSchema.default("en"),
  email_verification_code: z.string().regex(/^\d{6}$/).optional(),
  guest_cart_id: z.uuid().optional(),
});
export type EmailRegisterRequest = z.infer<typeof EmailRegisterRequestSchema>;

export const UpdateCustomerProfileSchema = z.object({
  full_name: z.string().trim().min(2).max(120).optional(),
  preferred_size_code: IndianSizeCodeSchema.nullable().optional(),
  preferred_locale: LocaleSchema.optional(),
});
export type UpdateCustomerProfileInput = z.infer<
  typeof UpdateCustomerProfileSchema
>;

export const DataPrincipalRequestTypeSchema = z.enum([
  "ACCESS",
  "CORRECTION",
  "ERASURE",
  "GRIEVANCE",
  "NOMINATION",
]);
export type DataPrincipalRequestType = z.infer<
  typeof DataPrincipalRequestTypeSchema
>;

export const DataPrincipalRequestStatusSchema = z.enum([
  "OPEN",
  "ACKNOWLEDGED",
  "IN_PROGRESS",
  "RESOLVED",
  "REJECTED",
]);
export type DataPrincipalRequestStatus = z.infer<
  typeof DataPrincipalRequestStatusSchema
>;

export const CreateDataPrincipalRequestSchema = z.object({
  request_type: DataPrincipalRequestTypeSchema,
  details_md: z.string().trim().min(5).max(1500),
});
export type CreateDataPrincipalRequestInput = z.infer<
  typeof CreateDataPrincipalRequestSchema
>;

export const DataPrincipalRequestSchema = z.object({
  id: z.uuid(),
  customer_id: z.uuid(),
  request_code: z.string().min(1),
  request_type: DataPrincipalRequestTypeSchema,
  details_md: z.string().min(1),
  status: DataPrincipalRequestStatusSchema,
  acknowledged_at: z.iso.datetime().nullable(),
  due_by_at: z.iso.datetime(),
  created_at: z.iso.datetime(),
});
export type DataPrincipalRequestDTO = z.infer<typeof DataPrincipalRequestSchema>;

export const UnifiedLoginRequestSchema = z.object({
  identifier: z.string().trim().min(2).max(160),
  password: z.string().min(8).max(128),
  guest_cart_id: z.uuid().optional(),
});
export type UnifiedLoginRequest = z.infer<typeof UnifiedLoginRequestSchema>;

export const UnifiedStaffMfaRequestSchema = z.object({
  challenge_token: z.string().min(4),
  totp_code: z.string().regex(/^\d{6}$/),
});
export type UnifiedStaffMfaRequest = z.infer<
  typeof UnifiedStaffMfaRequestSchema
>;

export const UnifiedLoginResponseSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("CUSTOMER"),
    session: AuthSessionSchema,
  }),
  z.object({
    kind: z.literal("STAFF_MFA_REQUIRED"),
    challenge_token: z.string().min(4),
    masked_identifier: z.string().min(1),
  }),
]);
export type UnifiedLoginResponseDTO = z.infer<
  typeof UnifiedLoginResponseSchema
>;
