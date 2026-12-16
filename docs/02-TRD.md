# Technical Requirements Document (TRD) — Petals and Company

**Architecture Style:** Event-Driven Modular Monolith + RSC-First Edge Storefront  
**Primary Region:** AWS `ap-south-1` (Mumbai) for low domestic 4G latency and Indian RBI/DPDP data residency  
**Frontend Stack:** Next.js 16.3+ (App Router, React 19.3, Turbopack, Node.js runtime) + Tailwind CSS v4 + `next-intl`  
**Backend Stack:** NestJS (TypeScript, Fastify adapter) + Drizzle ORM / Prisma + PostgreSQL 16+ + Redis 7 + BullMQ + Typesense  

---

## 1. System Architecture & Technology Stack

Petals and Company hosts Cart pricing, GST 2.0 per-piece tax computation, closed-loop Gift Voucher ledgers, Inventory Reservations, and Return Validation inside a single **Event-Driven Modular Monolith**. This guarantees sub-100 ms ACID PostgreSQL transactions without distributed-saga latency during 5×–10× festive traffic bursts. All latency-tolerant or external workflows—Typesense sync, S3/ImageKit validation, Google Merchant API v1 pushes, courier AWB creation, WhatsApp/DLT SMS dispatch, and Zapier/n8n webhooks—execute asynchronously via a **Transactional Outbox** drained by Redis/BullMQ worker pods.

### 1.1 Next.js 16 Runtime & Caching Constraints
- **Node.js Runtime Required for Cache Components:** Next.js 16 `cacheComponents: true` (`'use cache'`, `cacheLife`, `cacheTag`) requires the **Node.js runtime** (never the deprecated `runtime = 'edge'` route export). Request-level interception (locale detection, session checks, `/q/{short_code}` fast redirects) runs via `proxy.ts` (replacing `middleware.ts` in Next.js 16).
- **Explicit Two-Arg Cache Invalidation:**
  - Admin Server Actions call `updateTag('product:' + slug)` for immediate read-your-own-writes consistency after staff stock edits.
  - Outbox/Webhook Route Handlers call `revalidateTag('product:' + slug, { expire: 0 })` for immediate stock-out purge and `revalidateTag('catalog', 'max')` for stale-while-revalidate category updates (avoiding deprecated single-argument `revalidateTag(tag)`).
- **Client Bundle Budget:** Static shells + React Server Components keep compressed client JS **< 200 KB** (delivering ~87% CWV pass rate vs. 34% above 500 KB).

### 1.2 Stack Matrix & Omnichannel Upgrade Path

| Layer | Technology Selection | Engineering Rationale |
|---|---|---|
| **Storefront & Admin UI** | Next.js 16.3+ (App Router, React 19.3, Turbopack, Node.js runtime) + Tailwind CSS v4 + `next-intl` | Static-first ISR improves LCP by 400–600 ms over per-request SSR; shared TypeScript/Zod contracts with backend; zero-JS RSC shells. |
| **Core Backend API** | NestJS (TypeScript, Fastify adapter) + Drizzle ORM / Prisma | Strict modular domain boundaries (`Catalog`, `Inventory`, `PricingGST`, `CartCheckout`, `OMS`, `Returns`, `Care`, `Analytics`, `Finance`) with declarative `@RequirePermissions(...)` RBAC guards. |
| **Primary Transactional DB** | PostgreSQL 16+ (AWS RDS Multi-AZ) + RDS Proxy / PgBouncer + `pg_partman` | ACID inventory ledgers, immutable GST 2.0 invoices/Section 34 credit notes, double-entry voucher ledgers, monthly RANGE-partitioned engagement telemetry, and connection pooling under festive bursts. |
| **Cache, Locks & Pub/Sub** | Redis 7 (AWS ElastiCache Multi-AZ) | Atomic Lua flash-sale stock locks, 24h pincode SLA cache, OTP sliding-window rate limits, SSE Pub/Sub fan-out, engagement streams, and BullMQ queues. |
| **Search & Faceting** | Typesense (Self-hosted Docker / Typesense Cloud) | C++ in-RAM index (12–21 ms avg, p95 67 ms benchmarked), Hinglish phonetic synonyms, multi-facet counts, and predictable RAM billing with zero per-query surge fees during Diwali. |
| **Media Storage & CDN** | AWS S3 (`ap-south-1`, private origin) + ImageKit (Origin Mode) | S3 Presigned POST keeps `2400×3000px` master assets portable; ImageKit serves automatic AVIF/WebP (`f-auto`), responsive widths, and adaptive HLS drape video. |
| **Payments & Cross-Border** | Juspay Hyperswitch → Razorpay (Primary) + Cashfree (Secondary) | Open-sourced smart failover (>90% UPI success reported); both hold final RBI PA-CB licenses with automated e-FIRA; RazorpayX Payout Links & Cashfree Cashgram automate COD refunds. |
| **Logistics & Reverse QC** | ClickPost → Delhivery, Shadowfax, Blue Dart, DHL Express (`CSB-V`) | Direct carrier contracts unified for lane routing, automated NDR recovery, Shadowfax Doorstep QC / Hand-in-Hand Exchange, and Delhivery QC 3.0. |

