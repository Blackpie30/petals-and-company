import type {
  AdminInventoryRowDTO,
  ExcelImportJobDTO,
  MerchandisingProposalDTO,
  OrphanMediaAssetDTO,
  OwnerFinanceSummaryDTO,
  StaffAuditLogDTO,
  StaffUserDTO,
  VariantPriceHistoryEntryDTO,
} from "@/contracts";
import { JAIPUR_NODE_ID, SEED_PRODUCTS_EN } from "./catalog.fixtures";
import { isPriceInGstCliff } from "@/lib/gst";

export const SEED_STAFF_OWNER: StaffUserDTO = {
  id: "ffffffff-ffff-4fff-8fff-fffffffff001",
  email: "owner@petalsandcompany.in",
  full_name: "Kavya Rathore (Founder & Owner)",
  role: "OWNER",
  approval_status: "APPROVED",
  approved_by_owner_id: "ffffffff-ffff-4fff-8fff-fffffffff001",
  approved_at: "2026-09-01T08:00:00Z",
  permissions_json: [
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
  ],
  permissions_updated_at: "2026-09-01T08:00:00Z",
  is_active: true,
};

export const SEED_STAFF_USERS: StaffUserDTO[] = [
  SEED_STAFF_OWNER,
  {
    id: "ffffffff-ffff-4fff-8fff-fffffffff002",
    email: "aarav.ops@petalsandcompany.in",
    full_name: "Aarav Mehta (Catalog & Ops)",
    role: "EMPLOYEE",
    approval_status: "APPROVED",
    approved_by_owner_id: SEED_STAFF_OWNER.id,
    approved_at: "2026-11-15T10:00:00Z",
    permissions_json: [
      "inventory:stock_update",
      "returns:validate",
      "catalog:publish",
    ],
    permissions_updated_at: "2026-12-10T09:30:00Z",
    is_active: true,
  },
  {
    id: "ffffffff-ffff-4fff-8fff-fffffffff003",
    email: "priya.merch@petalsandcompany.in",
    full_name: "Priya Nair (Junior Merchandiser)",
    role: "EMPLOYEE",
    approval_status: "PENDING_APPROVAL",
    approved_by_owner_id: null,
    approved_at: null,
    permissions_json: [],
    permissions_updated_at: null,
    is_active: true,
  },
  {
    id: "ffffffff-ffff-4fff-8fff-fffffffff004",
    email: "rohan.former@petalsandcompany.in",
    full_name: "Rohan Verma (Suspended Ops)",
    role: "EMPLOYEE",
    approval_status: "SUSPENDED",
    approved_by_owner_id: SEED_STAFF_OWNER.id,
    approved_at: "2026-10-01T11:00:00Z",
    permissions_json: [],
    permissions_updated_at: "2026-12-01T14:00:00Z",
    is_active: false,
  },
  {
    id: "ffffffff-ffff-4fff-8fff-fffffffff005",
    email: "meera.restricted@petalsandcompany.in",
    full_name: "Meera Kapoor (Default Restricted Employee)",
    role: "EMPLOYEE",
    approval_status: "APPROVED",
    approved_by_owner_id: SEED_STAFF_OWNER.id,
    approved_at: "2026-12-11T10:00:00Z",
    permissions_json: [],
    permissions_updated_at: "2026-12-11T10:00:00Z",
    is_active: true,
  },
];

export const SEED_STAFF_AUDIT_LOGS: StaffAuditLogDTO[] = [
  {
    id: 1,
    staff_user_id: SEED_STAFF_OWNER.id,
    staff_name: SEED_STAFF_OWNER.full_name,
    staff_role: "OWNER",
    action: "STAFF_PERMISSIONS_UPDATE",
    entity_type: "STAFF_USER",
    entity_id: "ffffffff-ffff-4fff-8fff-fffffffff002",
    before_json: {
      permissions_json: ["inventory:stock_update", "returns:validate"],
    },
    after_json: {
      permissions_json: [
        "inventory:stock_update",
        "returns:validate",
        "catalog:publish",
      ],
    },
    created_at: "2026-12-10T09:30:00Z",
  },
];

export const SEED_VARIANT_PRICE_HISTORY: VariantPriceHistoryEntryDTO[] = [
  {
    id: 1,
    variant_id: SEED_PRODUCTS_EN[0]!.variants[1]!.id,
    sku_code: SEED_PRODUCTS_EN[0]!.variants[1]!.sku_code,
    mrp_paise: 549900,
    selling_price_paise: 499900,
    changed_by_staff_id: SEED_STAFF_OWNER.id,
    changed_by_name: SEED_STAFF_OWNER.full_name,
    effective_from: "2026-11-20T09:00:00Z",
    effective_to: null,
  },
];

