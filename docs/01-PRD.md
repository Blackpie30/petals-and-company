# Product Requirements Document (PRD) — Petals and Company

**Version:** 1.0 (Consolidated Build Baseline)  
**Target Market:** India D2C + Global Diaspora (US, UK, SG, AU, AE, CA)  
**Competitive Benchmark:** [Biba.in](https://www.biba.in/) (SFCC mass-premium ethnic wear)  
**Build Sequence:** Frontend-First (Contract-Mocked Next.js 16 Storefront & Admin UI) → Backend-Second (NestJS/Fastify Modular Monolith, PostgreSQL 16+, Redis 7, Typesense, External Rails)  
**Regulatory Baseline:** December 14, 2026 (GST 2.0, Consumer Protection E-Commerce Amendment Rules 2026, Legal Metrology 2026, DPDP Rules 2025, TRAI DLT 2026, Meta INR Billing, RBI PA-CB & CoF Tokenisation)

---

## 1. Client Requirements Traceability Matrix

Every requirement from the two handwritten client discussion sheets and competitive teardown blueprints is mapped to its owning specification:

| # | Client Discussion Note | Source | Owning Documents |
|---|---|---|---|
| 1 | 10-Pillar Design System (Colours, Typography, Spacing, Corner-radius, Shadows, Size, Z-index, Duration/Dividers, Components, Assets) | Sheet 1 | `04-UI-UX-DESIGN.md` (§2–§3), `tokens.css` |
| 2 | Frontend → Assets → Logo → Inventory Image | Sheet 1 | `04-UI-UX-DESIGN.md` (§3.10), `02-TRD.md` (§4) |
| 3 | QR-Code → About Us | Sheet 1 | `01-PRD.md` (§3.7), `04-UI-UX-DESIGN.md` (§4.4), `03-BACKEND-SCHEMA.md` (`qr_campaigns`, `qr_scan_events`) |
| 4 | Dashboard RBAC: Owner (Finance {Sale}, Inventory (Edit)) vs. Employee (Data-Entry, Manage Inventory) | Sheet 1 | `01-PRD.md` (§2, §5), `02-TRD.md` (§5), `04-UI-UX-DESIGN.md` (§5), `03-BACKEND-SCHEMA.md` (`staff_users`, `staff_audit_logs`) |
| 5 | # Customer Care: Pre-set questions (Automated via Zapier) + Simple queries handled via AI | Sheet 1 | `01-PRD.md` (§6), `02-TRD.md` (§6), `03-BACKEND-SCHEMA.md` (`support_*`) |
| 6 | # Database: Authorization (Email, Password, Details) + unified +91 OTP | Sheet 1 | `02-TRD.md` (§5), `03-BACKEND-SCHEMA.md` (`customers`, `staff_users`) |
| 7 | # Inventory: Excel se data + Image? | Sheet 1 | `01-PRD.md` (§5.2), `02-TRD.md` (§4), `03-BACKEND-SCHEMA.md` (`excel_import_*`, `media_staging_assets`) |
| 8 | Click button → when pressed, messages are sent to the user | Sheet 1 | `01-PRD.md` (§5.2, §6.3), `02-TRD.md` (§6.3), `03-BACKEND-SCHEMA.md` (`outbound_message_logs`) |
| 9 | Terms & Conditions, Search Bar, Account/Profile, Add to Cart, Wish-List | Sheet 2 | `01-PRD.md` (§3), `04-UI-UX-DESIGN.md` (§4), `03-BACKEND-SCHEMA.md` |
| 10 | Categories of Inventory (Toggle Button) | Sheet 2 | `01-PRD.md` (§3.1), `04-UI-UX-DESIGN.md` (§4.1) |
| 11 | Multiple Addresses | Sheet 2 | `01-PRD.md` (§3.4), `03-BACKEND-SCHEMA.md` (`customer_addresses`) |
| 12 | Footers (Categories, Payment Methods, Social Media Quick Links) | Sheet 2 | `01-PRD.md` (§3.6), `04-UI-UX-DESIGN.md` (§4.1) |
| 13 | Product Engagement (Particular Product → Time Spent, Clicks, Share Button) & Carousels | Sheet 2 | `01-PRD.md` (§4), `02-TRD.md` (§7), `03-BACKEND-SCHEMA.md` (`product_engagement_*`) |
| 14 | Live Sync Frontend & Backend of Inventory, Filters, Sort By | Sheet 2 | `01-PRD.md` (§3.2), `02-TRD.md` (§3) |
| 15 | Return Request Validation (Employee): Account validation before T&C presentation + proof review via `account_id` across total lifetime purchases | Sheet 2 | `01-PRD.md` (§5.2), `02-TRD.md` (§6.4), `04-UI-UX-DESIGN.md` (§4.5, §5.3), `03-BACKEND-SCHEMA.md` (`return_requests`, `return_validation_reviews`, `customer_purchase_risk_summary`) |
| 16 | Language Backend, Google Business Ecosystem, SEO | Sheet 2 | `01-PRD.md` (§7), `02-TRD.md` (§9), `03-BACKEND-SCHEMA.md` (`*_translations`) |

---

## 2. Product Vision, Biba.in Competitive Benchmarks & Personas

### 2.1 Market Positioning & Competitive Advantage over Biba.in
**Petals and Company** is a premium Indian D2C women's ethnic wear brand specializing in high-craft kurtas, 2-piece and 3-piece suit sets, Anarkalis, and unstitched couture dress materials.

| Storefront Capability | Biba.in Observed Baseline (SFCC) | Observed Gap / Customer Pain | Petals and Company Specification |
|---|---|---|---|
| **Positioning & Pricing** | Heavy 40%–60% EOSS markdowns dominating category grids | Margin erosion, discount-trained shoppers | Full-price artisanal positioning; GST 2.0 cliff-aware pricing; 30-day lowest prior price compliance |
| **Navigation & Taxonomy** | Deep multi-level SFCC categories with duplicate seasonal nodes | Navigation clutter; weak craft storytelling | 7-category Aza Fashions-style mega-menu (*3 pcs kurti set, 2 pcs kurti set, Indo western, Co-ord set, Kaftan, Festive wear party wear, Daily wear*) + swipeable **Category Carousel** + instant **Category Inventory Toggle Bar** |
| **Fabric Transparency** | Single coarse fabric field; cotton copy conflicting with synthetic-feeling arrivals | "Rough synthetic feel" complaints & returns | **Component Textile Matrix** disclosing independent fiber %, lining fabric, GSM, opacity score (1–5), and unstitched cut lengths for Kurta, Bottom, Dupatta, and Lining |
| **Indian Sizing** | Dual labels (`30/XS–46/5XL`) with conflicting charts (e.g., Biba `34/M` = 34" bust vs. Libas `M` = 38" bust) | 4-inch cross-brand sizing confusion driving fit returns | Dual Body vs. Finished Garment Measurement Modal (in/cm), explicit bust ease (`+2.5 in`), model height/bust/size worn, and **Cross-Brand Fit Translator** (Biba / Fabindia / Libas / W) |
| **Delivery & Pincode SLA** | Generic static 24h/48h claims vs. 12-day delay reviews; split-item missing parcels | Missed event dates & split-shipment anxiety | Node-aware Redis EDD engine with exact calendar dates, dynamic COD vs. Partial-COD eligibility, single-node allocation priority |
| **Checkout & Payments** | Multi-step SFCC checkout, PayU, manual COD, non-refundable Platform Fee | 35%–45% India checkout drop-off; 21%–32% fashion COD RTO | **1-Click Checkout Drawer**, UPI Intent-first routing (Hyperswitch: Razorpay + Cashfree), 3-stage COD/RTO risk engine, closed-loop Gift Voucher + Store Credit split tender, zero platform fees |
| **Returns & Refunds** | Unmonitored reverse pickups (up to 25-day delays), manual NEFT COD bank forms | Refund frustration & wardrobing abuse | Pre-T&C `account_id` validation, Employee cross-purchase proof audit, Shadowfax Hand-in-Hand Instant Size Exchange / Doorstep QC, instant PG source reversal & RazorpayX/Cashfree Cashgram COD payout links (<2h target) |
| **International Diaspora** | Separate regional storefronts (`us`, `uk`, `sg`, `row`) shipping **DDU** | US $800 de minimis suspension exposes buyers to unexpected customs bills | Curated multi-currency pricebooks (`INR, USD, GBP, SGD, AUD, AED, CAD`) with **DDP Landed-Cost Checkout**, Apple Pay via RBI PA-CB, and DHL **CSB-V** commercial export automation |

> **Unit-Economics Caveat:** Modeled illustrative scenarios (e.g., lifting kept-order yield from ~65.8% to ~81.1% at ₹3,200 AOV) and vendor-reported metrics (such as 30%–40% RTO reduction or 50% lower return fraud) must be validated via 4-week controlled cohorts after launch rather than assumed as guaranteed financials.

### 2.2 User Personas & Role-Based Access Governance

| Role | Surface | Authentication | Authorized Scope & Restrictions |
|---|---|---|---|
| **Guest Shopper** | Public Storefront | Anonymous session token | Browse carousels, use category toggle bar, search/filter/sort, view PDPs, check pincode EDD, share products, scan QR hangtags to `/about-us`, build guest cart & wishlist. |
| **Registered Customer** | Storefront + `/account` | **Email + Password** OR **+91 Mobile OTP** (unified `account_id`) | Save preferred Indian size, manage multiple labeled addresses (Home, Work, Parents, Gift), redeem coupons & closed-loop vouchers, track shipments, download GST tax invoices, initiate pre-validated returns/exchanges with proof photos, manage DPDP consents. |
| **Employee (Ops / Catalog / Care)** | `/admin/employee/*` & `/admin/studio` | Unified `/[locale]/login` + mandatory **TOTP MFA** + Owner `approval_status === 'APPROVED'` & `is_active === true` | **Base Ops:** Create draft styles, bulk `.xlsx` import, upload/pair SKU images, pack/manifest orders, handle escalated care tickets, trigger customer message templates. **Owner-Toggled Per-Employee Permissions (`staff_users.permissions_json`):** `inventory:stock_update`, `returns:validate`, `catalog:publish`, `pricing:publish`, `banners:publish`, `homepage:publish`. In `/admin/studio`, toggled ON shows `Publish Live` (logged to `staff_audit_logs` & `variant_price_history`); toggled OFF shows `Submit Proposal to Owner` (`merchandising_change_proposals`). **Strictly Denied:** `finance:read`, finance P&L, SKU deletion, staff management. |
| **Owner (Super-Admin)** | `/admin/owner/*` & `/admin/studio` | Unified `/[locale]/login` + mandatory **TOTP MFA** (`approval_status === 'APPROVED'`) | Full Employee & Studio direct-publish permissions **plus**: **Finance & Sales** (`finance:read` strictly `OWNER`-only: GMV, Net Revenue, GST 2.0 5%/18% splits, COD remittance UTRs, gateway MDRs, Engagement ROI), **Staff & Permissions Manager (`/admin/owner/staff`)** (approve/suspend Employees, toggle per-employee `permissions_json`), **Proposal Approval Queue**, **Audit Logs**, and **Return Dispute Override**. |

---

## 3. Core Storefront Functional Requirements

### 3.1 Navigation, Predictive Search & Category Inventory Toggle
- **Sticky Header (`z-30`):** Brand logo, predictive Search Bar (typo-tolerant, Hinglish ethnic synonym-aware: *kurta/kurti, chikankari/chikan, anarkali, bandhani/bandhej, gota patti/gotta, mulmul/malmal, unstitched/dress material*), Language Switcher (`EN` / `HI`), Account/Profile trigger, Wish-List icon (live badge count), and Cart Drawer icon (live badge count).
- **Mega-Menu (7 Signature Categories):** Aza-style 3-column mega-dropdown (*3 pcs kurti set, 2 pcs kurti set, Indo western, Co-ord set, Kaftan, Festive wear party wear, Daily wear*) pairing silhouettes, fabric filters, and a Featured Lookbook Card.
- **Categories of Inventory (Carousel + Toggle Button Bar):** Swipeable 7-category homepage `CategoryCarousel` plus horizontal pill-toggle strip (`[All]` | `[3 pcs kurti set]` | `[2 pcs kurti set]` | `[Indo western]` | `[Co-ord set]` | `[Kaftan]` | `[Festive wear party wear]` | `[Daily wear]`) paired with instant switches (`Ready-to-Wear` vs. `Unstitched`, `In-Stock Only`).

### 3.2 Product Carousels, Multi-Select Faceted Filters & Sorting
- **Product Carousels:** Touch-swipeable horizontal carousels on Homepage and PDP (*New Festive Arrivals*, *Most Loved* driven by engagement telemetry, *Unstitched Craft Editions*, *Complete the Look*, *Similar in Your Size*, *Recently Viewed*) with 4:5 portrait cards, arrow controls, and pagination dots.
- **Multi-Select Faceted Filters (Desktop Sidebar / Mobile Bottom Sheet):**
  - Category, Set Composition (`1-pc` / `2-pc` / `3-pc` / `Unstitched`), Indian Size (`30/XS`–`46/4XL` + `Free Size`), Color Family, Kurta Fabric vs. Dupatta Fabric, Craft/Embroidery, Silhouette Fit (`Straight`, `Anarkali`, `Kalidar`, `A-Line`), Neckline, Sleeve Type, Lining Included (`Yes`/`No`), Occasion (`Haldi`, `Mehendi`, `Festive`, `Office`, `Wedding Guest`), Price Range, and **Country of Origin** (mandatory searchable/sortable filter effective July 1, 2026 under Legal Metrology Packaged Commodities Amendment Rules 2026 whenever imported SKUs exist).
- **Sort By:** Featured / Most Engaged, Newest First, Price: Low to High, Price: High to Low, Discount %.
- **Organic Integrity (Jan 1, 2027 Rule 4(11)(c)):** Organic search and sort results are never covertly re-ordered; any commercially promoted collection card displays an explicit **Featured** label.

### 3.3 Product Detail Page (PDP)
- **Media Gallery:** Mandatory **4:5** studio packshots (`2400×3000px` master standard) with pinch-to-zoom embroidery macro view and 6–10s adaptive HLS drape reel.
- **Live Inventory Badge:** Real-time stock status pushed via SSE (`In Stock`, `Only 2 left in 34/M` reflecting real DB counts only—never fake urgency, or `Notify Me` restock alert).
- **Pricing & 30-Day Prior Price Disclosure:** Displays MRP, selling price (tabular `₹` alignment), and—whenever discounted—the **30-Day Lowest Prior Price** (effective Jan 1, 2027).
- **Indian Dual Sizing & Fit Guide:** Tactile `44×44px` size pills (`30/XS–46/4XL`) opening a **Dual Body vs. Finished Garment Measurement Modal** (`in`/`cm` toggle), explicit bust ease (`+2.5 in ease`), model height/bust/size worn, and **Cross-Brand Fit Translator** (Biba / Fabindia / Libas / W). Unstitched sets switch cleanly to a cut-length meterage badge (`2.5m Top • 2.5m Bottom • 2.25m Dupatta`).
- **Component Textile Matrix & Legal Metrology Block:** Independent fabric, fiber %, lining presence, GSM, and opacity score (`1–5`) for Kurta, Bottom, Dupatta, and Lining; plus statutory Indian Legal Metrology block (MRP incl. taxes, Net Quantity e.g. `3N`, Manufacturer/Packer Name & Address, Month/Year of Manufacture/Packing, Country of Origin, Wash Care, Return Cost, Payment Modes, GSTIN, Consumer Care contact).
- **Pincode Delivery Checker:** Queries cached carrier SLAs to display exact calendar EDD (`"Order in 3h 14m for delivery by Thu, 17 Dec"`), COD vs. Partial-COD eligibility, and reverse-pickup QC availability.
- **Share Button & Wish-List / Add to Cart:** Native Web Share API on mobile + WhatsApp `wa.me` / Copy-Link fallback with UTM attribution and engagement logging; persistent Wish-List heart toggle; sticky mobile `64px` bottom `Add to Bag` bar.

### 3.4 Account, Profile, Multiple Addresses, Cart & Checkout
- **Account / Profile:** Supports **Email + Password** authentication and **+91 Mobile OTP** (SMS/WhatsApp) unified under one canonical `account_id` (`PNC-ACC-XXXXXX`), automatically merging guest cart and wishlist upon login. Includes saved preferred size, order history, live shipment stepper, downloadable GST Tax Invoices, and DPDP privacy center (`/account/privacy`).
- **Multiple Addresses:** Save, edit, delete, and label multiple addresses (`Home`, `Work`, `Parents`, `Gift`), set independent default shipping and billing addresses, validate pincodes live, and switch addresses in one tap during checkout.
- **Slide-Over Cart Drawer & 1-Click Checkout:**
  - Live GST 2.0 per-piece tax breakdown (5% vs. 18% stitched, flat 5% unstitched), zero hidden platform fees, free domestic shipping above ₹1,499.
  - Coupon codes (with explicit consent badge if `NORETURN5` final-sale waiver applies) and closed-loop Gift Voucher + Store Credit split tender.
  - Domestic payment priority: **UPI Intent** (GPay, PhonePe, Paytm, BHIM) → RuPay Credit on UPI / Credit Lines → Tokenised Cards (RBI CoF 2026) → Netbanking → No-Cost EMI (>₹5,000) → Risk-banded COD / Partial COD. (Zero customer UPI surcharging.)
  - International diaspora checkout: Multi-currency pricebooks with **DDP Landed-Cost** duty calculation, Apple Pay via RBI PA-CB, and automated CSB-V export billing.

### 3.5 Terms & Conditions, Consumer Protection & DPDP Rules 2025
- **Dedicated Legal Hub:** `/terms-and-conditions`, `/return-exchange-policy`, `/shipping-policy`, `/privacy-notice`, and `/compliance/ccpa-dark-patterns`.
- **DPDP Rule 3 Standalone Consent Notice (enforceable May 13, 2027):** Presented as a standalone, itemized, plain-language notice in English and Hindi (extensible to Eighth Schedule languages)—never buried inside Terms & Conditions—with unbundled, unticked toggles for:
  1. `ORDER_FULFILMENT` (contractual necessity)
  2. `ANALYTICS_ENGAGEMENT` (dwell/clicks/shares)
  3. `MARKETING_WHATSAPP`
  4. `MARKETING_EMAIL`
  5. `AD_PERSONALIZATION`
- **Consumer Protection (E-Commerce) Amendment Rules 2026 (effective Jan 1, 2027):** Named Grievance Officer (48h acknowledgement, 1-month resolution), NCH partnership badge, prominent seller identity on invoices, 30-day lowest prior price, and annual CCPA 13 Dark Patterns self-audit certificate.

### 3.6 Structured 3-Pillar Footer
- **Column 1 — Categories:** Direct SEO links to all 7 categories (*3 pcs kurti set, 2 pcs kurti set, Indo western, Co-ord set, Kaftan, Festive wear party wear, Daily wear*).
- **Column 2 — Payment Methods & Statutory Trust:** Visual emblems for UPI (GPay, PhonePe, Paytm), RuPay, Visa, Mastercard, Netbanking, COD; Quick Links to Terms & Conditions, Return Portal, Track Order, About Us, Standalone Privacy Notice, CCPA Compliance Certificate.
- **Column 3 — Social Media Quick Links & Concierge:** Official Instagram, WhatsApp Concierge (`+91 9983692256`), Facebook, official Gmail (`petalsncompany@gmail.com`), Jaipur atelier address, newsletter sign-up (unbundled DPDP opt-in), and Customer Care hours.

### 3.7 Physical-to-Digital QR-Code → About Us Experience
- Garment hangtags, packaging inserts, and invoice footers carry tracked vector QR codes (`https://petalsandcompany.in/q/{short_code}`).
- Scanning logs non-PII campaign/city/device telemetry and redirects to `/about-us?utm_source=qr&utm_campaign={short_code}`: a fast mobile editorial page showcasing Petals and Company's Jaipur/Indian artisan heritage, weave authenticity, care guide, direct WhatsApp stylist link, and a curated New Arrivals carousel.

---

## 4. First-Party Product Engagement Analytics

When DPDP `ANALYTICS_ENGAGEMENT` consent is granted (falling back to strictly anonymous cookieless aggregate page-view counts when denied):
1. **Active Time Spent (Dwell Time):** Measures foreground active viewing milliseconds per `product_id` using Page Visibility API + IntersectionObserver + 30s inactivity pause so background tabs never inflate metrics.
2. **Clicks & Micro-Interactions:** Captures `CARD_CLICK`, `ZOOM_CLICK`, `VIDEO_PLAY`, `SIZE_GUIDE_CLICK`, `WISHLIST_CLICK`, and `ATC_CLICK`.
3. **Share Button Events:** Captures `SHARE_CLICK` tagged by channel (`WHATSAPP`, `COPY_LINK`, `NATIVE_SHARE`) and inbound referral conversions.
4. **Merchandising Feedback Loop:** Daily rollups feed the Owner Merchandising ROI dashboard (flagging *High Dwell + Low Conversion* and *High Share + Rising Velocity* SKUs) and update Typesense `engagement_popularity_score`.

---

## 5. Admin Portal Requirements: Owner vs. Employee Dashboards

### 5.1 Owner Dashboard (`/admin/owner/*`)
1. **Finance & Sales (`Finance {Sale}`):** Real-time Gross GMV, Net Realized Revenue (post-GST & returns), AOV, Prepaid vs. COD vs. Partial-COD mix, COD RTO %, Return Rate %, GST 2.0 Liability Ledger (5% vs. 18% taxable values, CGST/SGST vs. IGST, Section 34 Credit Notes, closed-loop Gift Voucher liability vs. breakage), payment gateway MDRs, COD remittance UTRs, and SKU Engagement ROI.
2. **Inventory Edit & Publish (`Inventory (Edit)`):** Full CRUD on products, component fabrics, MRP, selling price (appending `variant_price_history`), HSN codes, promo rules, and approving `PENDING_OWNER_APPROVAL` Excel batches. Enforces hard **GST 2.0 Pricing Cliff Alert** on stitched SKUs landing in the `₹2,626–₹2,950` net-revenue dead zone.
3. **RBAC, Visual Studio & Approvals (`/admin/owner/staff`, `/admin/owner/approvals`, `/admin/studio`):** Approve/suspend Employee accounts (`approval_status`: `PENDING_APPROVAL` | `APPROVED` | `SUSPENDED`), manage `is_active`, toggle per-employee direct-publish permissions (`inventory:stock_update`, `returns:validate`, `catalog:publish`, `pricing:publish`, `banners:publish`, `homepage:publish`) while keeping `finance:read` strictly `OWNER`-only, review `merchandising_change_proposals` with side-by-side visual diffs (`/admin/owner/approvals`), power `/admin/studio` (*Visual Product Studio*, *Visual Banner Manager*, *Front-Page Merchandiser*), inspect immutable `staff_audit_logs`, and override escalated return disputes.

### 5.2 Employee Dashboard (`/admin/employee/*`)
1. **Data Entry & Bulk Excel Ingestion (`Data-Entry` + `Excel se data` + `Image?`):**
   - Guided single-product entry form enforcing ethnic specs & Legal Metrology fields.
   - Standardized 3-tab `.xlsx` uploader (`Products`, `Components`, `Variants_Stock`) with non-destructive `DRY_RUN` validation and downloadable row-error report before `COMMIT`.
   - Three deterministic image-pairing modes: (a) SKU-named multi-file/ZIP upload via S3 Presigned POST, (b) Cloud URL mirroring to private S3, and (c) Orphan-Image Reconciliation drag-and-drop UI. Newly imported items stay in `DRAFT_PENDING_MEDIA` or `PENDING_OWNER_APPROVAL` until Owner approval.
2. **Manage Inventory & Order Ops (`Manage Inventory`):**
   - Live SSE-synced inventory table with optimistic locking (`version`), low-stock alerts, pack/manifest workflow, and courier NDR resolution.
   - **One-Click Customer Messaging (`Click button → msg sent to user`):** Single-click buttons (*Send Order Confirmed, Send Dispatch Tracking, Send COD Confirm Prompt, Send Restock Alert, Send Return Decision*) dispatching pre-approved WhatsApp/SMS/Email templates and displaying live delivery status.
3. **Strict 4-Stage Return Request Validation Workbench:**
   - **Stage 1 (Pre-T&C Account & Eligibility Validation):** Customer authenticates via `account_id` and selects a delivered order item. Backend verifies ownership, 7-day window, and absence of `NORETURN` promo waivers *before* showing any Return & Exchange T&C.
   - **Stage 2 (Versioned T&C Consent & Proof Upload):** Only eligible requests view and accept versioned Return & Exchange T&C (timestamp + IP logged), select a reason, and upload verification photos (full garment + intact tamper-evident tag/barcode + defect close-up).
   - **Stage 3 (Employee Cross-Purchase Proof Audit):** Ticket enters `PENDING_EMPLOYEE_REVIEW` in a split-screen console showing customer proof photos vs. studio reference shots + outbound packing proof, alongside the **Customer `account_id` Lifetime Purchase & Risk Dossier** across *all different past purchases* (total valid orders, lifetime spend, cumulative returns, 90-day return rate %, 30-day return velocity, prior rejected returns, COD RTO count, and automated `LOW`/`MEDIUM`/`HIGH` risk pill).
   - **Stage 4 (Decision & Click-Button Notification):** Employee clicks `Approve Size Exchange`, `Approve Refund`, `Request Clearer Proof`, `Reject (with Policy Reason)`, or `Escalate to Owner`—logging an immutable snapshot, dispatching the customer message, and booking Shadowfax Hand-in-Hand Exchange / Doorstep QC (or Delhivery Reverse QC 3.0).

---

## 6. Hybrid Customer Care Automation (`# Customer Care`)

Embedded floating storefront drawer + mirrored WhatsApp Business API using a 3-tier escalation model:
1. **Tier 1 — Pre-Set Automated Questions (Zapier Webhook Adapter):** Quick-reply chips (*Track My Order, Indian Size & Biba/Libas Translator, Unstitched Cut Lengths, Return & Exchange Eligibility, Shipping & COD Info, Bridal/Bulk Enquiry*) invoke Zapier webhooks (with seamless adapter support for self-hosted Mumbai n8n past 1,500 triggers/mo) to fetch live context, log CRM/Sheets, and reply immediately.
2. **Tier 2 — Simple Queries Handled via AI:** Free-text queries route to a read-only RAG-grounded AI agent visibly labeled `Petals Virtual Stylist (AI)` that cites live DB textile specs, size charts, and `terms_documents` clauses—strictly incapable of issuing refunds, discounts, or policy overrides (*Moffatt v. Air Canada* + OWASP LLM Top 10:2025 defense).
3. **Tier 3 — Human Employee Handoff:** Complex disputes, defect claims, tailoring requests, or negative sentiment escalate to the Employee inbox with full transcript and `account_id` dossier attached.

---

## 7. Multi-Language, Google Business Ecosystem & Technical SEO

- **Multi-Language (`language backend`):** Bilingual launch in English (`en`) and Hindi (`hi` — Devanagari) via `next-intl` and normalized PostgreSQL `*_translations` tables with automatic English fallback; extensible to Gujarati, Marathi, Tamil, Bengali.
- **Google Business Ecosystem:** Google Business Profile API (flagship physical atelier/studio), Google Merchant API v1 (`productInputs:insert` with `1500×1500px` clean images, `amountMicros`, omitting unsupported `"IN"` `sizeSystem`), GA4 via Server-Side GTM + Consent Mode v2 + Meta CAPI, and Google Search Console.
- **Technical SEO:** Server-rendered HTML, `ProductGroup`/`hasVariant` JSON-LD, `LocalBusiness` NAP matching GBP, clean XML sitemaps, `hreflang`, and 4-bucket faceted crawl-budget governance.

---

## 8. Key Product KPIs

| Metric | Indian Fashion D2C Baseline | 90-Day Launch Target | 12-Month Scale Target |
|---|---|---|---|
| **Mobile Checkout Completion** | 35%–45% | ≥ 52% | ≥ 62% |
| **COD RTO Rate** | 21%–32% | ≤ 16% | ≤ 11%–12% |
| **Customer-Initiated Return Rate** | 17%–35% | ≤ 14% | ≤ 10% |
| **Mobile 4G Core Web Vitals (p75)** | 51% pass all CWV | LCP ≤ 2.5s, INP ≤ 200ms, CLS < 0.1 | LCP ≤ 1.8s, INP ≤ 140ms, CLS < 0.05 |
| **Care Automated Deflection** | N/A | ≥ 65% | ≥ 78% |
| **Employee Return Validation SLA** | Multi-day manual | ≤ 12 business hours | ≤ 4 business hours |
| **COD Refund Settlement (Post-QC)** | 7–10 business days | ≤ 4 hours (Payout Link) | ≤ 2 hours (Payout Link / Store Credit) |