**Omnichannel Scaling Path:** Through 5,000 orders/mo across 1–2 warehouses, the native modular monolith OMS avoids middleware sync lag and per-order SaaS fees. When scaling to 5–50+ physical boutiques (Ship-from-Store / BOPIS) or heavy marketplace mix (Myntra, Nykaa Fashion, Ajio), the `domain_outbox_events` stream connects cleanly to **Fynd OMS**, **Unicommerce**, or **Increff (InSC)** serialized QR tracking.

---

## 2. Backend Modular Decomposition & API Governance

### 2.1 Domain Modules
1. **Identity & Auth Module:** Dual customer auth (Email+Password + `+91` OTP) unified into `customers`, isolated `staff_users` boundary, `customer_addresses`, and DPDP `user_consent_logs` / `data_principal_requests`.
2. **Catalog & Localization Module:** `categories`, `products`, `product_components`, `product_variants`, `variant_price_history`, `size_charts`, `product_media`, `storefront_banners`, `homepage_sections`, `homepage_section_items`, `merchandising_change_proposals`, `*_translations`, Typesense sync worker, and Google Merchant API v1 feed builder.
3. **Inventory & Excel Ingestion Module:** `fulfillment_nodes`, `inventory_levels`, `inventory_reservations`, `excel_import_jobs`, `media_staging_assets`, Redis Lua fast-path lock, and HTTP/2 SSE `inv:updates` broadcaster.
4. **Pricing, GST 2.0 & Voucher Module:** Deterministic GST 2.0 calculator, `₹2,626–₹2,950` cliff validator, closed-loop `stored_value_instruments` + `stored_value_ledger`, `gst_invoices`, and `gst_credit_notes`.
5. **Cart, Checkout & OMS Module:** Write-through carts, 3-stage COD/RTO risk engine, deterministic node-routing score (`1. Single-node consolidation → 2. Shortest transit SLA → 3. Stock above safety buffer → 4. Slow-moving boutique liquidation`), Hyperswitch/PA-CB orchestration, and ClickPost shipping/NDR state machine.
6. **Returns Validation & Payouts Module:** Pre-T&C `account_id` eligibility validator, `return_requests`, `return_validation_reviews` (cross-purchase dossier), Doorstep QC webhooks, and `refund_payouts`.
7. **Customer Care & Outbound Messaging Module:** Zapier/n8n preset webhook adapter, guardrailed read-only AI Care agent, Meta WhatsApp Cloud API (INR) + TRAI DLT `-S` SMS dispatcher, and `outbound_message_logs`.
8. **Analytics & QR Attribution Module:** `product_engagement_events` (`pg_partman`), `product_engagement_daily`, `qr_campaigns`, and `qr_scan_events`.

