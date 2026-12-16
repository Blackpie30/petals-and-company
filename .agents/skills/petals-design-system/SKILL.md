---
name: petals-design-system
description: Design tokens, Wada Combination #271 palette governance, WCAG 2.1/2.2 contrast rules, 4:5 media aspect ratios, and bilingual multi-script typography for Petals and Company.
---

# Petals and Company Design System (Sanzo Wada Combination #271)

## Use This Skill When
- Building or modifying any Storefront (`/[locale]/*`) or Admin (`/admin/*`) UI component.
- Auditing color contrast, corner radii, spacing rhythm, typography, z-index layering, or mobile touch targets.

## Core Design Rules (Zero Exceptions)
1. **Token-Only Styling:** Never write raw hex codes (`#FAF8F2`, `#112F2C`, `#B71F57`, etc.) or arbitrary pixel magic numbers in `.tsx` files. Always consume semantic `@theme` tokens from `src/app/tokens.css`:
   - **60% Dominant Canvas:** `bg-canvas` (`#FAF8F2`, CIELAB `L* = 97.6, C* = 3.1`), `bg-surface-card` (`#F3EFE6`), `bg-surface-elevated` (`#FFFFFF`), `bg-surface-shimmer` (`#EDE8DC`), `border-border-hairline` (`#DDD7C9`), `border-border-input` (`#76827F`).
   - **30% Structural Brand Anchor:** `bg-brand-anchor` / `text-brand-anchor` (`#112F2C`), `bg-brand-cobalt` (`#96D1AA`), `outline-brand-teal` (`#099197`), `text-brand-teal-link` (`#066E73`), `bg-brand-teal-tint` (`#E6F5F5`).
   - **10% Protected Conversion Accent:** `bg-cta-primary` (`#B71F57`), `hover:bg-cta-hover` (`#961645`), `active:bg-cta-active` (`#7A1037`), `bg-cta-tint` (`#FCEBF1`). Reserved strictly for primary conversion CTAs (*Add to Bag*, *Buy Now*, *Proceed to Pay*) and high-signal sale chips.
   - **Semantic States:** `semantic-success` / `semantic-success-bg`, `semantic-warning-ink` / `semantic-warning-bg` / `semantic-cliff-bg`, `semantic-error` / `semantic-error-bg`.
2. **Multi-Script Typography:**
   - Display/Editorial: `font-display` (`Playfair Display` + `Tiro Devanagari Hindi` on `/hi`).
   - Body/UI: `font-sans` (`Plus Jakarta Sans` + `Noto Sans Devanagari` on `/hi`).
   - Tabular Indian Rupee (`₹` U+20B9): `.price-tabular` (`Inter` with `tabular-nums`).
3. **Ergonomic Proportions & Accessibility:**
   - Minimum `44px × 44px` (`min-h-11 min-w-11`) touch targets on mobile size pills, category toggles, locale switcher, wishlist hearts, share icons, and carousel controls.
   - Mandatory `aspect-[4/5]` for all PLP cards, carousels, and PDP galleries so full-length kurtas and dupattas never crop at the hem.
   - `:focus-visible` uses `2px solid var(--color-brand-teal)` with `outline-offset: 2px`.
   - Honor `prefers-reduced-motion: reduce`.
4. **Corner-Radius & Elevation:**
   - `rounded-none` (`0px`): full-bleed heroes and announcement ribbon.
   - `rounded-sm` (`4px`): product cards, primary CTAs, form inputs.
   - `rounded-md` (`8px`): modals, drawers, Admin KPI cards, Component Textile Matrix.
   - `rounded-pill` (`9999px`): category toggles, Indian size pills (`30/XS–46/4XL`), status badges.
   - Use warm pine-tinted shadows (`shadow-card-hover`, `shadow-sticky-bar`, `shadow-drawer`, `shadow-modal`).
5. **Performance & Bundle Budget:**
   - Server Components by default; `'use client'` strictly on interactive islands.
   - Keep compressed initial client JS `< 200 KB` and `CLS < 0.1` (`0.00` target on catalog grids).

## Reference Sources
- [docs/tokens.css](file:///d:/Petals/docs/tokens.css)
- [docs/04-UI-UX-DESIGN.md](file:///d:/Petals/docs/04-UI-UX-DESIGN.md)