export const SEED_MERCHANDISING_PROPOSALS: MerchandisingProposalDTO[] = [
  {
    id: "17171717-1717-4171-8171-171717171001",
    proposed_by_staff_id: "ffffffff-ffff-4fff-8fff-fffffffff002",
    proposed_by_name: "Aarav Mehta (Catalog & Ops)",
    permission_required: "banners:publish",
    entity_type: "BANNER",
    entity_id: null,
    title: "Winter Wedding Announcement Ribbon Copy",
    proposal_payload_json: {
      banner_text:
        "Jaipur Winter Bridal Preview • Complimentary shipping above ₹1,499",
    },
    status: "PENDING_REVIEW",
    reviewed_by_owner_id: null,
    review_notes: null,
    reviewed_at: null,
    created_at: "2026-12-14T11:15:00Z",
  },
];

export const SEED_ADMIN_INVENTORY: AdminInventoryRowDTO[] =
  SEED_PRODUCTS_EN.flatMap((product) =>
    product.variants.map((variant) => ({
      variant_id: variant.id,
      product_id: product.id,
      style_code: product.style_code,
      title: product.title,
      sku_code: variant.sku_code,
      size_code: variant.size_code,
      color_display_name: variant.color_display_name,
      node_id: variant.primary_node_id ?? JAIPUR_NODE_ID,
      node_code:
        variant.primary_node_id === JAIPUR_NODE_ID
          ? "WH-JAI-01"
          : "WH-BLR-01",
      on_hand_qty: variant.available_qty + 2,
      reserved_qty: variant.available_qty > 0 ? 1 : 0,
      damaged_qty: 1,
      available_qty: variant.available_qty,
      mrp_paise: variant.mrp_paise,
      selling_price_paise: variant.selling_price_paise,
      is_fabric_flat_5pct: product.is_fabric_flat_5pct,
      gst_cliff_warning: isPriceInGstCliff(
        variant.selling_price_paise,
        product.is_fabric_flat_5pct || product.is_handicraft_shawl_5pct
      ),
      version: variant.inventory_version,
    }))
  );

export const SEED_EXCEL_IMPORT_JOB: ExcelImportJobDTO = {
  id: "12121212-1212-4121-8121-121212121001",
  source_filename: "aw26_festive_drop_batch_04.xlsx",
  mode: "DRY_RUN",
  status: "COMPLETED_WITH_ERRORS",
  total_rows: 18,
  succeeded_rows: 17,
  failed_rows: 0,
  gst_cliff_warnings: 1,
  row_errors: [
    {
      sheet_name: "Variants_Stock",
      row_number: 6,
      sku_or_style_code: "ANK26AW0105-YLW-34M",
      severity: "WARNING",
      error_message:
        "GST 2.0 Pricing Cliff: ₹2,799 stitched garment falls in ₹2,626–₹2,950 dead zone (18% GST applies from ₹1). Adjust to <= ₹2,625 or >= ₹2,951.",
    },
  ],
  created_at: "2026-12-14T08:45:00Z",
};

export const SEED_ORPHAN_MEDIA: OrphanMediaAssetDTO[] = [
  {
    id: "13131313-1313-4131-8131-131313131001",
    original_filename: "IMG_8842_CHANDERI_BACK.jpg",
    s3_object_key: "staging/2026-12/img_8842.jpg",
    preview_url: "/images/catalog/SKD26AW0142-macro.svg",
    width_px: 2400,
    height_px: 3000,
    parsed_style_code: null,
    parsed_color_code: null,
    match_status: "UNMATCHED",
  },
];

export const SEED_OWNER_FINANCE_SUMMARY: OwnerFinanceSummaryDTO = {
  period_label: "December 2026 (MTD)",
  gross_gmv_paise: 148900000,
  net_realized_revenue_paise: 124650000,
  aov_paise: 389500,
  prepaid_share_pct: 68.4,
  cod_share_pct: 19.2,
  partial_cod_share_pct: 12.4,
  cod_rto_rate_pct: 13.5,
  return_rate_pct: 11.8,
  gst_5pct_taxable_paise: 54200000,
  gst_18pct_taxable_paise: 61800000,
  cgst_total_paise: 4120000,
  sgst_total_paise: 4120000,
  igst_total_paise: 5594000,
  section34_credit_notes_paise: 3850000,
  gift_voucher_liability_paise: 9200000,
  gift_voucher_breakage_paise: 450000,
  gateway_mdr_paise: 1840000,
  cod_remitted_paise: 24100000,
  cod_pending_remittance_paise: 4480000,
  sku_engagement_roi: [
    {
      product_id: SEED_PRODUCTS_EN[0]!.id,
      style_code: SEED_PRODUCTS_EN[0]!.style_code,
      title: SEED_PRODUCTS_EN[0]!.title,
      pdp_views: 4280,
      avg_active_dwell_sec: 74.2,
      share_clicks: 312,
      atc_clicks: 498,
      orders_completed: 146,
      conversion_pct: 3.41,
    },
    {
      product_id: SEED_PRODUCTS_EN[1]!.id,
      style_code: SEED_PRODUCTS_EN[1]!.style_code,
      title: SEED_PRODUCTS_EN[1]!.title,
      pdp_views: 3610,
      avg_active_dwell_sec: 52.8,
      share_clicks: 190,
      atc_clicks: 540,
      orders_completed: 182,
      conversion_pct: 5.04,
    },
  ],
};