### 2.2 API Governance & Migration Safety
- **Contract-First OpenAPI 3.1 + Zod:** Every `/api/v1` endpoint is defined via shared Zod schemas generating OpenAPI 3.1 specs for frontend mock-to-live parity.
- **Idempotency & Monetary Precision:** All `POST`/`PUT`/`PATCH` mutating endpoints enforce a mandatory `Idempotency-Key` UUID header cached in Redis for 24h. All monetary fields transmit integer minor units (`paise`, `cents`, `fils`) + ISO-4217 currency code.
- **Standardized Error Envelope & Correlation IDs:** Every request carries `X-Correlation-ID` (propagated to logs, traces, and Outbox events) and returns RFC 7807-style `{ error: { code, message, details?, correlation_id } }`.
- **Zero-Downtime Migrations:** All PostgreSQL schema changes follow expand-and-contract rollouts (additive nullable columns/tables first, dual-write/backfill, verified reconciliation, then contract).

---

## 3. Live Frontend–Backend Inventory Sync & Zero-Oversell Engine

1. **Normal-Traffic Write Path:** Checkout initiation executes a PostgreSQL transaction using `SELECT ... FOR UPDATE` (or bounded-pool `SKIP LOCKED` for hot SKUs) guarded by `CHECK (on_hand_qty >= reserved_qty + damaged_qty)` and a **10-minute (600s–900s configurable) `inventory_reservations` TTL** swept every 60s by BullMQ.
2. **Flash-Sale Spike Path:** High-velocity drops switch dynamically to an atomic Redis Lua `EVAL` script (`inv:avail:{variant_id}:{node_id}`) verifying `stock >= qty` and executing `DECRBY` in one atomic operation, reconciling to PostgreSQL every 5 min with a `< 5 units` safety buffer that pauses external feeds.
3. **Real-Time Storefront & Admin Push (< 2s):**
   - Stock mutations commit in PostgreSQL, update Redis, and `PUBLISH inv:updates`.
   - `GET /api/v1/stream/inventory?product_id={uuid}` serves **HTTP/2 Server-Sent Events (SSE)** (`Content-Type: text/event-stream`). SSE avoids HTTP/1.1's 6-connection limit over HTTP/2, traverses firewalls cleanly, auto-reconnects via `Last-Event-ID`, and lets React batch DOM updates in `requestAnimationFrame`.
   - Outbox `inventory.changed` events trigger `revalidateTag('product:' + slug, { expire: 0 })` and incremental Typesense `in_stock_sizes` updates within 1–3s.
4. **Concurrent Admin Edits:** Staff stock updates enforce optimistic locking via `inventory_levels.version` (`WHERE version = $expected`).

---

## 4. Bulk Excel Ingestion (`Excel se data`) & Image Pairing (`Image?`)

Because Excel's modern "Place in Cell" feature stores images as `xl/richData/rdRichValueWebImage.xml` rather than legacy drawing anchors—causing `exceljs`/`openpyxl`/`SheetJS` to miss images and bloat workbooks—binary image transfer is strictly decoupled from `.xlsx` spreadsheets:

1. **Standardized 3-Tab `.xlsx` Template (`exceljs` + BullMQ):**
   - `Products`: `style_code`, `title_en`, `title_hi`, `category_slug`, `construction_type`, `set_type`, `country_of_origin_code`, `hsn_code`, `is_fabric_flat_5pct`, `is_handicraft_shawl_5pct`, `wash_care_en`, `wash_care_hi`, `legal_metrology_json`, `occasion_tags`, `craft_tags`.
   - `Components`: `style_code`, `component_role`, `fabric_name`, `fiber_composition_json`, `cut_length_meters`, `has_lining`, `lining_fabric`, `opacity_score`.
   - `Variants_Stock`: `style_code`, `sku_code`, `ean_13`, `color_family`, `color_display_name`, `color_hex`, `size_code`, `mrp_inr`, `selling_price_inr`, `node_code`, `on_hand_qty`, `image_filename_prefix_or_urls`.
