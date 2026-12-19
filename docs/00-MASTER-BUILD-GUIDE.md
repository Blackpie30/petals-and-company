# Petals and Company — Unified Step-by-Step Master Build Guide

This single end-to-end build playbook connects all five project specifications—[01-PRD.md](file:///d:/Petals/docs/01-PRD.md), [02-TRD.md](file:///d:/Petals/docs/02-TRD.md), [03-BACKEND-SCHEMA.md](file:///d:/Petals/docs/03-BACKEND-SCHEMA.md) ([schema.sql](file:///d:/Petals/docs/schema.sql)), [04-UI-UX-DESIGN.md](file:///d:/Petals/docs/04-UI-UX-DESIGN.md) ([tokens.css](file:///d:/Petals/docs/tokens.css)), and [05-EXECUTION-ROADMAP.md](file:///d:/Petals/docs/05-EXECUTION-ROADMAP.md)—into one sequential execution path: **Frontend-First (Stage A)** → **Backend-Second (Stage B)** → **External Rails, Compliance & Launch QA (Stage C)**.

---

## Architecture & Build Flow Overview

```text
STAGE A: FRONTEND-FIRST (Next.js 16 + Tailwind v4 + Mock API Adapters)
  Step 1: Project Setup, Blush/Umber Tokens & Bilingual Routing (/en, /hi)
  Step 2: Shared TypeScript/Zod Contracts & Mock Service Layer
  Step 3: Global Shell (Header, Search, Category Toggle Bar, 3-Pillar Footer)
  Step 4: Homepage Carousels & PLP (Faceted Filters, Country of Origin, Sort)
  Step 5: PDP (4:5 Gallery, Dual Fit Modal, Component Textile Card, SSE Stock, Beacon)
  Step 6: Auth (Email/Password + +91 OTP), Account, Multiple Addresses, Cart & Checkout
  Step 7: QR Hangtag /about-us, Hybrid Care Drawer & Pre-T&C Customer Return Portal
  Step 8: Owner & Employee Admin Portal (/admin/owner/* & /admin/employee/*)
     │
     ▼  (Flip NEXT_PUBLIC_API_MODE=live — Zero UI Component Rewrites)
STAGE B: BACKEND-SECOND (NestJS + Fastify + PostgreSQL 16+ + Redis 7 + Typesense)
  Step 9:  Provision AWS Mumbai Infra & Apply schema.sql (9 Domains + pg_partman)
  Step 10: Identity, Dual Auth, Staff MFA RBAC & DPDP Consent Ledger
  Step 11: Catalog, Multi-Language, Typesense Index & Live SSE Inventory Engine
  Step 12: Bulk Excel (.xlsx) Importer & S3 Presigned POST Image Pairing Pipeline
  Step 13: Cart, GST 2.0 Pricing Engine, Closed-Loop Vouchers, Checkout & Invoices
  Step 14: Employee Return Validation Workbench, Engagement Rollups & Hybrid Care APIs
     │
     ▼
STAGE C: EXTERNAL RAILS, STATUTORY GATES & PRODUCTION QA
  Step 15: Payments (Hyperswitch/PA-CB), Logistics (ClickPost), Messaging (Meta INR / DLT)
  Step 16: Google Ecosystem (Merchant API v1, GBP, sGTM GA4), Exports (CSB-V) & Load/WCAG QA
```

---

## Stage A: Frontend-First Build (Contract-Mocked Next.js 16 App)

> **Frontend Rule:** Every page and component consumes `@theme` tokens from [tokens.css](file:///d:/Petals/docs/tokens.css) (zero raw hex codes) and fetches data strictly through `src/services/api/` TypeScript interfaces matching [03-BACKEND-SCHEMA.md](file:///d:/Petals/docs/03-BACKEND-SCHEMA.md).

### Step 1 — Scaffold Next.js 16, Blush/Mauve/Mocha/Umber Tokens & Bilingual Shell
- **Connects:** [04-UI-UX-DESIGN.md §1–§2](file:///d:/Petals/docs/04-UI-UX-DESIGN.md), [tokens.css](file:///d:/Petals/docs/tokens.css), [02-TRD.md §1.1 & §9](file:///d:/Petals/docs/02-TRD.md), [05-EXECUTION-ROADMAP.md Task A1.1–A1.3](file:///d:/Petals/docs/05-EXECUTION-ROADMAP.md)
- **What to Build:**
  1. Initialize Next.js 16.3+ (App Router, React 19.3, Turbopack, Tailwind CSS v4, TypeScript).
  2. Configure `next.config.ts` with `cacheComponents: true` (Node.js runtime — do not use deprecated `runtime = 'edge'`).
  3. Create `src/proxy.ts` (Next.js 16 replacement for `middleware.ts`) handling `/en` and `/hi` locale resolution via `next-intl`, `/q/[short_code]` redirects, and verified staff session gating for `/admin/*` (redirecting `/admin/login` and unauthenticated requests cleanly to `/[locale]/login`).
  4. Copy [tokens.css](file:///d:/Petals/docs/tokens.css) to `src/app/tokens.css` and import it in `src/app/layout.tsx`.
  5. Load self-hosted Google Fonts via `next/font/google`: `Cormorant Garamond` (500, 600, 700), `Tiro Devanagari Hindi`, `Plus Jakarta Sans` (400–700), `Noto Sans Devanagari` (for `/hi`), and `Inter` (`.price-tabular` for `₹` U+20B9).
  6. Create `messages/en.json` and `messages/hi.json` for static UI chrome.
- **Done Gate:** `npm run build` succeeds; `/en` and `/hi` render `#FFFFF0` Ivory canvas, Deep Charcoal `#1A1718` typography, and soft rounded corners.

### Step 2 — Shared Zod Contracts, Minor-Unit Formatters & Mock API Layer
- **Connects:** [03-BACKEND-SCHEMA.md §5](file:///d:/Petals/docs/03-BACKEND-SCHEMA.md), [04-UI-UX-DESIGN.md §4](file:///d:/Petals/docs/04-UI-UX-DESIGN.md), [05-EXECUTION-ROADMAP.md Task A1.2](file:///d:/Petals/docs/05-EXECUTION-ROADMAP.md)
- **What to Build:**
  1. Create `src/contracts/` Zod schemas matching PostgreSQL & `/api/v1` shapes:
     - `ProductDetailDTO` (`style_code`, `hsn_code`, `is_fabric_flat_5pct`, `country_of_origin_code`, `components[]`, `variants[]` in `paise`, `prior_30d_lowest_price_paise`, `size_chart`, `legal_metrology_json`).
     - `CartDTO` & `GSTBreakdownDTO` (`5%` vs `18%` per-piece calculation, `cgst_paise`, `sgst_paise`, `igst_paise`).
     - `ReturnDossierDTO` (`customer_purchase_risk_summary` fields + `return_requests`).
  2. Create `src/lib/currency.ts` formatting integer minor units (`paise`, `cents`, `fils`) without floating-point math.
  3. Create `src/services/api/` interfaces + `src/services/mocks/` realistic ethnic-wear seed fixtures (kurtas, 3-piece Chanderi suit sets, unstitched 2.5m dress materials, customer orders, admin return dossiers) controlled by `NEXT_PUBLIC_API_MODE=mock|live`.
- **Done Gate:** Type-check passes (`tsc --noEmit`); switching `NEXT_PUBLIC_API_MODE` toggles between mock fixtures and `/api/v1` fetch clients cleanly.

### Step 3 — Global Chrome: Sticky Header, Predictive Search & 3-Pillar Footer
- **Connects:** [01-PRD.md §3.1 & §3.6](file:///d:/Petals/docs/01-PRD.md), [04-UI-UX-DESIGN.md §2 (Pillars 6–9) & §3.1](file:///d:/Petals/docs/04-UI-UX-DESIGN.md), [05-EXECUTION-ROADMAP.md Task A2.1](file:///d:/Petals/docs/05-EXECUTION-ROADMAP.md)
- **What to Build:**
  1. **Announcement Ribbon:** Blush `#F8BED7` bar with Deep Charcoal `#1A1718` text (`rounded-b-xl`).
  2. **Sticky Header (`z-30`):** Petals and Company `< 10 KB` SVG wordmark, 7-category Aza Fashions-inspired Multi-Column Mega-Menu (*3 pcs kurti set, 2 pcs kurti set, Indo western, Co-ord set, Kaftan, Festive wear party wear, Daily wear*) with featured Lookbook Card, predictive Search Bar overlay, Language Switcher (`EN`/`HI`), Account icon, Wish-List badge, and Cart Drawer trigger.
  3. **Deep Charcoal Footer (`#1A1718`):** Column 1 (Payment badges: UPI/RuPay/Visa/Mastercard/Netbanking/COD + Legal/Compliance links), Column 2 (Instagram, WhatsApp Concierge, Facebook, phone `+91 9983692256`, `petalsncompany@gmail.com`, Jaipur address + unbundled DPDP newsletter opt-in). Collapsible `rounded-xl` accordions on mobile.
- **Done Gate:** All touch targets `≥ 44×44px`; keyboard tab + `:focus-visible` (`#099197` 2px outline) works across mega-menu and footer.

### Step 4 — Homepage, Category Inventory Toggle Bar & Faceted PLP
- **Connects:** [01-PRD.md §3.1–§3.2](file:///d:/Petals/docs/01-PRD.md), [04-UI-UX-DESIGN.md §2 (Pillar 9) & §3.1](file:///d:/Petals/docs/04-UI-UX-DESIGN.md), [05-EXECUTION-ROADMAP.md Task A2.2–A2.3](file:///d:/Petals/docs/05-EXECUTION-ROADMAP.md)
- **What to Build:**
  1. **Editorial Hero (`/[locale]`):** Rounded `16:9` desktop / `3:4` mobile campaign hero (`rounded-2xl`) + swipeable 7-category `CategoryCarousel` with Blush/Deep-Charcoal pill CTAs (`rounded-full`).
  2. **Category Inventory Toggle Bar (`z-20`):** Horizontal pill strip across the 7 signature categories (`[All]`, `[3 pcs kurti set]`, `[2 pcs kurti set]`, `[Indo western]`, `[Co-ord set]`, `[Kaftan]`, `[Festive wear party wear]`, `[Daily wear]`) + `Ready-to-Wear / Unstitched` & `In-Stock Only` toggles with `.petals-shimmer` Bonkers-style diagonal skeletons and URL query sync.
  3. **Product Carousels & `4:5` Cards:** Touch-swipeable carousels (*New Festive Arrivals*, *Most Loved*, *Unstitched Craft Editions*) using `aspect-[4/5]` cards, Wishlist heart toggle, real low-stock pill (`#FBE6A0`), and 30-day lowest prior price when discounted.
  4. **PLP (`/[locale]/c/[...slug]`):** Desktop Facet Sidebar / Mobile Bottom Sheet (`z-60`) with Set Composition, Indian Size (`30/XS–46/4XL`), Color Family, Kurta vs. Dupatta Fabric, Craft, Fit, Neckline, Sleeve, Lining, Occasion, Price, and **Country of Origin** filter + Sort By (`Featured`, `Newest`, `Price Low–High`, `Price High–Low`, `Discount %`). Explicit *Featured* badge on promoted cards.
- **Done Gate:** Filtering and sorting sync to URL params cleanly; mobile 2-column / desktop 4-column grid maintains `CLS 0.00`.

### Step 5 — Product Detail Page (PDP), Live SSE Stock & Engagement Telemetry
- **Connects:** [01-PRD.md §3.3 & §4](file:///d:/Petals/docs/01-PRD.md), [02-TRD.md §3 & §7](file:///d:/Petals/docs/02-TRD.md), [04-UI-UX-DESIGN.md §2–§3](file:///d:/Petals/docs/04-UI-UX-DESIGN.md), [05-EXECUTION-ROADMAP.md Task A3.1–A3.4](file:///d:/Petals/docs/05-EXECUTION-ROADMAP.md)
- **What to Build:**
  1. **Media Gallery & Share (`/[locale]/p/[slug]`):** `4:5` studio packshots, pinch-to-zoom embroidery macro modal, 6–10s adaptive HLS drape video player, and `44×44px` circular Share button (Web Share API + WhatsApp `wa.me` + Copy-Link toast).
  2. **`IndianSizeSelector` & `DualFitModal`:** `44×44px` pills (`30/XS–46/4XL`), Body vs. Finished Garment table (`in`/`cm` toggle), `+2.5 in` bust ease, model measurements, and **Cross-Brand Fit Translator** (`Biba / Fabindia / Libas / W`). Switches to `Unstitched — 2.5m Top • 2.5m Bottom • 2.25m Dupatta` badge for unstitched sets.
  3. **`ComponentTextileCard` & Legal Metrology Block:** Independent fabric, fiber %, lining, GSM, and opacity (`1–5`) per component (`Kurta`, `Bottom`, `Dupatta`, `Lining`) + full statutory Legal Metrology block + 30-day lowest prior price.
  4. **`PincodeDeliveryWidget` & Live SSE Hook (`useInventoryStream`):** Pincode EDD + COD/Partial-COD checker; simulated SSE stock stream updating size pills in real time (`Only 2 left in 34/M` / `Out of Stock`); `64px` `StickyMobileATCBar` (`z-40`).
  5. **DPDP Rule 3 Consent Banner & `< 2 KB` Telemetry Hook:** Standalone bilingual privacy notice with unbundled unticked toggles (`ORDER_FULFILMENT`, `ANALYTICS_ENGAGEMENT`, `MARKETING_WHATSAPP`, `MARKETING_EMAIL`, `AD_PERSONALIZATION`). Engagement hook tracks `active_dwell_ms` (Page Visibility + IntersectionObserver + 30s idle pause) and flushes via `sendBeacon` on `visibilitychange`/`pagehide` only when consented.
- **Done Gate:** Toggling consent off stops telemetry beacons; simulated SSE event flips size pill without page reload.

### Step 6 — Account, Dual Auth, Multiple Addresses, Cart Drawer & Checkout
- **Connects:** [01-PRD.md §3.4–§3.5](file:///d:/Petals/docs/01-PRD.md), [02-TRD.md §5 & §8](file:///d:/Petals/docs/02-TRD.md), [04-UI-UX-DESIGN.md §2–§3](file:///d:/Petals/docs/04-UI-UX-DESIGN.md), [05-EXECUTION-ROADMAP.md Task A4.1–A4.2](file:///d:/Petals/docs/05-EXECUTION-ROADMAP.md)
- **What to Build:**
  1. **Unified Auth Modal:** Tab 1: **Email + Password** login/signup; Tab 2: **+91 Mobile OTP** (SMS/WhatsApp). Both resolve to unified `account_code` (`PNC-ACC-XXXXXX`) and merge guest cart/wishlist.
  2. **Account Portal (`/[locale]/account`):** Profile (preferred size, locale), Wish-List tab, **Multiple Addresses** CRUD (`HOME`, `WORK`, `GIFT`, `OTHER` with independent `is_default_shipping` / `is_default_billing` + live pincode check), Order History with live shipment stepper (`#96D1AA` completed / `#099197` active), GST Invoice PDF view, and `/account/privacy` consent withdrawal controls.
  3. **Slide-Over Cart Drawer (`z-60`) & 1-Click Checkout (`/[locale]/checkout`):**
     - Itemized GST 2.0 `5%` vs. `18%` tax breakdown (client-side preview matching backend rules), zero hidden platform fees, free domestic shipping above ₹1,499.
     - Coupon box (surfaces explicit final-sale consent notice for `NORETURN5`) + closed-loop Gift Voucher + Store Credit split tender.
     - Address selector + Payment Orchestrator UI: **UPI Intent** first (GPay/PhonePe/Paytm/BHIM), RuPay Credit on UPI, Tokenised Card, Netbanking, No-Cost EMI (`>₹5,000`), and 3-stage COD / Partial-COD UI + international currency/DDP duties preview.
  4. **Legal Hub:** `/terms-and-conditions`, `/return-exchange-policy`, `/shipping-policy`, `/privacy-notice`, `/compliance/ccpa-dark-patterns`.
- **Done Gate:** Checkout computes exact 5%/18% stitched vs. 5% unstitched tax splits; zero customer UPI surcharge appears anywhere.

### Step 7 — QR Hangtag `/about-us`, Hybrid Care Drawer & Customer Return Portal
- **Connects:** [01-PRD.md §3.7, §5.2, §6](file:///d:/Petals/docs/01-PRD.md), [04-UI-UX-DESIGN.md §3.1](file:///d:/Petals/docs/04-UI-UX-DESIGN.md), [05-EXECUTION-ROADMAP.md Task A4.3–A4.4](file:///d:/Petals/docs/05-EXECUTION-ROADMAP.md)
- **What to Build:**
  1. **QR About Us Page (`/[locale]/about-us`):** Clean mobile-first editorial heritage story, Jaipur/Indian artisan craft showcase, weave close-ups, wash-care rituals, WhatsApp Stylist CTA, and curated New Arrivals carousel.
  2. **Floating Customer Care Drawer (`z-40` trigger / `z-60` drawer):**
     - Section 1: **Zapier Pre-Set Quick-Reply Chips** (*Track My Order, Indian Size & Biba/Libas Translator, Unstitched Cut Lengths, Return & Exchange Eligibility, Shipping & COD Info, Bridal/Bulk Enquiry*).
     - Section 2: **AI Chat (`Petals Virtual Stylist (AI)` badge)** with visible AI disclosure, spec citations, and `"Talk to Petals Care Team"` escalation button.
  3. **Customer Return Portal (`/[locale]/account/returns`):**
     - *Screen A (Validation Gate):* Customer authenticates & picks delivered item → validates ownership, 7-day window, and `return_waived_by_promo` **before** showing T&C.
     - *Screen B (Pre-Request T&C Modal):* Shown only if eligible; requires explicit unticked click-wrap acceptance.
     - *Screen C (Proof Upload):* Reason selector + guided photo uploader (Front Garment + Intact Tag/Barcode + Defect) + Instant Hand-in-Hand Size Exchange / Source Refund / Instant Store Credit choice.
- **Done Gate:** Ineligible/expired/`NORETURN5` items are blocked cleanly at Screen A without displaying the T&C acceptance modal.

### Step 8 — Owner & Employee Admin Portal (`/admin`)
- **Connects:** [01-PRD.md §5](file:///d:/Petals/docs/01-PRD.md), [02-TRD.md §4–§6](file:///d:/Petals/docs/02-TRD.md), [04-UI-UX-DESIGN.md §3.2](file:///d:/Petals/docs/04-UI-UX-DESIGN.md), [05-EXECUTION-ROADMAP.md Task A5.1–A5.4](file:///d:/Petals/docs/05-EXECUTION-ROADMAP.md)
- **What to Build:**
  1. **Unified Auth & Role-Scoped Navigation (`/[locale]/login` + `/admin` Proxy Gate):** Single `/[locale]/login` screen (`Email / Username + Password` + inline TOTP MFA step for staff, plus `+91 OTP` for customers) that auto-routes `CUSTOMER`, `EMPLOYEE`, and `OWNER` after verification. `src/proxy.ts` gates `/admin/*` behind verified staff sessions (redirecting `/admin/login` and unauthenticated requests to `/[locale]/login`) while enforcing `approval_status === 'APPROVED'` and `is_active === true` and blocking Employee access to `/admin/owner/*` (`403`).
  2. **Owner Staff & Permissions Manager (`/admin/owner/staff`):** Owner approves/suspends specific Employee accounts and toggles per-employee direct-publish permissions stored in `staff_users.permissions_json`: `inventory:stock_update`, `returns:validate`, `catalog:publish`, `pricing:publish`, `banners:publish`, and `homepage:publish` (`finance:read` remains strictly `OWNER`-only).
  3. **Visual Merchandising Studio (`/admin/studio`) & Owner Visual Diff Approvals (`/admin/owner/approvals`):**
     - Split-pane live studio (`Visual Product Studio`, `Visual Banner Manager`, `Front-Page Merchandiser`) reusing pure `HeroBannerView`, `ProductCardView`, and `HomepageSectionView` components (`previewMode={true}`).
     - Buttons bind dynamically via `canPublishDirectly(staff, permission)`: ON renders `Publish Live` (logged to `staff_audit_logs` & `variant_price_history`); OFF renders `Submit Proposal to Owner` (routed to `merchandising_change_proposals` and reviewed on `/admin/owner/approvals` with side-by-side visual diffs).
  4. **Employee Data Entry & Excel Importer (`/admin/employee/inventory`):**
     - Live SSE inventory grid (`+/-` stock edits with optimistic `version` check) + **"Click button → msg sent to user"** buttons (*Send Order Confirmed, Send Dispatch Tracking, Send COD Confirm Prompt, Send Restock Alert*).
     - Guided single-style ethnic entry form.
     - 3-step Bulk `.xlsx` Modal: `1. Download/Upload 3-Tab Template` → `2. Dry-Run Validation Table & ₹2,626–₹2,950 GST Cliff Flags` → `3. Image Pairing (SKU ZIP/Multi-file, Cloud URL column, or Drag-and-Drop Orphan Media Staging) → Submit for Owner Approval`.
  5. **Employee Return Request Validation Workbench (`/admin/employee/returns/[id]`):**
     - *Left Pane (`account_id` Cross-Purchase Dossier):* Total Valid Orders, Lifetime Spend, 90d & Lifetime Return Rate (`LOW`/`MEDIUM`/`HIGH` risk pills), 30d Return Velocity, COD RTO Count, and scrollable table of all past orders & return reasons.
     - *Right Pane (Proof & Action Deck):* Zoomable Customer Proof vs. Studio Reference & Warehouse Packing photos, verified T&C acceptance timestamp, review notes, and One-Click Decision + Messaging buttons (*Approve Size Exchange, Approve Refund, Request Clearer Proof, Reject, Escalate to Owner*).
  6. **Owner Dashboard (`/admin/owner/finance` & `/admin/owner/catalog`):**
     - Finance KPIs (Gross GMV, Net Revenue ex-GST, Prepaid/COD/Partial-COD mix, RTO %, Return %), GST 2.0 `5%`/`18%` + Section 34 Credit Notes + Gift Voucher breakage ledger, Gateway MDR & COD UTR reconciliation, SKU Engagement ROI table (*Avg Dwell, Clicks, Shares, Conv. %*).
     - Pending Excel batch approval queue, MRP/Selling Price editor with hard `₹2,626–₹2,950` cliff alert, and Employee RBAC & `staff_audit_logs` viewer.
- **Done Gate:** Complete Stage A UI walkthrough passes on desktop and `360px–430px` mobile viewports with zero console errors or WCAG contrast violations.

---

## Stage B: Backend-Second Build (NestJS + PostgreSQL 16+ + Redis 7 + Typesense)

> **Backend Rule:** Build inside a single NestJS/Fastify Modular Monolith in AWS `ap-south-1` (Mumbai) using [schema.sql](file:///d:/Petals/docs/schema.sql) and `/api/v1` contracts in [03-BACKEND-SCHEMA.md](file:///d:/Petals/docs/03-BACKEND-SCHEMA.md). Every mutating route enforces `Idempotency-Key` and `X-Correlation-ID`.

### Step 9 — Provision Infrastructure & Apply PostgreSQL Schema
- **Connects:** [02-TRD.md §1–§2](file:///d:/Petals/docs/02-TRD.md), [03-BACKEND-SCHEMA.md §1–§3](file:///d:/Petals/docs/03-BACKEND-SCHEMA.md), [schema.sql](file:///d:/Petals/docs/schema.sql)
- **What to Build:**
  1. Provision PostgreSQL 16+ (RDS Multi-AZ + RDS Proxy/PgBouncer + `pg_partman`), Redis 7 (ElastiCache Multi-AZ), Typesense (`petals_catalog_v1`), and private AWS S3 (`ap-south-1`) + ImageKit Origin Mode.
  2. Execute [schema.sql](file:///d:/Petals/docs/schema.sql) and configure `pg_partman` monthly retention/creation on `product_engagement_events`.
  3. Scaffold NestJS + Fastify modular monolith with domain modules (`Identity`, `Catalog`, `Inventory`, `PricingGST`, `CartCheckout`, `OMS`, `Returns`, `Care`, `Analytics`, `Finance`) and BullMQ Outbox worker process.
- **Done Gate:** Health check `/health` confirms DB, Redis, Typesense, and S3 connectivity; `schema.sql` applies cleanly.

### Step 10 — Identity, Dual Auth, Staff RBAC & DPDP Consent Service
- **Connects:** [02-TRD.md §5](file:///d:/Petals/docs/02-TRD.md), [03-BACKEND-SCHEMA.md §1 & §5](file:///d:/Petals/docs/03-BACKEND-SCHEMA.md), [schema.sql Domains 1–2](file:///d:/Petals/docs/schema.sql)
- **What to Build:**
  1. Customer Email+Password (`Argon2id`) + `+91` OTP (`auth:otp:{target_hash}` in Redis, 5m TTL, 3 sends/15m sliding `ZSET`), issuing 15m JWTs + rotating `HttpOnly` refresh cookies (`customer_refresh_tokens`) and merging guest carts/wishlists on login.
  2. Isolated `staff_users` auth (`aud: "petals-admin"`) with TOTP MFA, `approval_status` (`PENDING_APPROVAL` | `APPROVED` | `SUSPENDED`) + `is_active` login gate, Owner-approved per-employee `permissions_json` toggles (`inventory:stock_update`, `returns:validate`, `catalog:publish`, `pricing:publish`, `banners:publish`, `homepage:publish`; `finance:read` strictly `OWNER`-only), and `@RequirePermissions(...)` guards logging every admin mutation to `staff_audit_logs`.
  3. Multiple `customer_addresses` CRUD + `user_consent_logs` & `data_principal_requests` endpoints.
- **Done Gate:** Employee JWT attempting `/api/v1/admin/owner/finance/summary` or pricing edits returns `403 Forbidden`; refresh token reuse revokes the token family.

### Step 11 — Catalog, Multilingual Search & Live SSE Inventory Engine
- **Connects:** [02-TRD.md §3 & §9](file:///d:/Petals/docs/02-TRD.md), [03-BACKEND-SCHEMA.md §2–§3 & §5](file:///d:/Petals/docs/03-BACKEND-SCHEMA.md), [schema.sql Domains 3–4](file:///d:/Petals/docs/schema.sql)
- **What to Build:**
  1. `GET /api/v1/catalog/search` proxying Typesense `petals_catalog_v1` with `en`/`hi` fields, Hinglish multi-way synonyms, and live facet counts.
  2. `GET /api/v1/catalog/products/{slug}` returning `product_translations` (English fallback), `product_components[]`, `size_charts`, `prior_30d_lowest_price_paise` (from `variant_price_history`), and Legal Metrology fields.
  3. Storefront Visual Merchandising & Proposals APIs backed by `storefront_banners`, `homepage_sections`, `homepage_section_items`, and `merchandising_change_proposals` (with `GET /api/v1/catalog/banners`, `GET /api/v1/catalog/homepage-sections`, `/api/v1/admin/studio/actions`, and `/api/v1/admin/owner/approvals`).
  4. Atomic inventory service: PostgreSQL `SELECT ... FOR UPDATE` / `SKIP LOCKED` + Redis Lua `EVAL` (`inv:avail:{variant_id}:{node_id}`) + 10m `inventory_reservations` expiry sweeper + `GET /api/v1/stream/inventory` HTTP/2 SSE + Outbox Next.js cache revalidation (`revalidateTag(..., { expire: 0 })`).
- **Done Gate:** Stock edits in DB/Admin reflect on storefront PDP SSE stream in `< 2 seconds` and purge stale ISR cache.

### Step 12 — Bulk Excel (`.xlsx`) Ingestion & S3 Presigned Image Pairing
- **Connects:** [02-TRD.md §4](file:///d:/Petals/docs/02-TRD.md), [03-BACKEND-SCHEMA.md §5](file:///d:/Petals/docs/03-BACKEND-SCHEMA.md), [schema.sql Domain 4](file:///d:/Petals/docs/schema.sql)
- **What to Build:**
  1. `POST /api/v1/admin/media/presign-post` issuing policy-locked S3 Presigned POST credentials (`10 KB–15 MB`, `image/*`, `Content-MD5`).
  2. `POST /api/v1/admin/inventory/excel-import` + BullMQ `exceljs` worker supporting `DRY_RUN` and `COMMIT` across the 3-tab template, logging `excel_import_row_errors` (including `₹2,626–₹2,950` GST cliff warnings).
  3. Media workers for Mode A (SKU ZIP/multi-file `>=1500x1500px`, EXIF strip), Mode B (Cloud URL mirroring), and Mode C (`media_staging_assets` orphan binding) + `POST /api/v1/admin/owner/catalog/approve` publish gate.
- **Done Gate:** Uploading a 3-tab sheet with a ₹2,800 stitched SKU flags a cliff warning in `DRY_RUN`; valid images auto-bind to `product_media`.

### Step 13 — Cart, GST 2.0 Engine, Closed-Loop Vouchers & Checkout/Invoices
- **Connects:** [02-TRD.md §8](file:///d:/Petals/docs/02-TRD.md), [03-BACKEND-SCHEMA.md §5](file:///d:/Petals/docs/03-BACKEND-SCHEMA.md), [schema.sql Domains 5–6](file:///d:/Petals/docs/schema.sql)
- **What to Build:**
  1. Deterministic GST 2.0 Pricing Engine: `is_fabric_flat_5pct` / `is_handicraft_shawl_5pct` = `5%` at any price; stitched apparel evaluated per piece post-discount (`<= ₹2,500` taxable = `5%`, `> ₹2,500` = `18%` from ₹1); intrastate `CGST+SGST` vs. interstate `IGST`.
  2. Closed-loop `stored_value_instruments` (`is_cash_redeemable = FALSE`) + double-entry `stored_value_ledger` (zero GST on issuance/breakage).
  3. `POST /api/v1/checkout/sessions`: 3-stage COD/RTO risk scorer (`0–100`), deterministic single-node allocation, 10m inventory lock, order creation, sequential `gst_invoices` + Section 34 `gst_credit_notes` PDF generation to S3.
- **Done Gate:** Automated unit/integration tests verify the ₹2,625 (`5%`) vs. ₹2,626 (`18%`) cliff, unstitched `₹5,999` (`5%`), and double-entry voucher balance invariants.

### Step 14 — Return Validation Workbench, Engagement Telemetry & Care APIs
- **Connects:** [02-TRD.md §6–§7](file:///d:/Petals/docs/02-TRD.md), [03-BACKEND-SCHEMA.md §5](file:///d:/Petals/docs/03-BACKEND-SCHEMA.md), [schema.sql Domains 7–9](file:///d:/Petals/docs/schema.sql)
- **What to Build:**
  1. Return Pipeline: `POST /api/v1/returns/validate-eligibility` → `POST /api/v1/returns` → `GET /api/v1/admin/returns/{id}/dossier` (using `customer_purchase_risk_summary` view) → `POST /api/v1/admin/returns/{id}/decision` (writing `return_validation_reviews`).
  2. Telemetry Pipeline: `POST /api/v1/telemetry/engagement` (signed session token, Redis `stream:engagement` → 60s batch flush → `product_engagement_events` → hourly `product_engagement_daily` → Typesense popularity sync).
  3. Care & Attribution: `POST /api/v1/support/preset-trigger` (Zapier/n8n adapter), `POST /api/v1/support/ai-chat` (4 read-only tools, `terms_documents` grounding, auto-escalation), `POST /api/v1/admin/messages/dispatch`, and `GET /q/{short_code}`.
  4. **Flip Frontend to Live:** Set `NEXT_PUBLIC_API_MODE=live` and verify all Stage A screens end-to-end against NestJS.
- **Done Gate:** All Stage A flows work live against PostgreSQL/Redis/Typesense with zero mock data remaining.

---

## Stage C: External Rails, Statutory Compliance & Launch QA

### Step 15 — Connect Indian Payment, Logistics & Messaging Rails
- **Connects:** [02-TRD.md §6.3 & §8](file:///d:/Petals/docs/02-TRD.md), [05-EXECUTION-ROADMAP.md Stage C](file:///d:/Petals/docs/05-EXECUTION-ROADMAP.md)
- **What to Build & Verify:**
  1. **Payments:** Connect Juspay Hyperswitch → Razorpay (Primary) + Cashfree (Secondary) with UPI Intent, RBI CoF Tokenisation, HMAC-SHA256 webhooks, MDR tracking (`mdr_fee_paise`), and RBI PA-CB (`USD/GBP/SGD/AUD/AED/CAD` + Apple Pay + automated e-FIRA).
  2. **Logistics & Instant Refunds:** Connect ClickPost webhooks for Delhivery (forward + QC 3.0 `≤6` checks), Shadowfax (Doorstep QC + Hand-in-Hand Exchange), Blue Dart (`>₹6,000` air), and DHL Express (**CSB-V** under brand IEC/LUT/AD Code); wire QC Pass → PG Instant Source Reversal / RazorpayX Payout Link / Cashfree Cashgram.
  3. **Messaging Compliance:** Migrate Meta WhatsApp Cloud API to **INR billing ahead of Dec 31, 2026** (linting Utility vs. Marketing templates); complete TRAI DLT PE ID, `-S` Service Header, `#number#`/`#url#` variables, and PE–TM Chain Binding.
- **Done Gate:** Sandbox/UAT end-to-end payment capture, AWB manifest, Doorstep QC Pass → refund payout, and WhatsApp/DLT OTP delivery succeed.

### Step 16 — Google Ecosystem, SEO & Production Load/Security/WCAG QA
- **Connects:** [01-PRD.md §7–§8](file:///d:/Petals/docs/01-PRD.md), [02-TRD.md §9 & §11](file:///d:/Petals/docs/02-TRD.md), [05-EXECUTION-ROADMAP.md Stage C](file:///d:/Petals/docs/05-EXECUTION-ROADMAP.md)
- **What to Build & Verify:**
  1. **Google Ecosystem & SEO:** Sync Google Merchant API v1 (`productInputs:insert`, `1500×1500px` clean images, no `"IN"` `sizeSystem`), connect GBP API (flagship studio), deploy Server-Side GTM + Consent Mode v2 + Meta CAPI (`EMQ ≥ 8.0`), and verify `ProductGroup`/`hasVariant` JSON-LD + 4-bucket facet canonicalization.
  2. **Consumer Protection & DPDP Drills:** Verify Jan 1, 2027 rules (30-day lowest prior price, NCH, 48h/1-month Grievance Officer, CCPA Dark Pattern Self-Audit Certificate) and May 13, 2027 DPDP Phase 3 readiness (Rule 3 bilingual notices, consent withdrawal sync, 6h CERT-In / 72h DPDP breach runbook).
  3. **Final QA Gates:**
     - **k6 Flash-Sale Load Test:** 500 concurrent checkouts on a scarce SKU → **0 oversells**.
     - **AI Red-Team:** Verify OWASP LLM01/LLM06/ASI02 & *Moffatt v. Air Canada* zero-write-tool enforcement.
     - **4G Mobile CWV & Accessibility:** Verify `LCP ≤ 2.5s`, `INP ≤ 200ms`, `CLS < 0.1`, `< 200 KB` JS, and `48/48` WCAG 2.1/2.2 contrast checks.
