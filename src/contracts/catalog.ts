import { z } from "zod";
import {
  CurrencyCodeSchema,
  IndianSizeCodeSchema,
  LocaleSchema,
  MarketCodeSchema,
  StockStatusSchema,
} from "./common";

export const ConstructionTypeSchema = z.enum([
  "STITCHED",
  "UNSTITCHED",
  "SEMI_STITCHED",
]);
export type ConstructionType = z.infer<typeof ConstructionTypeSchema>;

export const SetTypeSchema = z.enum([
  "SINGLE_KURTA",
  "TWO_PIECE_SET",
  "THREE_PIECE_SUIT_SET",
  "INDO_WESTERN",
  "CO_ORD_SET",
  "KAFTAN",
  "CASUAL_WEAR",
  "GOWN_DRESS",
  "ANARKALI_DRESS",
  "BOTTOMWEAR",
  "DUPATTA_SHAWL",
  "SAREE",
  "ACCESSORY",
]);
export type SetType = z.infer<typeof SetTypeSchema>;

export const ComponentRoleSchema = z.enum([
  "KURTA",
  "BOTTOM",
  "DUPATTA",
  "LINING",
  "JACKET_SHRUG",
  "BLOUSE",
]);
export type ComponentRole = z.infer<typeof ComponentRoleSchema>;

export const SizeSystemSchema = z.enum([
  "INDIAN_BUST_DUAL",
  "ALPHA_BOTTOM",
  "FREE_SIZE_UNSTITCHED",
]);
export type SizeSystem = z.infer<typeof SizeSystemSchema>;

export const CategorySchema = z.object({
  id: z.uuid(),
  slug: z.string().min(1),
  name: z.string().min(1),
  intro_copy_md: z.string().nullable().optional(),
  image_url: z.string().min(1).optional(),
  piece_badge: z.string().min(1).optional(),
  show_in_toggle_bar: z.boolean(),
  show_in_footer: z.boolean(),
  display_order: z.number().int().nonnegative(),
});
export type CategoryDTO = z.infer<typeof CategorySchema>;

export const ProductComponentSchema = z.object({
  id: z.uuid(),
  component_role: ComponentRoleSchema,
  fabric_name: z.string().min(1),
  fiber_composition: z.record(z.string(), z.number().int().min(0).max(100)),
  pattern_or_embroidery: z.string().nullable().optional(),
  silhouette_fit: z.string().nullable().optional(),
  neckline: z.string().nullable().optional(),
  sleeve_type: z.string().nullable().optional(),
  waist_type: z.string().nullable().optional(),
  garment_length_label: z.string().nullable().optional(),
  cut_length_meters: z.number().positive().nullable().optional(),
  has_lining: z.boolean(),
  lining_fabric: z.string().nullable().optional(),
  opacity_score: z.number().int().min(1).max(5).nullable().optional(),
  fabric_gsm: z.number().int().positive().nullable().optional(),
});
export type ProductComponentDTO = z.infer<typeof ProductComponentSchema>;

export const ProductMediaSchema = z.object({
  id: z.uuid(),
  color_display_name: z.string().min(1),
  media_type: z.enum(["IMAGE", "VIDEO_HLS"]),
  url: z.string().min(1),
  s3_object_key: z.string().min(1),
  width_px: z.number().int().positive().nullable().optional(),
  height_px: z.number().int().positive().nullable().optional(),
  alt_text: z.string().min(1),
  shot_role: z.enum([
    "HERO_FRONT",
    "THREE_QUARTER",
    "BACK",
    "EMBROIDERY_MACRO",
    "DUPATTA_DRAPE",
    "UNSTITCHED_FLATLAY",
    "DRAPE_REEL",
  ]),
  aspect_ratio: z.string().default("4:5"),
  sort_order: z.number().int().nonnegative(),
});
export type ProductMediaDTO = z.infer<typeof ProductMediaSchema>;

export const SizeChartRowSchema = z.object({
  size_code: IndianSizeCodeSchema,
  display_order: z.number().int().nonnegative(),
  body_bust_in: z.number().nullable().optional(),
  body_waist_in: z.number().nullable().optional(),
  body_hip_in: z.number().nullable().optional(),
  garment_bust_in: z.number().nullable().optional(),
  garment_waist_in: z.number().nullable().optional(),
  garment_hip_in: z.number().nullable().optional(),
  garment_shoulder_in: z.number().nullable().optional(),
  garment_kurta_length_in: z.number().nullable().optional(),
  garment_sleeve_length_in: z.number().nullable().optional(),
  garment_armhole_in: z.number().nullable().optional(),
  garment_bottom_length_in: z.number().nullable().optional(),
});
export type SizeChartRowDTO = z.infer<typeof SizeChartRowSchema>;