2. **Mandatory `DRY_RUN` Validation:** Validates 8-digit HSN codes, `selling_price <= mrp`, mandatory unstitched `cut_length_meters`, valid `30/XS–46/4XL` size codes, duplicate SKUs, and flags stitched SKUs in the **GST 2.0 `₹2,626–₹2,950` pricing dead zone** (`excel_import_row_errors`). Employees review errors or export an annotated `.xlsx` before triggering `COMMIT`.
3. **Three Deterministic Image Pairing Modes (S3 Presigned POST):**
   - Browsers upload directly to private S3 using policy-locked Presigned POST URLs (`10 KB–15 MB`, `starts-with: ["$Content-Type", "image/"]`, `Content-MD5` verification, backend UUID keys).
   - **Mode A (SKU-Named Multi-File / ZIP):** Assets named `SKD2601-RNI_01_HERO.jpg`, `SKD2601-RNI_02_BACK.jpg`, `SKD2601-RNI_03_MACRO.jpg` trigger a BullMQ worker validating `≥1500×1500px`, stripping EXIF metadata, and binding `product_media`.
   - **Mode B (Cloud URL Mirroring):** Worker fetches vendor Google Drive/Dropbox/S3 links, verifies MIME/resolution, re-uploads to Petals and Company's private S3 bucket (zero hotlinking), and links records.
   - **Mode C (Orphan-Image Reconciliation & Owner Publish Gate):** Unmatched photos land in `media_staging_assets (UNMATCHED)`; imageless styles hold in `DRAFT_PENDING_MEDIA`. Employees drag-and-drop photos onto SKU cards, then submit to `PENDING_OWNER_APPROVAL` before live storefront publish.

---

## 5. Authentication, Staff RBAC & Security Architecture

- **Unified Customer Auth:** Email + Password (`Argon2id` + email verification OTP) AND `+91` Mobile OTP (6-digit salted hash in Redis, 5-min TTL, sliding window 3 sends/15m per phone & IP) map to one `customers.id` (`account_code: PNC-ACC-XXXXXX`). Linking a second identifier requires active OTP verification before merging guest carts/wishlists. Issues 15-min JWT access tokens + rotating opaque refresh tokens (`HttpOnly; Secure; SameSite=Lax`, full token-family revocation on reuse).
- **Isolated Staff Auth & Owner-Approved Per-Employee Permissions:** `staff_users` (`aud: "petals-admin"`) enforces Email + Password + mandatory **TOTP MFA** AND blocks `/admin` login unless `approval_status === 'APPROVED'` and `is_active === true` (recording `approved_by_owner_id`, `approved_at`, and `permissions_updated_at`).
  - `EMPLOYEE`: Base draft/ops permissions (`catalog:draft`, `catalog:excel_import`, `order:fulfill`, `care:reply`, `msg:trigger_template`) plus Owner-toggled per-employee permissions in `staff_users.permissions_json`: `inventory:stock_update`, `returns:validate`, `catalog:publish`, `pricing:publish`, `banners:publish`, `homepage:publish`. Studio actions across `/admin/studio` (*Visual Product Studio*, *Visual Banner Manager*, *Front-Page Merchandiser*) evaluate `canPublishDirectly(staff, permission)`: ON executes **`Publish Live`** (writing `staff_audit_logs` and `variant_price_history`); OFF executes **`Submit Proposal to Owner`** into `merchandising_change_proposals` for `/admin/owner/approvals`.
  - `OWNER`: Full Employee & Studio direct-publish permissions + strictly `OWNER`-only governance (`finance:read`, `finance:export`, `catalog:approve_publish`, `catalog:delete`, `rma:override`, `staff:manage`, `audit:read`). `finance:read` can never be assigned to `EMPLOYEE`.
- **Audit & Compliance Hardening:** Mutating admin actions log `before_json`/`after_json` to `staff_audit_logs` retained **≥ 1 year** (DPDP Rules 2025 Rule 6 & Rule 8(3) + CERT-In 180-day ICT log retention). Enforces OWASP Top 10:2025, TLS 1.3, AWS KMS AES-256 encryption at rest, HMAC-SHA256 webhooks, and incident runbook (**CERT-In 6h** + **DPDP Board initial intimation without delay / 72h follow-up**).

---

## 6. Customer Care, AI Guardrails, Messaging & Return Validation

### 6.1 Zapier Preset Adapter (`POST /api/v1/support/preset-trigger`)
- Configured via `support_preset_flows.automation_engine` (`ZAPIER | N8N | NATIVE`).
- At launch (< 1,500 triggers/mo), Zapier handles non-technical pre-set menus and Google Sheets/CRM logging. High-volume order alerts and admin "Click button → msg sent to user" dispatches bypass Zapier via the **Native NestJS BullMQ Outbox** ($0 marginal orchestration cost, Mumbai residency). Because the adapter shares one JSON webhook contract, high-volume preset flows can switch to self-hosted AWS Mumbai **n8n** (~$15/mo flat) with zero code changes.

