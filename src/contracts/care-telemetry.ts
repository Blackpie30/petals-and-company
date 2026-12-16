import { z } from "zod";
import { LocaleSchema } from "./common";

export const EngagementEventTypeSchema = z.enum([
  "PDP_DWELL",
  "CARD_CLICK",
  "ZOOM_CLICK",
  "VIDEO_PLAY",
  "SIZE_GUIDE_CLICK",
  "SHARE_CLICK",
  "WISHLIST_CLICK",
  "ATC_CLICK",
]);
export type EngagementEventType = z.infer<typeof EngagementEventTypeSchema>;

export const EngagementBeaconEventSchema = z.object({
  product_id: z.uuid(),
  event_type: EngagementEventTypeSchema,
  active_dwell_ms: z.number().int().nonnegative().optional(),
  share_channel: z
    .enum(["WHATSAPP", "COPY_LINK", "NATIVE_SHARE"])
    .optional(),
  referrer_source: z.string().max(48).optional(),
  occurred_at: z.iso.datetime(),
});
export type EngagementBeaconEvent = z.infer<typeof EngagementBeaconEventSchema>;

export const EngagementBeaconBatchSchema = z.object({
  session_id: z.uuid(),
  events: z.array(EngagementBeaconEventSchema).min(1).max(50),
});
export type EngagementBeaconBatch = z.infer<typeof EngagementBeaconBatchSchema>;

export const SupportPresetChipSchema = z.object({
  preset_key: z.string().min(1),
  label_en: z.string().min(1),
  label_hi: z.string().min(1),
  automation_engine: z.enum(["ZAPIER", "N8N", "NATIVE"]),
});
export type SupportPresetChipDTO = z.infer<typeof SupportPresetChipSchema>;

export const SupportPresetTriggerResponseSchema = z.object({
  preset_key: z.string().min(1),
  reply_md: z.string().min(1),
  automation_engine: z.enum(["ZAPIER", "N8N", "NATIVE"]),
  logged_at: z.iso.datetime(),
});
export type SupportPresetTriggerResponseDTO = z.infer<
  typeof SupportPresetTriggerResponseSchema
>;

export const AIChatRequestSchema = z.object({
  conversation_id: z.uuid().optional(),
  locale: LocaleSchema.default("en"),
  message: z.string().trim().min(1).max(1000),
  context_product_slug: z.string().optional(),
});
export type AIChatRequest = z.infer<typeof AIChatRequestSchema>;

export const QrCampaignSchema = z.object({
  id: z.uuid(),
  short_code: z.string().regex(/^[A-Za-z0-9_-]{2,32}$/),
  campaign_name: z.string().min(1),
  campaign_name_hi: z.string().min(1),
  batch_tag: z.string().min(1),
  craft_origin: z.string().min(1),
  verified_authenticity: z.literal(true),
});
export type QrCampaignDTO = z.infer<typeof QrCampaignSchema>;

export const SupportToolAuditEntrySchema = z.object({
  tool_name: z.enum([
    "lookup_product_specs",
    "convert_indian_size",
    "check_pincode_sla",
    "get_order_tracking",
    "escalate_to_employee",
  ]),
  input_summary: z.string().min(1).max(300),
  timestamp: z.iso.datetime(),
});
export type SupportToolAuditEntryDTO = z.infer<
  typeof SupportToolAuditEntrySchema
>;

export const SupportHandledBySchema = z.enum([
  "ZAPIER_PRESET",
  "AI_AGENT",
  "HUMAN_EMPLOYEE",
]);
export type SupportHandledBy = z.infer<typeof SupportHandledBySchema>;

export const SupportTranscriptTurnSchema = z.object({
  sender: z.enum(["CUSTOMER", "ZAPIER", "AI", "EMPLOYEE"]),
  message: z.string().min(1),
  created_at: z.iso.datetime(),
  citations: z.array(z.string()).optional(),
});
export type SupportTranscriptTurnDTO = z.infer<
  typeof SupportTranscriptTurnSchema
>;

export const AIChatResponseSchema = z.object({
  conversation_id: z.uuid(),
  assistant_label: z.literal("Petals Virtual Stylist (AI)"),
  reply_md: z.string().min(1),
  citations: z.array(z.string()),
  tools_invoked: z.array(
    z.enum([
      "lookup_product_specs",
      "convert_indian_size",
      "check_pincode_sla",
      "get_order_tracking",
      "escalate_to_employee",
    ])
  ),
  ai_tool_audit_json: z.array(SupportToolAuditEntrySchema).default([]),
  escalated: z.boolean(),
  escalation_reason: z.string().nullable().optional(),
  status: z.enum(["OPEN", "ESCALATED", "RESOLVED"]),
});
export type AIChatResponseDTO = z.infer<typeof AIChatResponseSchema>;

export const SupportConversationSchema = z.object({
  id: z.uuid(),
  customer_id: z.uuid().nullable(),
  account_code: z.string().nullable(),
  guest_contact: z.string().nullable().optional(),
  channel: z.enum(["WEB_WIDGET", "WHATSAPP"]).default("WEB_WIDGET"),
  handled_by: SupportHandledBySchema,
  status: z.enum(["OPEN", "ESCALATED", "RESOLVED"]),
  ai_tool_audit_json: z.array(SupportToolAuditEntrySchema).default([]),
  transcript_json: z.array(SupportTranscriptTurnSchema).default([]),
  escalation_reason: z.string().nullable().optional(),
  updated_at: z.iso.datetime(),
});
export type SupportConversationDTO = z.infer<typeof SupportConversationSchema>;

export const EscalateSupportRequestSchema = z.object({
  conversation_id: z.uuid().optional(),
  locale: LocaleSchema.default("en"),
  account_code: z.string().optional(),
  guest_contact: z.string().trim().min(5).max(120).optional(),
  reason: z.string().trim().min(3).max(500),
  transcript_json: z.array(SupportTranscriptTurnSchema).default([]),
  ai_tool_audit_json: z.array(SupportToolAuditEntrySchema).default([]),
});
export type EscalateSupportRequest = z.infer<
  typeof EscalateSupportRequestSchema
>;
