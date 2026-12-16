"use client";

import { useEffect, useRef, useState } from "react";
import type {
  InventoryStreamEvent,
  ProductVariantDTO,
  StockStatus,
} from "@/contracts";
import { getApiClient } from "@/services/api";

export interface LiveVariantStockState {
  available_qty: number;
  status: StockStatus;
  version: number;
  updated_at: string;
}

export type LiveStockByVariantMap = Record<string, LiveVariantStockState>;

export const MOCK_SSE_STOCK_EVENT = "petals:mock-sse-stock";

export function deriveStockStatus(availableQty: number): StockStatus {
  if (availableQty <= 0) return "OUT_OF_STOCK";
  if (availableQty <= 2) return "LOW_STOCK";
  return "IN_STOCK";
}

export function buildInitialStockMap(
  variants: ReadonlyArray<ProductVariantDTO>
): LiveStockByVariantMap {
  const map: LiveStockByVariantMap = {};
  for (const variant of variants) {
    map[variant.id] = {
      available_qty: variant.available_qty,
      status: variant.stock_status,
      version: variant.inventory_version,
      updated_at: "",
    };
  }
  return map;
}

/**
 * Pure monotonic state reducer for SSE inventory updates.
 * Rejects stale events with lower version numbers for the same variant.
 */
export function applyInventoryStreamEvent(
  current: LiveStockByVariantMap,
  event: InventoryStreamEvent
): LiveStockByVariantMap {
  const existing = current[event.variant_id];
  if (existing && event.version < existing.version) {
    return current;
  }

  return {
    ...current,
    [event.variant_id]: {
      available_qty: Math.max(0, event.available_qty),
      status: event.status,
      version: event.version,
      updated_at: event.updated_at,
    },
  };
}

/**
 * Subscribes to per-product live SSE stock updates via the active API client
 * and batches DOM updates via requestAnimationFrame.
 */
export function useInventoryStream(
  productId: string,
  initialVariants: ReadonlyArray<ProductVariantDTO>,
  options?: { disabled?: boolean }
): LiveStockByVariantMap {
  const disabled = options?.disabled ?? false;
  const [liveStockByVariant, setLiveStockByVariant] =
    useState<LiveStockByVariantMap>(() => buildInitialStockMap(initialVariants));

  const pendingEventsRef = useRef<InventoryStreamEvent[]>([]);
  const rafIdRef = useRef<number | null>(null);

  useEffect(() => {
    if (disabled || !productId) {
      return;
    }

    const flushBatch = () => {
      rafIdRef.current = null;
      const queued = pendingEventsRef.current;
      if (queued.length === 0) return;
      pendingEventsRef.current = [];
      setLiveStockByVariant((prev) => {
        let next = prev;
        for (const event of queued) {
          if (event.product_id === productId) {
            next = applyInventoryStreamEvent(next, event);
          }
        }
        return next;
      });
    };

    const scheduleEvent = (event: InventoryStreamEvent) => {
      if (event.product_id !== productId) return;
      pendingEventsRef.current.push(event);
      if (rafIdRef.current === null && typeof window !== "undefined") {
        rafIdRef.current = window.requestAnimationFrame(flushBatch);
      }
    };

    const unsubscribe = getApiClient().inventoryStream.subscribe(
      productId,
      scheduleEvent
    );

    const handleCustomMockEvent = (rawEvent: Event) => {
      const detail = (rawEvent as CustomEvent<InventoryStreamEvent>).detail;
      if (detail && typeof detail === "object") {
        scheduleEvent(detail);
      }
    };

    window.addEventListener(MOCK_SSE_STOCK_EVENT, handleCustomMockEvent);

    return () => {
      unsubscribe();
      window.removeEventListener(MOCK_SSE_STOCK_EVENT, handleCustomMockEvent);
      if (rafIdRef.current !== null && typeof window !== "undefined") {
        window.cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      pendingEventsRef.current = [];
    };
  }, [disabled, productId]);

  return liveStockByVariant;
}