### 6.2 Guardrailed Read-Only AI Care Agent (`POST /api/v1/support/ai-chat`)
Engineered against **OWASP LLM01/LLM06/LLM09/LLM10:2025**, **Agentic Top 10 (ASI01–ASI03)**, and *Moffatt v. Air Canada* (preventing legally binding fabricated refund promises):
1. **Visible AI Label:** Every response displays `Petals Virtual Stylist (AI)`.
2. **Read-Only Tool Scoping:** Short-lived session token exposes only 4 deterministic read-only tools: `lookup_product_specs`, `convert_indian_size`, `check_pincode_sla`, `get_order_tracking`. **Zero write, refund, discount, or cancellation tools exist.**
3. **Live Policy Grounding:** Policy answers retrieve exact clauses from `terms_documents (is_current = TRUE)`.
4. **Prompt-Injection & Spend Caps:** Untrusted input delimited; per-session rate limits + hard monthly LLM API budget cap.
5. **Deterministic Human Escalation:** Refund exceptions, defect disputes, discount requests, or negative sentiment auto-invoke `escalate_to_employee`, creating an `ESCALATED` ticket in `support_conversations` linked to the customer's `account_id` dossier.

### 6.3 Admin "Click Button → Msg Sent to User" & 2026 Telecom Rules
Every Employee/Owner trigger button calls `POST /api/v1/admin/messages/dispatch` with `Idempotency-Key`, writing an immutable `outbound_message_logs` row:
- **Meta WhatsApp Cloud API (Direct, INR Billing):** Mandatory migration to INR billing ahead of **Dec 31, 2026** (non-INR Indian accounts stop Jan 1, 2027). India wholesale rates (+ 18% GST): Utility `₹0.1150/msg`, Auth `₹0.1150/msg`, Service replies `₹0.1150/msg` after first 1,000 free/mo, Marketing `₹0.8631/msg`. CI template linting blocks promotional copy inside Utility templates to prevent 7.5× Marketing reclassification.
- **TRAI DLT SMS Fallback (TCCCPR Nov 2026):** Enforces PE ID, 6-char Sender Header with `-S Service` for login/reset OTPs (Third Amendment, Sep 18, 2026), `≥30%` fixed copy with `"Petals and Company"`, pre-tagged variables (`#number#`, `#url#`, `#cbn#`, `#alphanumeric#` ≤40 chars per Nov 18, 2025 direction), whitelisted URLs, declared **PE–TM Chain Binding** (max 2 telemarketers), and 90-day template-activity monitoring.

### 6.4 4-Stage Return Validation Pipeline
1. `POST /api/v1/returns/validate-eligibility`: Verifies `order.customer_id == auth.user_id`, `delivered_at + 7 days >= now()`, and `return_waived_by_promo == false` *before* presenting Return & Exchange T&C.
2. `POST /api/v1/returns`: Logs explicit `RETURN_TC_ACCEPTANCE` in `user_consent_logs`, requires S3 proof photo keys (garment + intact tamper-evident tag/barcode + defect), creates `PENDING_EMPLOYEE_REVIEW` ticket.
3. `GET /api/v1/admin/returns/{id}/dossier`: Joins `return_requests` with `customer_purchase_risk_summary` across *all lifetime purchases* (`total_valid_orders`, `total_delivered_spend_paise`, `return_rate_90d_pct`, `returns_last_30d`, `total_rejected_returns`, `rto_count_lifetime`), auto-flagging `LOW (<15%)`, `MEDIUM (15%–39%)`, `HIGH (≥40% over 90d or ≥3 returns in 30d)`.
4. `POST /api/v1/admin/returns/{id}/decision`: Records immutable `return_validation_reviews`, sends click-button customer notification, and books Shadowfax Hand-in-Hand Exchange / Doorstep QC (or Delhivery QC 3.0 capped at ≤6 checks).

---

## 7. Product Engagement Analytics Pipeline

