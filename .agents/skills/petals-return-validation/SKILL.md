---
name: petals-return-validation
description: Strict 4-stage return validation pipeline, pre-T&C account_id eligibility gate, cross-purchase lifetime risk dossier, and Doorstep QC / instant payout mapping.
---

# Petals 4-Stage Return Validation (Stub)

> **Stage A Step 7–8 / Stage B Step 14 Target:** Full RMA state machine, Shadowfax Doorstep QC / Hand-in-Hand Exchange & Delhivery QC 3.0 (`<=6` checks) mappings.

## Core Rules
- Screen A validates `account_id` ownership, 7-day delivery window, and `return_waived_by_promo == false` (`NORETURN5`) **before** displaying Return & Exchange T&C.
- Screen B logs explicit `RETURN_TC_ACCEPTANCE` consent.
- Employee split-screen dossier surfaces `customer_purchase_risk_summary` (`LOW <15%`, `MEDIUM 15%–39%`, `HIGH >=40% over 90d or >=3 in 30d`).
