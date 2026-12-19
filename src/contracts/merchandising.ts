import { z } from "zod";
import { LocaleSchema } from "./common";
import { ProductCardSchema } from "./catalog";

export const BannerPlacementSchema = z.enum([
  "ANNOUNCEMENT_RIBBON",
  "HOME_HERO",
  "HOME_EDITORIAL_MID",
  "CATEGORY_HEADER",
]);
export type BannerPlacement = z.infer<typeof BannerPlacementSchema>;

export const BannerCtaStyleSchema = z.enum([
  "PRIMARY_POMEGRANITE",
  "ANCHOR_SLATE",
  "OUTLINE_IVORY",
]);
export type BannerCtaStyle = z.infer<typeof BannerCtaStyleSchema>;

export const BannerSchema = z.object({
  id: z.uuid(),
  placement: BannerPlacementSchema,
  locale: LocaleSchema,
  overline: z.string().nullable().optional(),
  title: z.string().min(1),
  body: z.string().nullable().optional(),
  cta_label: z.string().nullable().optional(),
  cta_href: z.string().nullable().optional(),
  cta_style: BannerCtaStyleSchema.optional(),
  secondary_cta_label: z.string().nullable().optional(),
  secondary_cta_href: z.string().nullable().optional(),
  media_url: z.string().nullable().optional(),
  mobile_media_url: z.string().nullable().optional(),
  focal_point: z.enum(["TOP", "CENTER", "BOTTOM"]).optional(),
  headroom_crop_pct: z.number().min(0).max(32).optional(),
  edge_blend: z.boolean().optional(),
  craft_caption: z.string().nullable().optional(),
  starts_at: z.string().nullable().optional(),
  ends_at: z.string().nullable().optional(),
  is_active: z.boolean(),
  sort_order: z.number().int().nonnegative(),
});
export type BannerDTO = z.infer<typeof BannerSchema>;

export const HomepageSectionItemSchema = z.object({
  id: z.uuid(),
  section_id: z.uuid(),
  product_id: z.uuid(),
  pin_order: z.number().int().nonnegative(),
  is_featured_badge: z.boolean(),
  custom_badge_text: z.string().nullable().optional(),
  product: ProductCardSchema,
});
export type HomepageSectionItemDTO = z.infer<typeof HomepageSectionItemSchema>;

export const HomepageSectionSchema = z.object({
  id: z.uuid(),
  section_key: z.enum([
    "NEW_ARRIVALS",
    "MOST_LOVED",
    "UNSTITCHED_CRAFT",
  ]),
  locale: LocaleSchema,
  title: z.string().min(1),
  subtitle: z.string().nullable().optional(),
  view_all_href: z.string().nullable().optional(),
  layout_mode: z.enum(["CAROUSEL", "GRID"]).default("CAROUSEL"),
  auto_fill_rule: z
    .enum(["MANUAL_ONLY", "NEWEST", "MOST_ENGAGED"])
    .default("MANUAL_ONLY"),
  display_order: z.number().int().nonnegative(),
  is_active: z.boolean(),
  items: z.array(HomepageSectionItemSchema),
});
export type HomepageSectionDTO = z.infer<typeof HomepageSectionSchema>;

export const MediaAssetRoleSchema = z.enum([
  "HERO_FRONT",
  "GALLERY",
  "HERO_DESKTOP",
  "HERO_MOBILE",
  "LOGO",
  "CATEGORY",
]);
export type MediaAssetRole = z.infer<typeof MediaAssetRoleSchema>;

export const UploadedMediaAssetSchema = z.object({
  id: z.string().min(1),
  file_name: z.string().min(1),
  mime_type: z.enum([
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/avif",
    "image/svg+xml",
  ]),
  size_bytes: z.number().int().nonnegative(),
  data_url: z.string().min(1),
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
  alt_text: z.string().default(""),
  role: MediaAssetRoleSchema,
  created_at: z.iso.datetime(),
});
export type UploadedMediaAssetDTO = z.infer<typeof UploadedMediaAssetSchema>;

export const NavigationItemSchema = z.object({
  id: z.string().min(1),
  label_en: z.string().min(1),
  label_hi: z.string().min(1),
  href: z.string().min(1),
  has_mega_menu: z.boolean().default(false),
  is_visible: z.boolean().default(true),
  sort_order: z.number().int().nonnegative(),
});
export type NavigationItemDTO = z.infer<typeof NavigationItemSchema>;