- **DPDP Consent Gate:** Active only when `ANALYTICS_ENGAGEMENT` consent is granted; otherwise increments strictly anonymous cookieless aggregate page-view counters.
- **Resilient `< 2 KB` Collector:** Combines `document.visibilityState` + `IntersectionObserver` + 30s user-inactivity timer to measure `active_dwell_ms`. Flushes via `navigator.sendBeacon('/api/v1/telemetry/engagement')` (with `fetch(..., { keepalive: true })` fallback) on `visibilitychange` (hidden) and `pagehide` (surviving iOS Safari tab kills/bfcache), chunked under 64 KB and authenticated with a short-lived signed session token (since Safari/Firefox omit `Referer` and send `Origin: null` on beacons).
- **Partitioned Storage:** Appends to Redis Stream `stream:engagement` → batch-flushes every 60s into monthly `pg_partman` RANGE-partitioned `product_engagement_events` → hourly rollup into `product_engagement_daily` → feeds Typesense `engagement_popularity_score`.

---

## 8. Payments, GST 2.0, COD/RTO Defense, Refunds & Exports

- **Payments:** Juspay Hyperswitch (`Razorpay` Primary + `Cashfree` Secondary). Mobile checkout prioritizes **UPI Intent** → RuPay Credit on UPI / Credit Lines → RBI CoF Tokenised Cards (Nov 27, 2026 Directions; zero raw PANs) → Netbanking → No-Cost EMI (>₹5,000). Zero customer UPI surcharging; `mdr_fee_paise` / `mdr_gst_paise` instrumented for NPCI's deferred 0.40% UPI MDR (>₹2,000, ₹300 cap).
- **International PA-CB & CSB-V Exports:** `USD/GBP/SGD/AUD/AED/CAD` collect exclusively via RBI-authorised PA-CB (`Razorpay` or `Cashfree`, ₹25L/tx cap, Apple Pay, automated e-FIRA; excluding Stripe India & PayPal). DDP landed-cost checkout quotes duties upfront. Parcels ship via DHL Express on **CSB-V** under Petals and Company's own 10-digit DGFT IEC, annual Form GST RFD-11 LUT, and ICEGATE AD Code (₹10L cap removed April 1, 2026; 9-mo FX / 12-mo INR FEMA realization window; finance tracks post-Dec 31, 2026 RoDTEP notifications).
- **GST 2.0 Engine (CBIC Notif 9/2025-CT(R)):**
  - Unstitched suit packs (`is_fabric_flat_5pct = TRUE`, HSN Ch 50–55) and qualifying handmade shawls (`is_handicraft_shawl_5pct = TRUE`) → flat **5% GST** at any price.
  - Stitched garments (HSN Ch 61/62) → evaluated **per piece after pre-supply invoice discount**: `net_unit_incl / 1.05 <= ₹2,500` (max shelf `₹2,625.00`) = **5% GST**; above ₹2,500 = **18% GST on full value from ₹1** (break-even recovery only at `₹2,950.01`). PIM blocks/alerts on `₹2,626–₹2,950`.
  - Intrastate (`node.state_code == place_of_supply_code`) splits 50/50 `CGST + SGST`; interstate uses `IGST`. Free domestic shipping >₹1,499 avoids mixed-rate freight ambiguity; 3PL inbound courier invoices (SAC 996812) claim 18% ITC.
  - Automated Section 34 Credit Notes (Nov 30 post-FY cutoff), B2B IRP e-Invoicing ≥₹5 Cr turnover, and zero-GST closed-loop Gift Vouchers/breakage (`is_cash_redeemable = FALSE`, CBIC Circular 243/37/2024-GST).
- **3-Stage COD/RTO Defense & Instant Refunds:** Scores `0–100` (`LOW 0–35` COD + UPI nudge; `MEDIUM 36–70` Partial COD ₹250–₹500 UPI deposit or WhatsApp confirmation; `HIGH 71–100` Prepaid Only). Doorstep QC Pass auto-triggers Instant PG Source Reversal (prepaid) or RazorpayX Payout Link / Cashfree Cashgram (COD UPI/IMPS with Penniless/Reverse Penny Drop check, ₹4–₹9 fee, <2h target) + 1-tap Store Credit.

