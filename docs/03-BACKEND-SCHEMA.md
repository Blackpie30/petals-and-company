# Backend Schema, Data Stores & API Contracts — Petals and Company

**Executable DDL File:** [schema.sql](file:///d:/Petals/docs/schema.sql)  
**Primary Database:** PostgreSQL 16+ (AWS RDS Multi-AZ, `ap-south-1` Mumbai) + `pg_partman` + RDS Proxy/PgBouncer  
**Cache & Locks:** Redis 7 (AWS ElastiCache Multi-AZ)  
**Search Engine:** Typesense (`petals_catalog_v1`)  
**API Surface:** REST `/api/v1/*` + HTTP/2 SSE `/api/v1/stream/inventory`

---

## 1. Relational Domain Architecture (9 Clusters)

The full executable PostgreSQL DDL in [schema.sql](file:///d:/Petals/docs/schema.sql) is organized into 9 tightly coupled clusters:

| Cluster | Core Tables / Views | Key Cardinality & Domain Role |
|---|---|---|
| **1. Identity, RBAC & Addresses** | `staff_users`, `staff_audit_logs`, `merchandising_change_proposals`, `customers`, `customer_refresh_tokens`, `customer_addresses` | Isolates staff (`OWNER` / `EMPLOYEE` + TOTP MFA + `approval_status` gate + Owner-toggled `permissions_json` + proposal queue) from `customers` (`account_code` + unified Email/Password & `+91` OTP); rotating refresh token family; multiple labeled shipping/billing addresses. |
| **2. T&C & DPDP Rules 2025** | `terms_documents`, `user_consent_logs`, `data_principal_requests` | Versioned standalone legal documents (including `CCPA_DARK_PATTERN_CERTIFICATE`), itemized Section 6(10) consent audit trail, and 48h/1-month grievance/erasure tracking. |
| **3. Multilingual Ethnic Catalog** | `categories`, `category_translations`, `size_charts`, `size_chart_rows`, `products`, `product_translations`, `product_components`, `product_variants`, `variant_price_history`, `product_media`, `variant_regional_prices`, `storefront_banners`, `homepage_sections`, `homepage_section_items` | Separates `product_components` (Kurta, Bottom, Dupatta, Lining + fiber % + opacity + meterage) from `product_variants` (`30/XS–46/4XL` + INR paise + 30-day lowest prior price ledger), `variant_regional_prices` (DDP duties), and Studio-managed `storefront_banners` / pinned `homepage_sections`. |
| **4. Live Inventory & Excel Staging** | `fulfillment_nodes`, `inventory_levels`, `inventory_reservations`, `excel_import_jobs`, `excel_import_row_errors`, `media_staging_assets`, `pincode_serviceability` | M:N variant-to-node stock with `available_qty` generated column and optimistic lock `version`; 10-min TTL reservations; dry-run `.xlsx` job errors; unmatched S3 staging assets; pincode EDD/RTO metadata. |
| **5. Carts, Orders & GST 2.0** | `wishlist_items`, `coupons`, `carts`, `cart_items`, `orders`, `order_items`, `gst_invoices`, `gst_credit_notes` | Write-through carts; `NORETURN5` promo flags; immutable `order_items` snapshots storing per-piece taxable values, HSN, and `0/500/1800` bps GST splits; sequential invoices (IRN/LUT/CSB-V/e-FIRA) & Section 34 Credit Notes. |
| **6. Payments, Vouchers & Refunds** | `stored_value_instruments`, `stored_value_ledger`, `payment_transactions` | Closed-loop `is_cash_redeemable = FALSE` gift vouchers & store credit (zero GST at issuance/breakage per Circular 243); multi-PG `payment_transactions` instrumented for MDR/GST reconciliation. |
| **7. Logistics & Return Validation** | `shipments`, `return_requests`, `return_validation_reviews`, `customer_purchase_risk_summary` (View), `refund_payouts` | Forward/reverse/exchange shipments with Doorstep QC payloads; pre-T&C validated `return_requests`; immutable `return_validation_reviews` capturing `account_id` lifetime/90d/30d risk snapshots; instant payout rail tracking. |
| **8. Engagement & QR Campaigns** | `product_engagement_events` (RANGE partitioned), `product_engagement_daily`, `qr_campaigns`, `qr_scan_events` | Monthly `pg_partman` partitioned telemetry (`PDP_DWELL`, `CARD_CLICK`, `ZOOM_CLICK`, `VIDEO_PLAY`, `SHARE_CLICK`, `ATC_CLICK`); daily rollups; physical hangtag QR attribution. |
| **9. Hybrid Care & Outbox** | `support_preset_flows`, `support_conversations`, `outbound_message_logs`, `domain_outbox_events` | Zapier/n8n preset flows; read-only AI tool-audit transcripts; immutable "Click button → msg sent to user" logs with cost & DLT IDs; transactional Outbox for reliable async workers. |

### Key Integrity Invariants
- **No Floating-Point Currency:** Every monetary value is stored in integer minor units (`BIGINT` paise/cents/fils) alongside ISO-4217 `currency_code`.
- **Zero Oversell Constraint:** `inventory_levels` enforces `CHECK (on_hand_qty >= reserved_qty + damaged_qty)`.
- **Closed-Loop RBI Exclusion:** `stored_value_instruments` enforces `CHECK (is_cash_redeemable = FALSE)`.
- **30-Day Prior Price Audit:** Every update to `product_variants.selling_price_paise` closes the previous `variant_price_history.effective_to` and inserts a new row, enabling `MIN(selling_price_paise)` over `now() - INTERVAL '30 days'`.

---

## 2. Redis 7 Keyspace & Concurrency Contracts

| Key Pattern | Data Type | TTL | Concurrency & Sync Purpose |
|---|---|---|---|
| `inv:avail:{variant_id}:{node_id}` | `STRING` (int) | Persistent (reconciled) | Authoritative flash-sale counter updated via atomic Lua `EVAL` (`stock >= qty` → `DECRBY`); reconciled against PostgreSQL every 5 min; emits updates onto Pub/Sub channel `inv:updates` for SSE clients. |
| `pin:svc:{pincode}` | `HASH` | 24 hours | Cached EDD min/max days, COD vs. Partial-COD eligibility, and Shadowfax/Delhivery reverse QC availability refreshed nightly from ClickPost masters. |
| `stream:engagement` | `STREAM` (maxlen 200K) | Rolling | High-throughput buffer for batched `≤64 KB` PDP dwell, click, and share beacons flushed every 60s into monthly partitioned PostgreSQL tables. |
| `auth:otp:{target_hash}` | `HASH` + `ZSET` | 5 minutes | Stores salted 6-digit OTP hash and failed-attempt counters; companion `ZSET` enforces 3 sends per 15-min sliding window per phone/email and IP. |
| `cart:{session_or_user_id}` | `HASH` | 14 days | Sub-5 ms mobile cart hydration; persisted write-through to `carts` / `cart_items` in PostgreSQL on checkout initiation. |
| `idemp:{route}:{uuid}` | `STRING` (JSON) | 24 hours | Blocks duplicate orders, double gift-voucher debits, duplicate message triggers, or duplicate RazorpayX payouts on dropped 4G retries. |
| `fx:rates:INR` | `HASH` | 6 hours | Cached FX reference rates (storefront international checkout uses curated `variant_regional_prices`). |

---

## 3. Typesense Multilingual Index Schema (`petals_catalog_v1`)

Whenever a product, translation, price, engagement score, or variant stock status changes, the `catalog.variant_updated` Outbox worker upserts a denormalized document per **Product + Colorway** (using zero-downtime collection aliases during schema migrations):

```json
{
  "name": "petals_catalog_v1",
  "fields": [
    { "name": "id", "type": "string" },
    { "name": "style_code", "type": "string" },
    { "name": "title_en", "type": "string" },
    { "name": "title_hi", "type": "string", "optional": true },
    { "name": "category_slug", "type": "string", "facet": true },
    { "name": "construction_type", "type": "string", "facet": true },
    { "name": "set_type", "type": "string", "facet": true },
    { "name": "country_of_origin_code", "type": "string", "facet": true },
    { "name": "color_family", "type": "string", "facet": true },
    { "name": "color_display_name", "type": "string" },
    { "name": "kurta_fabric", "type": "string", "facet": true },
    { "name": "dupatta_fabric", "type": "string", "facet": true, "optional": true },
    { "name": "craft_tags", "type": "string[]", "facet": true },
    { "name": "occasion_tags", "type": "string[]", "facet": true },
    { "name": "silhouette_fit", "type": "string", "facet": true, "optional": true },
    { "name": "neckline", "type": "string", "facet": true, "optional": true },
    { "name": "sleeve_type", "type": "string", "facet": true, "optional": true },
    { "name": "has_lining", "type": "bool", "facet": true },
    { "name": "in_stock_sizes", "type": "string[]", "facet": true },
    { "name": "selling_price_inr", "type": "int32", "facet": true },
    { "name": "mrp_inr", "type": "int32" },
    { "name": "prior_30d_lowest_price_inr", "type": "int32" },
    { "name": "discount_pct", "type": "int32", "facet": true },
    { "name": "engagement_popularity_score", "type": "float" },
    { "name": "published_ts", "type": "int64" }
  ],
  "default_sorting_field": "engagement_popularity_score"
}
```

### Multi-Way Indian Ethnic Synonym Clusters
- `["kurta", "kurti", "kameez", "tunic"]`
- `["salwar suit", "suit set", "kurta set", "skd", "shalwar kameez"]`
- `["unstitched", "dress material", "suit fabric", "unstitched suit"]`
- `["gota patti", "gotta patti", "gota work"]`
- `["bandhani", "bandhej", "tie dye"]`
- `["chikankari", "chikan", "lucknowi"]`
- `["mulmul", "mul cotton", "malmal"]`
- `["haldi", "yellow festive", "mehendi", "sangeet"]`

---

## 4. Google Merchant API v1 Payload Contract

Following Google's sunset of Content API for Shopping v2.1 (August 18, 2026), catalog sync calls `POST .../productInputs:insert?dataSource=...` omitting the unsupported `"IN"` `sizeSystem` enum and using `1500×1500px` clean ImageKit URLs:

```json
{
  "offerId": "SKD26AW0142-RNI-34M",
  "contentLanguage": "en",
  "feedLabel": "IN",
  "productAttributes": {
    "title": "Petals and Company Pomegranate Rani Chanderi Silk 3-Piece Suit Set (Size 34/M)",
    "description": "Handcrafted Chanderi silk-cotton kurta with 100% cotton mulmul lining, shantoon palazzo, and woven zari dupatta.",
    "link": "https://petalsandcompany.in/en/p/pomegranate-rani-chanderi-suit-set?size=34M",
    "imageLink": "https://ik.imagekit.io/petals/products/SKD26AW0142/RNI/01_HERO.jpg?tr=w-1500,h-1500,cm-pad_resize,bg-FFFFFF,q-85",
    "availability": "IN_STOCK",
    "condition": "NEW",
    "brand": "Petals and Company",
    "itemGroupId": "SKD26AW0142",
    "gtins": ["8901234567890"],
    "googleProductCategory": "Apparel & Accessories > Clothing > Traditional & Ceremonial Clothing > Salwar Kameez",
    "gender": "FEMALE",
    "ageGroup": "ADULT",
    "color": "Pomegranate Pink",
    "size": "M",
    "sizeTypes": ["REGULAR"],
    "material": "Chanderi Silk Cotton",
    "pattern": "Zari Embroidered",
    "price": { "amountMicros": "4999000000", "currencyCode": "INR" },
    "productDetails": [
      { "sectionName": "Indian Sizing", "attributeName": "Bust Size Code", "attributeValue": "34/M (34 in body bust, 36.5 in garment bust)" },
      { "sectionName": "Fabric", "attributeName": "Lining", "attributeValue": "100% Cotton Mulmul" }
    ]
  }
}
```

---

## 5. Production REST & SSE API Contracts (`/api/v1`)

### Global Contract Conventions
- **Idempotency:** All `POST`, `PUT`, `PATCH` routes require `Idempotency-Key: <uuid-v4>` (24h Redis cache).
- **Tracing:** All responses echo `X-Correlation-ID`.
- **Standard Error Envelope:**
  ```json
  {
    "error": {
      "code": "GST_PRICING_CLIFF_WARNING",
      "message": "Stitched SKU selling price lands inside ₹2,626–₹2,950 dead zone.",
      "details": { "selling_price_paise": 280000 },
      "correlation_id": "req_01J..."
    }
  }
  ```

### Endpoint Catalog

| Domain | Method & Endpoint | Auth / Rate Limit | Contract Summary |
|---|---|---|---|
| **Auth** | `POST /api/v1/auth/login-email` | Public / 10 req/15m IP | Argon2id Email+Password login; issues 15m JWT + `HttpOnly` rotating refresh cookie; merges guest cart/wishlist. |
| **Auth** | `POST /api/v1/auth/otp/send` | Public / 3 req/15m (target+IP) | `{ phone_e164 \| email, channel: "SMS"\|"WHATSAPP"\|"EMAIL", purpose }` → sends TRAI DLT `-S` SMS / Meta Auth / Email OTP. |
| **Auth** | `POST /api/v1/auth/otp/verify` | Public / 5 tries/OTP | `{ request_id, otp, guest_cart_id? }` → verifies & links unified `customers.id` (`account_code`). |
| **Catalog** | `GET /api/v1/catalog/search` | Public / Edge cached 30s | `?locale=hi&q=...&category=...&size=34/M&country_of_origin=IN&sort=popular` → proxies Typesense with live facet counts. |
| **Catalog** | `GET /api/v1/catalog/banners` & `GET /api/v1/catalog/homepage-sections` | Public / Cache Component | Returns active `storefront_banners` (`ANNOUNCEMENT_RIBBON`, `HOME_HERO`, `HOME_EDITORIAL_MID`) and pinned `homepage_sections` + `homepage_section_items`. |
| **Catalog** | `GET /api/v1/catalog/products/{slug}` | Public / Cache Component | Returns style master, translations, `components[]` textile matrix, `variants[]` live stock, `prior_30d_lowest_price_paise`, dual `size_chart`, Legal Metrology block. |
| **Live Sync** | `GET /api/v1/stream/inventory` | Public or Admin JWT | HTTP/2 SSE (`text/event-stream`) subscribed to Redis Pub/Sub `inv:updates` pushing `{ variant_id, node_id, available_qty, status }` in `<2s`. |
| **Logistics** | `GET /api/v1/serviceability/{pincode}` | Public / Redis 24h | `?sku=...&cart_value_paise=...` → `{ serviceable, edd_min_date, edd_max_date, cod_allowed, partial_cod_required, bopis_stores[] }`. |
| **Engagement** | `POST /api/v1/telemetry/engagement` | Signed Session Token | Accepts batched `≤64 KB` beacons (`PDP_DWELL`, `CARD_CLICK`, `ZOOM_CLICK`, `VIDEO_PLAY`, `SHARE_CLICK`, `ATC_CLICK`) into `stream:engagement`. |
| **Addresses** | `GET/POST/PATCH/DELETE /api/v1/account/addresses` | Customer JWT | Manages multiple labeled addresses (`HOME`/`WORK`/`GIFT`/`OTHER`), live pincode check, and GST Place of Supply state code. |
| **DPDP** | `GET/POST /api/v1/account/consents` | Customer JWT or Session | Logs unbundled `GRANTED`/`WITHDRAWN` consent events to `user_consent_logs` & syncs Consent Mode v2 / Meta CAPI. |
| **Cart** | `POST /api/v1/cart/items` | Guest or Customer | `{ variant_id, qty }` → validates stock, computes per-piece GST 2.0 splits (`5%` vs `18%`). |
| **Cart** | `POST /api/v1/cart/apply-tender` | Customer JWT | `{ coupon_code?, gift_voucher_code?, voucher_otp?, use_store_credit? }` → validates `NORETURN5` flags & soft-locks closed-loop voucher. |
| **Checkout** | `POST /api/v1/checkout/sessions` | Customer JWT + Idempotency | `{ address_id, payment_preference, gstin? }` → runs 3-stage RTO risk score, acquires 10m Redis/PG stock lock, initiates Hyperswitch/PA-CB intent. |
| **Webhooks** | `POST /api/v1/webhooks/payments/{pg}` | HMAC-SHA256 Verified | Idempotently captures payment, allocates single-node stock, queues `order.confirmed` in Outbox. |
| **Webhooks** | `POST /api/v1/webhooks/logistics/clickpost` | Bearer Signature Verified | Ingests carrier scans (`PICKED`, `OFD`, `NDR`, `DELIVERED`, `RTO`, `QC_PASSED`); triggers WhatsApp NDR bot or instant refund payout. |
| **Returns** | `POST /api/v1/returns/validate-eligibility` | Customer JWT | Pre-T&C gate: validates `account_id` ownership, 7-day window, and `return_waived_by_promo == false`. |
| **Returns** | `POST /api/v1/returns` | Customer JWT + Idempotency | Logs `RETURN_TC_ACCEPTANCE`, attaches S3 `proof_photo_keys[]`, creates `PENDING_EMPLOYEE_REVIEW` ticket. |
| **Admin RMA** | `GET /api/v1/admin/returns/{id}/dossier` | Staff (`EMPLOYEE+`) | Returns split-screen proof comparison + `customer_purchase_risk_summary` across all lifetime orders. |
| **Admin RMA** | `POST /api/v1/admin/returns/{id}/decision` | Staff (`EMPLOYEE+`) + Idemp. | Commits `return_validation_reviews`, triggers click-button notification, books Doorstep QC / Hand-in-Hand Exchange. |
| **Admin Excel** | `POST /api/v1/admin/media/presign-post` | Staff (`EMPLOYEE+`) | Issues policy-locked AWS S3 Presigned POST credentials (`image/*`, `Content-MD5`, `10 KB–15 MB`). |
| **Admin Excel** | `POST /api/v1/admin/inventory/excel-import` | Staff (`EMPLOYEE+`) + Idemp. | Queues 3-tab `.xlsx` (`DRY_RUN` / `COMMIT`) + SKU image pairing; Owner approves via `POST /api/v1/admin/owner/catalog/approve`. |
| **Owner Fin.** | `GET /api/v1/admin/owner/finance/summary` | Staff (`OWNER` ONLY) | Returns GMV, Net Revenue, GST 2.0 `5%`/`18%` splits, Section 34 Credit Notes, COD UTRs, MDRs, and SKU Engagement ROI. |
| **Owner RBAC** | `GET/PATCH /api/v1/admin/owner/staff/{id}` | Staff (`OWNER` ONLY) + Idemp. | Manages Employee `approval_status` (`PENDING_APPROVAL` \| `APPROVED` \| `SUSPENDED`), `is_active`, and per-employee `permissions_json` toggles (`inventory:stock_update`, `returns:validate`, `catalog:publish`, `pricing:publish`, `banners:publish`, `homepage:publish`). |
| **Owner Diffs** | `GET/POST /api/v1/admin/owner/approvals/{id}` | Staff (`OWNER` ONLY) + Idemp. | Visual Diff Approvals queue reviewing `merchandising_change_proposals` with side-by-side `previewMode` diffs before live publish. |
| **Studio** | `POST /api/v1/admin/studio/actions` | Staff (`APPROVED` + `is_active`) | Evaluates `canPublishDirectly(staff, permission)` across Visual Product Studio, Banner Manager, and Front-Page Merchandiser: executes `Publish Live` (`staff_audit_logs` & `variant_price_history`) or queues `Submit Proposal to Owner` (`merchandising_change_proposals`). |
| **Care & Msg** | `POST /api/v1/support/preset-trigger` | Customer / Session | Routes Zapier/n8n preset menu actions (`TRACK_ORDER`, `SIZE_HELP`, etc.). |
| **Care & Msg** | `POST /api/v1/support/ai-chat` | Customer / Session | Guardrailed read-only AI stylist with 4 deterministic tools and `escalate_to_employee` fallback. |
| **Care & Msg** | `POST /api/v1/admin/messages/dispatch` | Staff (`EMPLOYEE+`) + Idemp. | Powers "Click button → msg sent to user" across WhatsApp Cloud API (INR) / TRAI DLT `-S` SMS / Email. |
| **QR Redirect** | `GET /q/{short_code}` | Public | Logs city/device scan to `qr_scan_events` and returns `302` redirect to `/about-us?utm_source=qr&utm_campaign={short_code}`. |
| **Finance** | `GET /api/v1/orders/{id}/invoice.pdf` | Customer JWT or Admin | Returns signed S3 URL for GST 2.0 Tax Invoice (or LUT Commercial Export Invoice) and Section 34 Credit Notes. |
