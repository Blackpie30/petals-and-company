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