---

## 9. Multi-Language, Google Ecosystem & Technical SEO

- **Localization:** `next-intl` with `/en/...` and `/hi/...` routes, `messages/{locale}.json` static UI chrome, PostgreSQL `*_translations` with `COALESCE(t.title, en.title)` fallback, `Tiro Devanagari Hindi` + `Noto Sans Devanagari`, and multilingual Typesense indexing.
- **Google Merchant API v1 (Content API v2.1 sunset Aug 18, 2026):** `productInputs:insert`/`patch` with `dataSource`, `amountMicros`, `currencyCode: "INR"`, `1500×1500px+` ImageKit URLs (ahead of Jan 31, 2027 500×500px floor), omitting unsupported `"IN"` `sizeSystem` while placing `34/M` in `title` and `productDetails`.
- **GBP & GA4 sGTM:** Google Business Profile API for flagship Jaipur physical studio (2-week approval queue; avoiding deprecated Q&A API). Server-Side GTM (`data.petalsandcompany.in`) + Consent Mode v2 default-denied + Meta CAPI (`event_id` deduplication, SHA-256 PII, target EMQ ≥ 8.0).
- **Apparel SEO & Crawl Budget:** Server-rendered `ProductGroup`/`hasVariant`, `OnlineStore`/`MerchantReturnPolicy`, `LocalBusiness` NAP JSON-LD (omitting discontinued FAQ/HowTo rich results). 4-bucket facet canonicalization: (1) high-demand single facets = self-canonical + sitemap, (2) sorts/low-demand facets = canonical to parent, (3) zero-result/session = `noindex, follow`, (4) deep multi-param combinations = `robots.txt Disallow`.

---

## 10. AI Development Workflow (`SKILL.md` 5,000+ Progressive Disclosure)

Structured under `.agents/skills/` (symlinked to `.claude/skills/` and `.cursor/skills/`) per the open `agentskills.io` (AAIF) standard:
- **Level 1 (Metadata, ~50–100 tokens):** YAML frontmatter `name` + `description`.
- **Level 2 (`SKILL.md` core, ≤500 lines / ≤5,000 tokens):** Rules, guardrails, verification steps.
- **Level 3 (`references/`, `scripts/`, `assets/`, 5,000+ tokens on demand):** Deep SQL schemas, WCAG 48-check matrices, HSN tables, Excel templates, and deterministic Python/TS validators:
  - `petals-design-system/` (`tokens.dtcg.json`, `wcag-48-audit.md`, `check_contrast.py`)
  - `petals-gst-pricing/` (`hsn-chapters-50-63.md`, `csb-v-export-checklist.md`, `validate_gst_cliff.py`)
  - `petals-excel-importer/` (`petals_inventory_template.xlsx`, `s3-presigned-policy.md`, `dry_run_excel.ts`)
  - `petals-return-validation/` (`rma-state-machine.md`, `doorstep-qc-mapping.json`)
  - `petals-backend-schema/` (`schema.sql`, `redis-lua-locks.lua`, `verify_migrations.sh`)
  - `petals-compliance-seo/` (`dpdp-checklist.md`, `gmc-v1-mapper.md`, `lint_whatsapp_templates.py`)

---

## 11. Non-Functional Requirements (NFRs) & SLOs

- **Latency & CWV:** 4G Mobile p75 `LCP ≤ 2.5s`, `INP ≤ 200 ms`, `CLS < 0.1`, compressed client JS `< 200 KB`; Backend API `p95 < 150 ms`; Typesense search `p95 < 70 ms`.
- **Availability & Concurrency:** `99.95%` monthly uptime; k6-verified **500 concurrent checkouts on a scarce SKU with zero oversells**; zero webhook loss via transactional Outbox + DLQ.
- **Backup & DR:** AWS RDS automated daily backups (35-day retention) + cross-region encrypted snapshots; `RPO ≤ 5 min`, `RTO ≤ 30 min`.
- **Observability:** Structured JSON logs (`X-Correlation-ID`), OpenTelemetry distributed tracing, Sentry error tracking, Web Vitals RUM segmented by Indian Tier 1/2/3 networks, and `<1 min` uptime alerting.
