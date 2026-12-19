# UI/UX Design Specification — Petals and Company

**Design Inspiration:** [Biba.in](https://www.biba.in/) piece/size clarity, [Aza Fashions](https://www.azafashions.com/) multi-column lookbook mega-menu, and [Bonkers Corner](https://www.bonkerscorner.com/) diagonal shimmer polish  
**Color System:** Ivory (`#FFFFF0`) canvas with Soft Blush-Mauve Tint (`#F2E9ED`) & White (`#FFFFFF`) elevated cards, Blush (`#F8BED7`), Mauve (`#C092AD`), and Deep Charcoal (`#1A1718`) anchor/CTAs  
**Token Standard:** W3C Design Tokens Community Group (DTCG) `2025.10` compiled to Tailwind CSS v4 `@theme` ([tokens.css](file:///d:/Petals/docs/tokens.css))  
**Accessibility Target:** WCAG 2.1/2.2 Level AA/AAA (**48 / 48 verified checks** across Storefront, Admin, Protanopia, and Deuteranopia)

> **Token Discipline Note:** In line with strict design-system governance, **zero raw hex codes or arbitrary pixel magic numbers** may appear inside JSX/TSX components. All UI components consume `@theme` semantic tokens (`bg-canvas`, `text-brand-anchor`, `bg-cta-primary`, `focus-visible:outline-brand-teal`) and compose accessible primitives rather than forking base controls.

---

## 1. W3C DTCG 2025.10 Core Token Primitives

```json
{
  "color": {
    "$type": "color",
    "canvas": {
      "$value": { "colorSpace": "srgb", "components": [0.9804, 0.9725, 0.9490], "hex": "#FAF8F2" },
      "$description": "60% Warm Silk Ivory canvas helper (CIELAB Chroma C* = 3.1 < 5)"
    },
    "brand": {
      "anchor": { "$value": { "colorSpace": "srgb", "components": [0.0667, 0.1843, 0.1725], "hex": "#112F2C" } },
      "cobalt": { "$value": { "colorSpace": "srgb", "components": [0.5882, 0.8196, 0.6667], "hex": "#96D1AA" } },
      "teal":   { "$value": { "colorSpace": "srgb", "components": [0.0353, 0.5686, 0.5922], "hex": "#099197" } }
    },
    "cta": {
      "primary": { "$value": { "colorSpace": "srgb", "components": [0.7176, 0.1216, 0.3412], "hex": "#B71F57" } }
    }
  }
}
```

---

## 2. The 10-Pillar Design System (Client Sheet 1 Specification)

### Pillar 1: Colours (60-30-10 Luxury Hierarchy & 48-Check WCAG/CVD Audit)
1. **60% Dominant Canvas (`#FAF8F2` Warm Silk Ivory, CIELAB `L* = 97.6, C* = 3.1`):** Replaces stark clinical white (`#FFFFFF`) while remaining below `C* < 5` to eliminate simultaneous-contrast color distortion on pastel mulmul, ivory chikankari, and antique zari photography.
   - Secondary card surface: Soft Chanderi Alabaster (`#F3EFE6`)
   - Elevated drawers, modals, inputs & packshots: Pure White (`#FFFFFF`)
2. **30% Structural Brand Identity (Wada #271):**
   - **Deep Slate Green (`#112F2C`):** Brand wordmark, H1–H3 serif headlines, primary navigation, active size pills, luxury dark footer (`13.48:1` AAA on `#FAF8F2`).
   - **Cobalt Green (`#96D1AA`):** Top announcement ribbon (`8.18:1` AAA with `#112F2C` text), completed shipment stepper icons, dark-footer accent links.
   - **Green Blue (`#099197`):** Iconography, active tab underlines, keyboard focus rings (`3.59:1` on `#FAF8F2`, `3.81:1` on `#FFFFFF`, passing WCAG SC 1.4.11 `≥3:1`). Small inline links step to `#066E73` (`5.67:1` AA on `#FAF8F2`, `6.02:1` AA on `#FFFFFF`).
3. **10% Protected Conversion Accent (Wada #271):**
   - **Pomegranite Purple (`#B71F57`):** Protected strictly for primary revenue actions (*Add to Bag*, *Buy Now*, *Proceed to Pay*) and high-signal sale chips (`5.91:1` AA boundary on `#FAF8F2`, `6.27:1` AA `#FFFFFF` text; `#961645` hover `8.41:1` AAA; `#7A1037` active `10.73:1` AAA). Never diluted into decorative borders.
   - **CVD Resilience (Viénot 1999):** Distinct from `#112F2C` under Protanopia (`7.95:1` fill-to-canvas; `8.45:1` label; `ΔE = 16.4`) and Deuteranopia (`5.03:1` fill-to-canvas; `5.34:1` label; `ΔE = 33.0`).
4. **Admin & Semantic States (48/48 Pass):**
   - Body Ink `#243533` (`12.12:1` AAA), Muted Meta `#4C5E5C` (`6.46:1` AA), Input Border `#76827F` (`3.98:1` UI Pass)
   - Success / Low Return Risk: `#1A7444` on `#E9F5EE` (`5.17:1` AA)
   - Low-Stock Pill: `#112F2C` on `#FBE6A0` (`11.54:1` AAA)
   - Medium Return Risk / GST Cliff Warning: `#6E4E00` on `#FBE6A0` (`6.15:1` AA) / `#FFF6D6` (`7.05:1` AAA)
   - Error / Reject Return: `#A62C37` on `#FBECEE` (`6.04:1` AA) / `#FFFFFF` on `#A62C37` (`6.92:1` AA)

### Pillar 2: Typography (Multi-Script & Crisp `₹` Alignment)
Self-hosted at build time via `next/font/google` (`display: 'swap'`) to eliminate CLS:
- **Display / Editorial:** `Cormorant Garamond` (weights 500, 600, 700) + `Tiro Devanagari Hindi` (on `/hi`)
- **UI & Body:** `Plus Jakarta Sans` (variable 400–700) + `Noto Sans Devanagari` (loaded on `/hi`)
- **Tabular Currency (`₹`):** `Inter` with `font-variant-numeric: tabular-nums` (`.price-tabular`)

| Token | Font Family | Desktop Size / LH | Mobile Size / LH | Weight & Tracking |
|---|---|---|---|---|
| `type-hero` | Cormorant Garamond | `48px / 1.15` | `32px / 1.20` | `600`, `-0.02em` |
| `type-h1` | Cormorant Garamond | `36px / 1.22` | `26px / 1.25` | `600`, `-0.015em` |
| `type-h2` | Cormorant Garamond | `28px / 1.28` | `22px / 1.30` | `600`, `-0.01em` |
| `type-h3` | Plus Jakarta Sans | `20px / 1.35` | `18px / 1.35` | `600`, `0em` |
| `type-body` | Plus Jakarta Sans | `16px / 1.60` | `15px / 1.55` | `400`, `0em` |
| `type-price` | Inter (tabular) | `18px / 1.25` | `16px / 1.25` | `600`, `0em` |
| `type-caption` | Plus Jakarta Sans | `13px / 1.45` | `12px / 1.40` | `500`, `+0.01em` |
| `type-overline` | Plus Jakarta Sans | `11px / 1.30` | `11px / 1.30` | `600`, `+0.08em` (UPPERCASE) |

### Pillar 3: Spacing (8px Spatial Rhythm)
- **Scale:** `4px, 8px, 12px, 16px, 20px, 24px, 32px, 48px, 64px, 96px`
- **Gutters & Container:** `16px` mobile (`<768px`), `32px` tablet (`768–1023px`), `48px` desktop (`max-w-[1360px] mx-auto`)
- **PLP Grid Gaps:** `12px` mobile 2-column grid; `24px` desktop 4-column grid

### Pillar 4: Corner-Radius (Soft Rounded Geometry)
- `rounded-2xl` (`16px`): Hero banners, mega-menus, modals, drawers, lookbook frames, Category Carousel cards
- `rounded-xl` (`12px`): Product cards, form inputs, selects, summary boxes, accordions
- `rounded-full` (`9999px`): Category Inventory Toggle pills, Indian Size Pills, Primary/Secondary CTAs, status badges, circular Share/Wishlist buttons

### Pillar 5: Shadows (Deep Charcoal Elevations)
Using `#1A1718` alpha values pairs naturally with `#FFFFF0`:
- `shadow-card-hover`: `0 10px 28px -6px rgba(26, 23, 24, 0.12)`
- `shadow-sticky-bar`: `0 -4px 18px rgba(26, 23, 24, 0.10)`
- `shadow-drawer`: `-10px 0 36px rgba(26, 23, 24, 0.16)`
- `shadow-modal`: `0 24px 52px -10px rgba(26, 23, 24, 0.24)`

### Pillar 6: Size (Ergonomic Mobile & Visual Proportions)
- **Minimum Touch Target:** `44px × 44px` across all mobile size pills, category toggles, wishlist hearts, share icons, and carousel arrows
- **Button Heights:** `sm = 36px` (Admin dense), `md = 44px` (Storefront standard), `lg = 52px` (Checkout & Sticky Mobile ATC)
- **Media Aspect Ratios:** `4:5` mandatory across PLP cards, Carousels, and PDP galleries (full-length kurtas & dupattas without hem cropping); `16:9` desktop hero / `3:4` mobile hero
- **Icon Scale:** `16px` inline metadata, `20px` header/nav/button icons, `24px` empty states & stepper badges

### Pillar 7: Z-Index (Deterministic Layering Scale)
- `z-0`: Base page canvas
- `z-10`: Product card badges (Wishlist heart, Low-stock pill, Quick-add)
- `z-20`: Sticky PLP Filter/Sort bar & Category Toggle strip
- `z-30`: Sticky Global Navigation Header
- `z-40`: Sticky Mobile PDP Bottom ATC Bar & Floating Customer Care Trigger
- `z-50`: Modal/Drawer backdrop (`rgba(17, 47, 44, 0.45)`)
- `z-60`: Slide-Over Cart Drawer, Mobile Filter Bottom Sheet, Customer Care Chat Drawer
- `z-70`: Blocking Modals (Size Guide, Pre-T&C Return Eligibility Modal, DPDP Consent Banner)
- `z-80`: Toast Notifications & Admin "Message Sent" Confirmations

### Pillar 8: Duration (Motion) & Dividers (Layout Structure)
- **Motion:** `duration-fast = 150ms`, `duration-base = 250ms`, `duration-slow = 350ms`; easing `cubic-bezier(0.22, 1, 0.36, 1)`; full `@media (prefers-reduced-motion: reduce)` fallback
- **Dividers & Grid:** `1px solid #DDD7C9` (`--color-border-hairline`); 12-column desktop grid / 4-column mobile grid; verified usable down to `320px` width and `400%` browser zoom reflow

### Pillar 9: Core UI Component Library & State Matrix
Every interactive component defines explicit **Default, Hover, Active, Focus-Visible, Disabled, Loading (Skeleton `#EDE8DC`), Error (`#A62C37` / `#FBECEE`), and Empty** states:

| Component | Combination #271 Visual Spec | Interactive & Domain Behavior |
|---|---|---|
| **Category Toggle Bar** | Horizontal scrollable pill strip on `#FAF8F2`; inactive `#F3EFE6` / `#112F2C` / `1px #DDD7C9`; active `#112F2C` / `#FAF8F2` | Client-side instant Typesense query swap with skeleton shimmer; syncs URL params (`?category=...&construction=...&in_stock=true`). |
| **Product Carousel Card** | `aspect-[4/5]` image on `#F3EFE6`; circular `44×44` Wishlist button; desktop Quick-Add hover drawer; `#112F2C` title, `#066E73` craft tag, `.price-tabular` `₹` + 30-day lowest prior price when discounted | Fires `CARD_CLICK` / `WISHLIST_CLICK`; shows real DB low-stock pill (`Only 2 left in 34/M`) when `≤3` units. |
| **IndianSizeSelector & DualFitModal** | `44×44px` pills (`30/XS–46/4XL`); selected `#112F2C`/`#FAF8F2`; `≤3` left `#FBE6A0`/`#112F2C`; inline Size Guide link `#066E73` | Toggleable **Body vs. Finished Garment Measurements** (`in`/`cm`), `+2.5 in` bust ease, **Cross-Brand Fit Translator** (Biba/Fabindia/Libas/W), model specs; switches to `Unstitched — 2.5m + 2.5m + 2.25m` card for dress materials. |
| **ComponentTextileCard** | `#F3EFE6` surface, `#DDD7C9` dividers, `#112F2C` headers, `#066E73` craft provenance pills on `#E6F5F5` | Discloses exact fiber %, lining presence/fabric, opacity meter (`1–5`), GSM, and cut lengths per component (`Kurta`, `Bottom`, `Dupatta`, `Lining`). |
| **PincodeDeliveryWidget** | `#FFFFFF` input, `#76827F` border, `#099197` focus ring; verified `#1A7444` on `#E9F5EE`; error `#A62C37` on `#FBECEE` | Queries `GET /api/v1/serviceability/{pincode}` to show concrete calendar EDD, COD vs. Partial-COD eligibility, and BOPIS/alteration availability. |
| **StickyMobileATCBar & Share** | Fixed `64px` `#FFFFFF` bottom bar (`shadow-sticky-bar`); left tabular `₹` + selected size; right `#B71F57` *Add to Bag*; `44×44` circular Share icon on gallery | Share opens native Web Share API or WhatsApp/Copy-Link popover (`#E9F5EE` copied toast) and logs `SHARE_CLICK`. |
| **Multiple Address Selector** | Stacked `#FFFFFF` cards (`1px #DDD7C9`); active card `2px #099197` border + `#E6F5F5` badge (`HOME`/`WORK`/`GIFT`) | Validates pincode live on save; switches checkout GST Place of Supply immediately. |
| **Dark Luxury Footer** | Full-bleed `#112F2C` bg; `#FAF8F2` headings/copy; `#96D1AA` category & social links; `#099197` borders/icons | 3 columns on desktop (Categories · Payments & Statutory Trust · Social Quick Links + Newsletter); collapsible accordions on mobile. |
| **Customer Care Drawer** | Floating `48px` `#112F2C` pill with `#96D1AA` status dot; slide-over drawer (`z-60`) | Displays (1) Zapier Pre-Set Quick-Reply Chips (`#E6F5F5` / `#066E73`) and (2) Guardrailed `Petals Virtual Stylist (AI)` input + `"Talk to Petals Care Team"` escalation button. |

### Pillar 10: Assets (Brand Identity, Inventory Imagery & Print QR Specs)
- **Petals and Company Logo Suite (`< 10 KB` SVGs):** Horizontal serif wordmark (Cormorant Garamond botanical motif) + stacked square monogram (`P&C`) in Deep Charcoal (`#1A1718` on `#FFFFF0`), Ivory (`#FFFFF0` on Deep Charcoal footer), and Monochrome Foil.
- **Inventory Image Pipeline:** Master studio uploads `2400×3000px` (`4:5`, sRGB) shot on neutral alabaster/pure-white sweeps. 5 standard shots per SKU (`HERO_FRONT`, `THREE_QUARTER`, `BACK`, `EMBROIDERY_MACRO`, `DUPATTA_DRAPE` or `UNSTITCHED_FLATLAY`) + optional 8s HLS drape video.
  - PLP Card: `tr=w-480,ar-4-5,c-maintain_ratio,q-78,f-auto`
  - PDP Hero (eager): `tr=w-960,q-82,f-auto`
  - Pinch-to-Zoom (on-demand): `tr=w-2000,q-88,f-auto`
  - Google Merchant API v1: `tr=w-1500,h-1500,cm-pad_resize,bg-FFFFFF,q-85`
- **QR-Code Hangtag Spec:** ISO/IEC 18004 **ECC Level H** (30% damage tolerance) vector SVG/PDF in `#112F2C` on `#FAF8F2` (`≥ 22mm × 22mm` + `4mm` quiet zone) framing the `P&C` monogram, routing to `https://petalsandcompany.in/q/{short_code}`.

---

## 3. Key Storefront & Admin Screen Layouts

### 3.1 Storefront Pages
1. **Homepage (`/[locale]`):** Blush `#F8BED7` Announcement Ribbon → Sticky Header (7-Category Aza Mega-Menu) → Rounded Editorial Campaign Hero → Swipeable **7-Category Carousel** → **Category Inventory Toggle Bar** → Live-Filtered Product Carousel → Craft & Weaves Editorial Grid → *Most Loved* Engagement Carousel → Brand Story & QR Heritage Banner → 2-Column Deep Charcoal Footer (`#1A1718`).
2. **PLP (`/[locale]/c/[...slug]`):** Breadcrumbs + SEO intro → Category Toggle Bar + Construction/In-Stock Toggles → Desktop Facet Sidebar / Mobile Sticky Bottom Filter Sheet (with real-time SKU counts and Country-of-Origin filter) + Sort By → 2-col Mobile / 4-col Desktop `4:5` grid.
3. **PDP (`/[locale]/p/[slug]`):** `4:5` Gallery + Macro Zoom + HLS Drape Video + Share button → Title, Craft Tag, `.price-tabular` `₹` + 30-Day Lowest Prior Price → `IndianSizeSelector` + `DualFitModal` (or Unstitched Meterage Card) → Live SSE Stock Badge → Pincode Delivery Widget → `ComponentTextileCard` → Legal Metrology Block → *Complete the Look* & *Similar in Your Size* carousels → `StickyMobileATCBar`.
4. **QR About Us (`/[locale]/about-us`):** Clutter-free mobile-editorial provenance story (Jaipur/Indian artisan ateliers, weave close-ups, wash-care guide, direct WhatsApp stylist link, curated New Arrivals carousel).
5. **Customer Return Portal (`/[locale]/account/returns`):**
   - *Screen A (Validation Gate):* Authenticate + select delivered item → Backend validates `account_id` ownership, 7-day window, and promo waivers.
   - *Screen B (Pre-Request T&C Modal):* Shown **only** if Screen A passes; logs versioned click-wrap consent.
   - *Screen C (Proof Upload):* Reason selector + guided camera/gallery uploader (Front Garment + Intact Tag + Defect) + Instant Size Exchange / Source Refund / Instant Store Credit selector.

### 3.2 Admin Portal Wireframes (`/admin`)
- **Owner Finance & Sales (`/admin/owner/finance`):** 4-KPI strip (Gross Sales, Net Revenue ex-GST, Prepaid vs. COD Share, Active RTO/Return Rate) → GST 2.0 (5% vs. 18%) & Section 34 Credit Note ledger → Top-Engaged Products ROI table (`Product | Avg Dwell | Clicks | Shares | Conv. %`) → Gateway MDR & COD UTR reconciliation + 1-click GSTR-1 CSV export.
- **Owner Staff, Approvals & Publish Gate (`/admin/owner/staff`, `/admin/owner/approvals`, `/admin/owner/catalog`):** Staff approval (`PENDING_APPROVAL` | `APPROVED` | `SUSPENDED`) and per-employee `permissions_json` toggles (`finance:read` locked `OWNER`-only), side-by-side **Owner Visual Diff Approvals** reviewing `merchandising_change_proposals` with `previewMode` components, pending Excel batch review queue with GST `₹2,626–₹2,950` cliff alerts (`#FFF6D6` / `#6E4E00`), and price/MRP editor (logging `variant_price_history`).
- **Visual Merchandising Studio (`/admin/studio`):** Split-pane live studio (`Visual Product Studio`, `Visual Banner Manager`, `Front-Page Merchandiser`) rendering `HeroBannerView`, `ProductCardView`, and `HomepageSectionView` with `previewMode={true}`; buttons bind dynamically via `canPublishDirectly(staff, permission)` (`Publish Live` vs. `Submit Proposal to Owner`).
- **Employee Data Entry & Excel Importer (`/admin/employee/inventory`):** Live SSE-synced inventory grid with inline stock counters (`+/-`, optimistic `version` check) + 3-step Bulk Excel Modal (`1. Upload .xlsx → 2. Dry-Run Validation & GST Cliff Report → 3. Presigned S3 Image Pairing / Orphan Staging → Submit for Owner Approval`) + "Click button → msg sent to user" action triggers.
- **Employee Return Request Validation Console (`/admin/employee/returns/[id]`):** Split-screen workbench:
  - *Left Pane (`account_id` Cross-Purchase Dossier):* Customer Name, `account_code`, Lifetime Valid Orders, Lifetime Spend, 90-Day & Lifetime Return Rate (`LOW` `#E9F5EE` / `MEDIUM` `#FBE6A0` / `HIGH` `#FBECEE`), 30-Day Return Velocity, COD RTO Count, and scrollable table of all past orders & return reasons.
  - *Right Pane (Proof & Action Deck):* Side-by-side zoomable Studio Reference vs. Outbound Packing Proof vs. Customer Uploaded Proof Photos + verified T&C Acceptance Log + Review Notes + One-Click Decision & Messaging buttons (*Approve & Send Pickup Msg*, *Request Clearer Tag Photo*, *Reject & Send Policy Msg*, *Escalate to Owner*).

---

## 4. Frontend-First Build Contract (Pre-Backend Phase)

Because the frontend will be built **first** before the NestJS/PostgreSQL backend is wired, all UI data fetching must sit behind a clean TypeScript service/repository interface (`src/services/api/`) matching the exact `/api/v1` Zod contracts in [03-BACKEND-SCHEMA.md](file:///d:/Petals/docs/03-BACKEND-SCHEMA.md):
1. **Contract Parity:** Every React component consumes DTOs typed in integer minor units (`paise`), ISO-4217 currency codes, `30/XS–46/4XL` size codes, and `product_components[]` arrays—never ad-hoc UI-only shapes.
2. **Swap-Ready Mock Provider:** In Phase A (Frontend), `MockCatalogService`, `MockInventoryStream` (simulated SSE emitter), `MockCartCheckoutService`, `MockAdminService`, and `MockReturnValidationService` read deterministic JSON fixtures; in Phase B (Backend), setting `NEXT_PUBLIC_API_MODE=live` swaps the adapter cleanly to the NestJS API with zero UI rewrites.
3. **4G Mobile CWV Guardrails from Day 1:** Enforce `< 200 KB` compressed client JS, `aspect-[4/5]` fixed image boxes (`CLS 0.00`), React Server Components for static/catalog markup, and `'use client'` strictly on interactive islands.