export const SizeChartSchema = z.object({
  id: z.uuid(),
  chart_code: z.string().min(1),
  silhouette: z.string().min(1),
  size_system: SizeSystemSchema,
  bust_ease_inches: z.number().nonnegative(),
  fit_guidance_note: z.string().nullable().optional(),
  brand_mapping_json: z.record(z.string(), z.string()),
  rows: z.array(SizeChartRowSchema),
});
export type SizeChartDTO = z.infer<typeof SizeChartSchema>;

export const LegalMetrologySchema = z.object({
  net_quantity: z.string().min(1),
  pack_contains: z.string().min(1),
  manufacturer_name: z.string().min(1),
  manufacturer_address: z.string().min(1),
  packer_name: z.string().min(1),
  month_year_of_manufacture: z.string().min(1),
  country_of_origin: z.string().min(1),
  consumer_care_email: z.email(),
  consumer_care_phone: z.string().min(1),
  seller_gstin: z.string().length(15),
});
export type LegalMetrologyDTO = z.infer<typeof LegalMetrologySchema>;

export const ModelReferenceSchema = z.object({
  height_cm: z.number().int().positive(),
  height_display: z.string().min(1),
  bust_in: z.number().positive(),
  size_worn: IndianSizeCodeSchema,
});
export type ModelReferenceDTO = z.infer<typeof ModelReferenceSchema>;

export const VariantRegionalPriceSchema = z.object({
  market_code: MarketCodeSchema,
  currency_code: CurrencyCodeSchema,
  mrp_minor: z.number().int().positive(),
  selling_price_minor: z.number().int().positive(),
  est_duty_rate_bps: z.number().int().nonnegative(),
});
export type VariantRegionalPriceDTO = z.infer<typeof VariantRegionalPriceSchema>;

export const ProductVariantSchema = z.object({
  id: z.uuid(),
  sku_code: z.string().min(1),
  ean_13: z.string().nullable().optional(),
  color_family: z.string().min(1),
  color_display_name: z.string().min(1),
  color_hex: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  size_code: IndianSizeCodeSchema,
  size_sort_order: z.number().int().nonnegative(),
  mrp_paise: z.number().int().positive(),
  selling_price_paise: z.number().int().positive(),
  prior_30d_lowest_price_paise: z.number().int().positive(),
  weight_grams: z.number().int().positive(),
  available_qty: z.number().int().nonnegative(),
  stock_status: StockStatusSchema,
  primary_node_id: z.uuid(),
  inventory_version: z.number().int().positive(),
  regional_prices: z.array(VariantRegionalPriceSchema).default([]),
});
export type ProductVariantDTO = z.infer<typeof ProductVariantSchema>;

export const ProductCardSchema = z.object({
  id: z.uuid(),
  default_variant_id: z.uuid(),
  style_code: z.string().min(1),
  slug: z.string().min(1),
  title: z.string().min(1),
  subtitle: z.string().nullable().optional(),
  category_slug: z.string().min(1),
  construction_type: ConstructionTypeSchema,
  set_type: SetTypeSchema,
  country_of_origin_code: z.string().length(2),
  color_family: z.string().min(1),
  color_display_name: z.string().min(1),
  kurta_fabric: z.string().min(1),
  craft_tags: z.array(z.string()),
  occasion_tags: z.array(z.string()),
  hero_image: ProductMediaSchema,
  selling_price_paise: z.number().int().positive(),
  mrp_paise: z.number().int().positive(),
  prior_30d_lowest_price_paise: z.number().int().positive(),
  discount_pct: z.number().int().min(0).max(99),
  in_stock_sizes: z.array(IndianSizeCodeSchema),
  low_stock_label: z.string().nullable().optional(),
  is_featured: z.boolean().default(false),
  featured_carousel_slots: z.array(z.string()).default([]),
  engagement_popularity_score: z.number().nonnegative(),
  status: z.enum(["ACTIVE", "ARCHIVED"]).optional(),
  published_at: z.string().optional(),
  created_at: z.string().optional(),
});
export type ProductCardDTO = z.infer<typeof ProductCardSchema>;