export const FooterLinkItemSchema = z.object({
  id: z.string().min(1),
  label_en: z.string().min(1),
  label_hi: z.string().min(1),
  href: z.string().min(1),
  external: z.boolean().default(false),
  is_visible: z.boolean().default(true),
});
export type FooterLinkItemDTO = z.infer<typeof FooterLinkItemSchema>;

export const FooterColumnSchema = z.object({
  id: z.string().min(1),
  title_en: z.string().min(1),
  title_hi: z.string().min(1),
  is_visible: z.boolean().default(true),
  sort_order: z.number().int().nonnegative(),
  links: z.array(FooterLinkItemSchema),
});
export type FooterColumnDTO = z.infer<typeof FooterColumnSchema>;

export const CategoryDisplaySchema = z.object({
  id: z.string().min(1),
  slug: z.string().min(1),
  name_en: z.string().min(1),
  name_hi: z.string().min(1),
  piece_badge_en: z.string().optional(),
  piece_badge_hi: z.string().optional(),
  image_url: z.string().nullable().optional(),
  is_visible: z.boolean().default(true),
  sort_order: z.number().int().nonnegative(),
});
export type CategoryDisplayDTO = z.infer<typeof CategoryDisplaySchema>;

export const SiteSocialLinkSchema = z.object({
  id: z.string().min(1),
  platform: z.string().min(1),
  label_en: z.string().min(1),
  label_hi: z.string().min(1),
  href: z.string().min(1),
  is_visible: z.boolean().default(true),
});
export type SiteSocialLinkDTO = z.infer<typeof SiteSocialLinkSchema>;

export const SiteSectionConfigSchema = z.object({
  id: z.string().min(1),
  section_key: z.string().min(1),
  kind: z.enum(["CATEGORY_CAROUSEL", "INVENTORY_SHOWCASE", "PRODUCT_CAROUSEL", "EDITORIAL_STRIP"]),
  title_en: z.string(),
  title_hi: z.string(),
  subtitle_en: z.string().optional(),
  subtitle_hi: z.string().optional(),
  cta_label_en: z.string().optional(),
  cta_label_hi: z.string().optional(),
  cta_href: z.string().optional(),
  media_url: z.string().nullable().optional(),
  is_visible: z.boolean().default(true),
  sort_order: z.number().int().nonnegative(),
  is_custom: z.boolean().default(false),
});
export type SiteSectionConfigDTO = z.infer<typeof SiteSectionConfigSchema>;

export const SiteConfigSchema = z.object({
  brand_wordmark: z.string().min(1),
  brand_logo_url: z.string().nullable().optional(),
  announcement_enabled: z.boolean().default(false),
  announcement_en: z.string(),
  announcement_hi: z.string(),
  search_enabled: z.boolean().default(true),
  nav_items: z.array(NavigationItemSchema),
  hero_eyebrow_en: z.string(),
  hero_eyebrow_hi: z.string(),
  hero_headline_line1_en: z.string(),
  hero_headline_line2_en: z.string(),
  hero_headline_line1_hi: z.string(),
  hero_headline_line2_hi: z.string(),
  hero_subtitle_en: z.string(),
  hero_subtitle_hi: z.string(),
  hero_cta_label_en: z.string(),
  hero_cta_label_hi: z.string(),
  hero_cta_href: z.string(),
  hero_desktop_url: z.string().nullable().optional(),
  hero_mobile_url: z.string().nullable().optional(),
  hero_focal_point: z.enum(["TOP", "CENTER", "BOTTOM"]).default("TOP"),
  hero_headroom_crop_pct: z.number().min(0).max(32).default(18),
  hero_edge_blend: z.boolean().default(true),
  homepage_sections: z.array(SiteSectionConfigSchema),
  categories: z.array(CategoryDisplaySchema),
  footer_columns: z.array(FooterColumnSchema),
  payment_badges: z.array(z.string()),
  social_links: z.array(SiteSocialLinkSchema),
  contact_hours_en: z.string(),
  contact_hours_hi: z.string(),
  contact_phone: z.string(),
  contact_email: z.string(),
  studio_address_en: z.string(),
  studio_address_hi: z.string(),
  copyright_en: z.string(),
  copyright_hi: z.string(),
  upi_qr_image_url: z.string().nullable().optional(),
  upi_id: z.string().optional(),
  upi_payee_name: z.string().optional(),
  partial_cod_deposit_paise: z.number().int().nonnegative().optional(),
  updated_at: z.iso.datetime(),
});
export type SiteConfigDTO = z.infer<typeof SiteConfigSchema>;
