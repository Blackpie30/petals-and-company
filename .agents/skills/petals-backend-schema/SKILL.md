---
name: petals-backend-schema
description: PostgreSQL 16+ 9-domain schema conventions, Redis 7 keyspace & Lua flash-sale locks, Typesense petals_catalog_v1, and NestJS/Fastify /api/v1 contract parity.
---

# Petals Backend Schema & API Contracts (Stub)

> **Stage A Step 2 / Stage B Step 9+ Target:** Full DDL references (`docs/schema.sql`), Redis Lua atomic stock scripts, and `/api/v1` Idempotency-Key + X-Correlation-ID conventions.

## Core Rules
- Frontend DTOs in `src/contracts/` mirror PostgreSQL & `/api/v1` shapes verbatim so `NEXT_PUBLIC_API_MODE=mock|live` flips with zero UI rewrites.
- `inventory_levels` enforces `CHECK (on_hand_qty >= reserved_qty + damaged_qty)` with optimistic `version` locking.
