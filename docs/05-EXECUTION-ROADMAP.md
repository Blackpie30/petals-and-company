# Execution Roadmap & Task Breakdown — Petals and Company

**Build Sequence Requested:** **Stage A (Frontend-First)** → **Stage B (Backend & Database)** → **Stage C (External Rails, Compliance & QA)**  
**Source Specs:** [01-PRD.md](file:///d:/Petals/docs/01-PRD.md), [02-TRD.md](file:///d:/Petals/docs/02-TRD.md), [03-BACKEND-SCHEMA.md](file:///d:/Petals/docs/03-BACKEND-SCHEMA.md), [04-UI-UX-DESIGN.md](file:///d:/Petals/docs/04-UI-UX-DESIGN.md)

---

## Stage A: Frontend-First Build (Next.js 16 + Tailwind v4 + Mock Service Adapters)

Goal: Deliver the complete, responsive, WCAG-compliant, Biba-inspired storefront and Owner/Employee Admin UI against strict TypeScript/Zod DTOs (`src/services/api/`) so switching to the live backend later requires zero component rewrites.

### A1. Project Scaffolding, Design Tokens & Localization Shell
- [ ] **Task A1.1 — Initialize Next.js 16 App Router + Tailwind CSS v4:** Configure TypeScript, Node.js runtime (`cacheComponents: true`), `proxy.ts` locale + `/admin` session gate router, and self-hosted fonts (`Cormorant Garamond`, `Tiro Devanagari Hindi`, `Plus Jakarta Sans`, `Noto Sans Devanagari`, `Inter`). *AC:* Clean `npm run build`; smooth navigation and clean hydration.
- [ ] **Task A1.2 — Install Blush/Mauve/Mocha/Umber Tokens & Shared Zod Contracts:** Drop [tokens.css](file:///d:/Petals/docs/tokens.css) into `src/app/tokens.css`, create `src/contracts/` (minor-unit currency, `30/XS–46/4XL` sizes, `product_components`, GST 2.0 line items), and implement `src/services/api/` mock/live adapter switch. *AC:* Zero hardcoded hex values in components; `.price-tabular` renders `₹` cleanly.
- [ ] **Task A1.3 — Set Up `next-intl` (`/en`, `/hi`) & `.agents/skills/`:** Create `messages/en.json` and `messages/hi.json` and scaffold `.agents/skills/` (`petals-design-system`, `petals-gst-pricing`, `petals-excel-importer`, `petals-return-validation`, `petals-backend-schema`, `petals-compliance-seo`). *AC:* Language switcher swaps `/en/...` ↔ `/hi/...` seamlessly.

### A2. Global Chrome, Homepage & Discovery (PLP)
- [ ] **Task A2.1 — Sticky Header, Predictive Search Overlay & 3-Pillar Footer:** Build Blush Announcement Ribbon (`#F8BED7`), Sticky Header with Aza-style 3-column Mega-Menu (7 categories + featured Lookbook card), and 3-Pillar Dark Umber Footer (`#3E291D`). *AC:* Keyboard-navigable; `44×44px` mobile touch targets; `CLS 0.00`.
- [ ] **Task A2.2 — Category Carousel, Inventory Toggle Bar & Product Carousels:** Implement swipeable 7-category `CategoryCarousel`, horizontal scrollable pill strip (`3 pcs kurti set`, `2 pcs kurti set`, `Indo western`, `Co-ord set`, `Kaftan`, `Festive wear party wear`, `Daily wear`) and `.petals-shimmer` diagonal skeletons on rounded `4:5` cards with wishlist heart-pop micro-animation and scroll-reveal sections. *AC:* Toggle updates product grid/carousel with URL query sync and `prefers-reduced-motion` support.
- [ ] **Task A2.3 — PLP Faceted Filter Sidebar / Mobile Bottom Sheet & Sort:** Build multi-select facets (Set Composition, Indian Size, Color Family, Kurta vs. Dupatta Fabric, Craft, Fit, Lining, Occasion, Price, Country of Origin) and Sort By (`Featured`, `Newest`, `Price Low–High`, `Price High–Low`, `Discount %`). *AC:* Mobile bottom sheet shows live SKU counts; zero covert organic re-ordering.

### A3. Product Detail Page (PDP) & Engagement Telemetry
- [ ] **Task A3.1 — PDP `4:5` Gallery, Macro Pinch-Zoom, HLS Drape Player & Share:** Build eager hero image, thumbnail strip, macro zoom modal, 8s HLS drape video player, and Web Share API + WhatsApp/Copy-Link popover. *AC:* Zoom renders crisp weave detail; Share fires `SHARE_CLICK` telemetry.
- [ ] **Task A3.2 — `IndianSizeSelector`, `DualFitModal` & `ComponentTextileCard`:** Implement `30/XS–46/4XL` pills, Body vs. Garment measurement modal (`in`/`cm`), `+2.5 in` ease, Cross-Brand Fit Translator (Biba/Fabindia/Libas/W), Unstitched `2.5m + 2.5m + 2.25m` card, Component Textile Matrix, and Legal Metrology block + 30-day lowest prior price badge. *AC:* Unstitched SKUs switch cleanly from size pills to meterage badge.
- [ ] **Task A3.3 — `PincodeDeliveryWidget`, Live SSE Stock Hook & `StickyMobileATCBar`:** Wire `useInventoryStream(productId)` (mocked SSE events in Stage A), pincode EDD/COD checker, and `64px` sticky mobile bottom CTA bar. *AC:* Simulated stock drop updates size pill (`Only 2 left`) without refresh.
- [ ] **Task A3.4 — DPDP Consent Banner, Standalone Privacy Notice & Engagement Beacon Hook:** Implement Rule 3 standalone multilingual consent notice with unbundled unticked toggles + `< 2 KB` `visibilitychange`/`pagehide` `sendBeacon` collector (gated on `ANALYTICS_ENGAGEMENT` consent). *AC:* Denied consent emits zero telemetry beacons with PII/cookies.

### A4. Account, Multiple Addresses, Cart, Checkout, QR About Us & Care
- [ ] **Task A4.1 — Auth Modal (Email+Password & `+91` OTP) & `/account` Portal:** Build dual login/register screens, profile preferences (saved bust size & locale), Wish-List grid, Order History with live shipment stepper, and downloadable invoice preview. *AC:* Email/Password and `+91` OTP both resolve to unified `account_code`.
- [ ] **Task A4.2 — Multiple Addresses Book & Slide-Over Cart/1-Click Checkout:** Build labeled address cards (`HOME`, `WORK`, `GIFT`, `OTHER`) with default shipping/billing toggles, Slide-Over Cart Drawer (GST 2.0 5%/18% line breakdown, coupon + closed-loop Gift Voucher split tender), and UPI-Intent-first Checkout with 3-stage COD/Partial-COD UI. *AC:* Zero hidden platform fees; free domestic shipping above ₹1,499.
- [ ] **Task A4.3 — QR-Code `/about-us` Page & Hybrid Customer Care Drawer:** Build clutter-free mobile editorial `/about-us` landing page + floating Customer Care Drawer with Zapier Quick-Reply chips and AI Care chat UI (`Petals Virtual Stylist (AI)` badge + `"Talk to Petals Care Team"` escalation).
- [ ] **Task A4.4 — Pre-T&C Customer Return Portal (`/account/returns`):** Implement strict 3-screen flow: (A) `account_id` + order eligibility check → (B) versioned Return & Exchange T&C modal (only if eligible) → (C) proof photo uploader + Exchange/Refund/Store Credit selector.

### A5. Owner & Employee Admin Portal (`/admin`)
- [ ] **Task A5.1 — Unified Auth Gate (Single `/[locale]/login` + Staff MFA) & RBAC Navigation:** Route Customer, Employee, and Owner login through one `/[locale]/login` form with inline TOTP MFA for staff and `src/proxy.ts` protection across `/admin/*` (`/admin/owner/*`, `/admin/employee/*`, `/admin/studio`), respecting `canPublishDirectly(staff, permission)` (`Publish Live` vs. `Submit Proposal to Owner`).
- [ ] **Task A5.2 — Employee Data Entry, 3-Tab Excel Importer & Orphan Media Staging:** Build single-style ethnic form, `.xlsx` 3-step modal (`Upload → Dry-Run Validation & ₹2,626–₹2,950 Cliff Flags → SKU ZIP/URL/Drag-Drop Image Pairing → Submit for Owner Approval`), and live SSE stock grid with "Click button → msg sent to user" triggers.
- [ ] **Task A5.3 — Employee Return Request Validation Workbench (`/admin/employee/returns/[id]`):** Build split-screen console: Left Pane (`account_id` Lifetime Purchase & Risk Dossier across all orders + `LOW`/`MEDIUM`/`HIGH` risk pills) and Right Pane (zoomable proof vs. studio/packing photos + decision & click-button messaging triggers).
- [ ] **Task A5.4 — Owner Finance (`Finance {Sale}`), Inventory Edit & Governance:** Build KPI strip, GST 2.0 5%/18% + Section 34 ledger, Engagement ROI table, price editor with `₹2,626–₹2,950` cliff blocker, batch approval queue, and Employee RBAC manager.

---

## Stage B: Backend & Database Implementation (AWS `ap-south-1` Mumbai)

Goal: Replace the Stage A mock adapters with the production NestJS/Fastify modular monolith, PostgreSQL 16+, Redis 7, Typesense, and AWS S3/ImageKit.

1. **Database & Infra Provisioning (Week 1–2):**
   - Run [schema.sql](file:///d:/Petals/docs/schema.sql) on PostgreSQL 16+ with `pg_partman` enabled for `product_engagement_events`.
   - Provision Redis 7 Multi-AZ, private S3 bucket (`ap-south-1`) + ImageKit Origin Mode, and Typesense `petals_catalog_v1` with Hinglish synonym clusters.
2. **Core Auth, Catalog & Live Sync APIs (Week 3–4):**
   - Implement `IdentityModule` (Argon2id Email+Password, Redis `+91` OTP, rotating refresh cookies, isolated `staff_users` + TOTP MFA + `staff_audit_logs`).
   - Implement `CatalogModule` (multi-language `*_translations`, `variant_price_history`, Typesense search proxy, `GET /api/v1/stream/inventory` SSE + Redis Lua stock locks).
3. **Excel Ingestion, Presigned S3 & Engagement Pipeline (Week 5–6):**
   - Build BullMQ `exceljs` 3-tab dry-run/commit worker, S3 Presigned POST policy endpoint, ZIP/Cloud URL image mirroring worker, and Redis Stream → `product_engagement_events` 60s batch flusher + hourly rollup cron.
4. **GST 2.0 Pricing, Checkout, Vouchers & Return Validation (Week 7–8):**
   - Implement deterministic GST 2.0 engine (`₹2,500` per-piece stitched vs. flat 5% unstitched + `₹2,626–₹2,950` cliff check), `stored_value_instruments`/`ledger`, `orders`/`gst_invoices`/`gst_credit_notes`, and the 4-stage Employee Return Validation API + `customer_purchase_risk_summary` query.

---

## Stage C: External Rails, Statutory Compliance Gates & QA

| Priority Gate | Deadline / Timing | Action Items |
|---|---|---|
| **Meta WhatsApp Cloud API (INR)** | **Before Dec 31, 2026** | Switch WhatsApp Business billing to INR (non-INR accounts stop Jan 1, 2027); verify Utility/Auth/Marketing template separation (`0.115` vs `0.8631` INR). |
| **TRAI DLT SMS Setup** | **Week 1 parallel** | Register PE ID, `-S` Service Header for OTPs, pre-tagged templates (`#number#`, `#url#`), whitelisted URLs, and PE–TM Chain Binding (max 2 telemarketers). |
| **Consumer Protection Rules 2026** | **Effective Jan 1, 2027** | Activate `variant_price_history` 30-day lowest prior price display, NCH partnership, 48h/1-month Grievance Officer, and published CCPA Dark Pattern Self-Audit Certificate. |
| **Google Ecosystem** | **Ahead of Jan 31, 2027** | Wire Google Merchant API v1 (`1500×1500px` clean images, no `"IN"` `sizeSystem`), submit GBP API request (2-week queue), configure sGTM + Consent Mode v2 + Meta CAPI. |
| **Payments & Logistics** | **Stage C Integration** | Complete Razorpay + Cashfree KYC & Hyperswitch routing; verify RBI CoF Tokenisation; configure ClickPost + Delhivery (`≤6` QC checks) / Shadowfax Doorstep QC / Blue Dart + RazorpayX/Cashgram COD payout links. |
| **Cross-Border DDP & CSB-V** | **Global Launch** | Register DGFT IEC, Form GST RFD-11 LUT, and ICEGATE AD Code; verify PA-CB automated e-FIRA & DHL CSB-V commercial export billing. |
| **DPDP Rules 2025 Phase 3 & Load QA** | **Before May 13, 2027** | Run k6 flash-sale load test (500 concurrent checkouts on scarce SKU = 0 oversells), OWASP LLM/red-team tests on AI Care Agent, WCAG/CVD CI checks, and DPDP consent withdrawal + 6h CERT-In / 72h DPDP breach drill. |