export const ProductDetailSchema = z.object({
  id: z.uuid(),
  style_code: z.string().min(1),
  slug: z.string().min(1),
  title: z.string().min(1),
  subtitle: z.string().nullable().optional(),
  description_md: z.string().min(1),
  wash_care: z.string().min(1),
  category_slug: z.string().min(1),
  construction_type: ConstructionTypeSchema,
  set_type: SetTypeSchema,
  occasion_tags: z.array(z.string()),
  craft_tags: z.array(z.string()),
  season_code: z.string().min(1),
  country_of_origin_code: z.string().length(2),
  hsn_code: z.string().length(8),
  is_fabric_flat_5pct: z.boolean(),
  is_handicraft_shawl_5pct: z.boolean(),
  prior_30d_lowest_price_paise: z.number().int().positive(),
  components: z.array(ProductComponentSchema).min(1),
  variants: z.array(ProductVariantSchema).min(1),
  media: z.array(ProductMediaSchema).min(1),
  size_chart: SizeChartSchema,
  model_reference: ModelReferenceSchema.nullable().optional(),
  legal_metrology_json: LegalMetrologySchema,
  is_returnable_default: z.boolean(),
  is_cod_eligible_default: z.boolean(),
  featured_carousel_slots: z.array(z.string()).default([]),
  status: z.enum(["ACTIVE", "ARCHIVED"]).optional(),
  published_at: z.string().optional(),
  created_at: z.string().optional(),
});
export type ProductDetailDTO = z.infer<typeof ProductDetailSchema>;

export const CatalogSortOptionSchema = z.enum([
  "featured",
  "popular",
  "newest",
  "price_asc",
  "price_desc",
  "discount_desc",
]);
export type CatalogSortOption = z.infer<typeof CatalogSortOptionSchema>;

export const CatalogSearchQuerySchema = z.object({
  locale: LocaleSchema.default("en"),
  q: z.string().optional(),
  category: z.string().optional(),
  construction_type: ConstructionTypeSchema.optional(),
  set_type: z.array(SetTypeSchema).optional(),
  sizes: z.array(IndianSizeCodeSchema).optional(),
  color_families: z.array(z.string()).optional(),
  kurta_fabrics: z.array(z.string()).optional(),
  dupatta_fabrics: z.array(z.string()).optional(),
  craft_tags: z.array(z.string()).optional(),
  occasion_tags: z.array(z.string()).optional(),
  silhouette_fits: z.array(z.string()).optional(),
  has_lining: z.boolean().optional(),
  country_of_origin: z.string().length(2).optional(),
  in_stock_only: z.boolean().optional(),
  min_price_paise: z.number().int().nonnegative().optional(),
  max_price_paise: z.number().int().positive().optional(),
  sort: CatalogSortOptionSchema.default("featured"),
  page: z.number().int().positive().default(1),
  per_page: z.number().int().min(1).max(48).default(24),
});
export type CatalogSearchQuery = z.infer<typeof CatalogSearchQuerySchema>;

export const FacetCountSchema = z.object({
  value: z.string(),
  label: z.string(),
  count: z.number().int().nonnegative(),
});
export type FacetCountDTO = z.infer<typeof FacetCountSchema>;

export const CatalogSearchResponseSchema = z.object({
  total: z.number().int().nonnegative(),
  page: z.number().int().positive(),
  per_page: z.number().int().positive(),
  items: z.array(ProductCardSchema),
  facets: z.object({
    categories: z.array(FacetCountSchema),
    set_types: z.array(FacetCountSchema),
    sizes: z.array(FacetCountSchema),
    color_families: z.array(FacetCountSchema),
    kurta_fabrics: z.array(FacetCountSchema),
    craft_tags: z.array(FacetCountSchema),
    occasion_tags: z.array(FacetCountSchema),
    countries_of_origin: z.array(FacetCountSchema),
  }),
});
export type CatalogSearchResponseDTO = z.infer<typeof CatalogSearchResponseSchema>;

export const ServiceabilitySchema = z.object({
  pincode: z.string().regex(/^\d{6}$/),
  city: z.string().min(1),
  state_name: z.string().min(1),
  state_code: z.string().length(2),
  prepaid_serviceable: z.boolean(),
  cod_serviceable: z.boolean(),
  partial_cod_required: z.boolean(),
  partial_cod_deposit_paise: z.number().int().nonnegative(),
  reverse_qc_available: z.boolean(),
  hand_in_hand_exchange: z.boolean(),
  edd_min_date: z.string().min(1),
  edd_max_date: z.string().min(1),
  preferred_forward_3pl: z.string().min(1),
  bopis_stores: z.array(
    z.object({
      node_code: z.string().min(1),
      name: z.string().min(1),
      alteration_enabled: z.boolean(),
    })
  ),
});
export type ServiceabilityDTO = z.infer<typeof ServiceabilitySchema>;
