---
name: petals-gst-pricing
description: Deterministic Indian GST 2.0 per-piece tax engine (5% vs 18% stitched threshold, ₹2,626–₹2,950 pricing dead zone, flat 5% unstitched), integer minor-unit currency math, and closed-loop gift voucher rules.
---

# Petals GST 2.0 Pricing & Minor-Unit Ledger (Stub)

> **Stage A Step 2+ Implementation Target:** Detailed HSN Chapters 50–63 tables, `src/lib/currency.ts` integer minor-unit (`paise`) math, Section 34 credit notes, and CSB-V export checklists will be populated here in Step 2 & Step 13.

## Non-Negotiable Invariants
- Never use floating-point currency math; transmit and store integer minor units (`paise`, `cents`, `fils`).
- Unstitched suit packs (`is_fabric_flat_5pct = true`) and qualifying handmade shawls (`is_handicraft_shawl_5pct = true`) carry flat **5% GST** at any price.
- Stitched apparel (HSN Ch 61/62): evaluated per piece post-discount (`<= ₹2,500` taxable = **5%**, `> ₹2,500` = **18% from ₹1**); flag `₹2,626–₹2,950` selling prices as GST Pricing Cliff warnings.
- Closed-loop Gift Vouchers (`is_cash_redeemable = false`) incur zero GST at issuance or breakage.
