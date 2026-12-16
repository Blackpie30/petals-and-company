---
name: petals-excel-importer
description: 3-tab .xlsx bulk catalog ingestion (Products, Components, Variants_Stock), mandatory DRY_RUN validation, GST cliff checks, and 3-mode S3 Presigned POST image pairing.
---

# Petals Bulk Excel Importer & Image Pairing (Stub)

> **Stage A Step 8 / Stage B Step 12 Target:** Complete 3-tab template specs, S3 Presigned POST policy constraints (`10 KB–15 MB`, `image/*`, `Content-MD5`), and orphan media staging rules.

## Core Rules
- Binary images are strictly decoupled from `.xlsx` files (`xl/richData` compatibility).
- Mandatory `DRY_RUN` validation flags `₹2,626–₹2,950` GST cliff warnings before `COMMIT`.
- Supports Mode A (SKU-named multi-file/ZIP `>=1500×1500px`), Mode B (Cloud URL mirroring to private S3), and Mode C (`media_staging_assets` orphan drag-and-drop) prior to Owner Publish Gate.
