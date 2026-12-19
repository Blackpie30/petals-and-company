---
name: petals-design-system
description: Design tokens, Ivory/Blush/Mauve/Deep-Charcoal palette governance, WCAG 2.1/2.2 contrast rules, soft rounded radii, 4:5 media aspect ratios, and bilingual multi-script typography for Petals and Company.
---

# Petals and Company Design System (Ivory, Blush, Mauve & Deep Charcoal)

## Use This Skill When
- Building or modifying any Storefront (`/[locale]/*`) or Admin (`/admin/*`) UI component.
- Auditing color contrast, rounded corner geometry, spacing rhythm, typography, z-index layering, or mobile touch targets.

## Core Design Rules (Zero Exceptions)
1. **Token-Only Styling:** Never write raw hex codes (`#FFFFF0`, `#F2E9ED`, `#F8BED7`, `#C092AD`, `#1A1718`, etc.) or arbitrary pixel magic numbers in `.tsx` files. Always consume semantic `@theme` tokens from `src/app/tokens.css`:
   - **60% Ivory Canvas & Surfaces:** `bg-canvas` (`#FFFFF0`), `bg-surface-card` (`#F2E9ED`), `bg-surface-elevated` (`#FFFFFF`), `bg-surface-shimmer` (`#EADDE3`, `.petals-shimmer`), `border-border-hairline` (`#E5D5DD`), `border-border-input` (`#6D5D65`).
   - **30% Structural Brand Identity:** `bg-brand-anchor` / `text-brand-anchor` (`#1A1718`, `17.5:1` AAA on `#FFFFF0`), `bg-brand-cobalt` / `bg-brand-blush` (`#F8BED7`, `11.1:1` AAA with `#1A1718` ink), `bg-brand-mauve` (`#C092AD`, `6.7:1` AA with `#1A1718`), `text-brand-teal` (`#784463` Deep Mauve `7.9:1` AAA), `text-brand-teal-link` (`#6E3B59`, `9.2:1` AAA on `#FFFFF0`), `bg-brand-teal-tint` (`#F2E9ED`).
   - **10% Deep Charcoal Protected Conversion Accent:** `bg-cta-primary` (`#1A1718`, `17.6:1` AAA white text), `hover:bg-cta-hover` (`#2C2629`), `active:bg-cta-active` (`#0F0D0E`), `bg-cta-tint` (`#FDE8F1`).
   - **Semantic States:** `semantic-success` / `semantic-success-bg`, `semantic-warning-ink` / `semantic-warning-bg` / `semantic-cliff-bg`, `semantic-error` / `semantic-error-bg`.
2. **Multi-Script Typography:**
   - Display/Editorial: `font-display` (`Cormorant Garamond` + `Tiro Devanagari Hindi` on `/hi`).
   - Body/UI: `font-sans` (`Plus Jakarta Sans` + `Noto Sans Devanagari` on `/hi`).
   - Tabular Indian Rupee (`₹` U+20B9): `.price-tabular` (`Inter` with `tabular-nums`).
3. **Soft Rounded Geometry (No Sharp 0px Edges):**
   - Outer containers, hero banners, modals, drawers, lookbook cards: `rounded-2xl` (`16px`).
   - Product cards, form inputs, selects, summary tiles, accordions: `rounded-xl` (`12px`).
   - Primary/secondary CTAs, pills, category chips, size selectors, circular heart/share buttons: `rounded-full` (`9999px`).
   - Use Deep Charcoal-tinted shadows (`shadow-card-hover`, `shadow-sticky-bar`, `shadow-drawer`, `shadow-modal`).
4. **Ergonomic Proportions, Motion & Accessibility:**
   - Minimum `44px × 44px` (`min-h-11 min-w-11`) touch targets on mobile size pills, category toggles, locale switcher, wishlist hearts, share icons, and carousel controls.
   - Mandatory `aspect-[4/5]` for PLP cards, carousels, and PDP galleries so full-length kurtas and dupattas never crop at the hem.
   - `:focus-visible` uses `2px solid var(--color-brand-anchor)` with `outline-offset: 2px`.
   - All scroll reveals, drawer slides, `.petals-shimmer`, and `.animate-heart-pop` animations respect `prefers-reduced-motion: reduce`.
5. **Performance & Bundle Budget:**
   - Server Components by default; `'use client'` strictly on interactive islands.
   - Keep compressed initial storefront client JS lean and `CLS < 0.1` (`0.00` target on catalog grids).

## Reference Sources
- [docs/tokens.css](file:///d:/Petals/docs/tokens.css)
- [docs/04-UI-UX-DESIGN.md](file:///d:/Petals/docs/04-UI-UX-DESIGN.md)
