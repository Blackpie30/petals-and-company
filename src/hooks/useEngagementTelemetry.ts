"use client";

import { useCallback, useEffect, useRef } from "react";
import type { EngagementBeaconBatch, EngagementBeaconEvent, EngagementEventType } from "@/contracts";
import { getApiClient } from "@/services/api";
import { getApiBaseUrl, isMockMode } from "@/services/config";

export const TELEMETRY_FLUSH_EVENT = "petals:telemetry-beacon";
const IDLE_TIMEOUT_MS = 30_000;

export interface EngagementTelemetryOptions {
  productId: string;
  analyticsConsented: boolean;
  observeRef?: React.RefObject<HTMLElement | null>;
  disabled?: boolean;
}

export interface EngagementEventInput {
  eventType: EngagementEventType;
  shareChannel?: "WHATSAPP" | "COPY_LINK" | "NATIVE_SHARE";
  referrerSource?: string;
}

export interface TelemetryAccumulator {
  activeDwellMs: number;
  lastActiveAt: number | null;
  lastInteractionAt: number;
  isVisible: boolean;
  isInViewport: boolean;
  events: EngagementBeaconEvent[];
}

export function createTelemetryUuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "44444444-4444-4444-8444-444444444099";
}

export function createTelemetryAccumulator(nowMs: number): TelemetryAccumulator {
  return {
    activeDwellMs: 0,
    lastActiveAt: nowMs,
    lastInteractionAt: nowMs,
    isVisible: true,
    isInViewport: true,
    events: [],
  };
}

export function accumulateActiveDwell(
  acc: TelemetryAccumulator,
  nowMs: number
): TelemetryAccumulator {
  if (acc.lastActiveAt === null) {
    return acc;
  }
  const idleElapsed = nowMs - acc.lastInteractionAt;
  const active = acc.isVisible && acc.isInViewport && idleElapsed <= IDLE_TIMEOUT_MS;
  if (!active) {
    return { ...acc, lastActiveAt: null };
  }
  const delta = Math.max(0, Math.min(nowMs - acc.lastActiveAt, IDLE_TIMEOUT_MS));
  return {
    ...acc,
    activeDwellMs: acc.activeDwellMs + delta,
    lastActiveAt: nowMs,
  };
}

export function buildEngagementBatch(
  sessionId: string,
  productId: string,
  acc: TelemetryAccumulator,
  nowMs: number
): EngagementBeaconBatch | null {
  const settled = accumulateActiveDwell(acc, nowMs);
  const events: EngagementBeaconEvent[] = [...settled.events];
  if (settled.activeDwellMs >= 500) {
    events.push({
      product_id: productId,
      event_type: "PDP_DWELL",
      active_dwell_ms: Math.round(settled.activeDwellMs),
      occurred_at: new Date(nowMs).toISOString(),
    });
  }
  if (events.length === 0) return null;
  return {
    session_id: sessionId,
    events: events.slice(0, 50),
  };
}

export function sendTelemetryBatch(
  batch: EngagementBeaconBatch | null,
  analyticsConsented: boolean,
  beaconTransport?: (url: string, payload: string) => boolean
): boolean {
  if (!analyticsConsented || !batch || batch.events.length === 0) {
    return false;
  }

  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(TELEMETRY_FLUSH_EVENT, { detail: batch }));
  }

  if (isMockMode() && !beaconTransport) {
    void getApiClient().telemetry.sendEngagementBatch(batch);
    return true;
  }

  const endpoint = `${getApiBaseUrl()}/telemetry/engagement`;
  const payload = JSON.stringify(batch);

  if (beaconTransport) {
    return beaconTransport(endpoint, payload);
  }

  if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
    const blob = new Blob([payload], { type: "application/json" });
    return navigator.sendBeacon(endpoint, blob);
  }

  void fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: payload,
    keepalive: true,
  });
  return true;
}

/**
 * First-party engagement telemetry strictly gated behind DPDP ANALYTICS_ENGAGEMENT consent.
 * Tracks active dwell (visibility + IntersectionObserver + 30s idle pause) and flushes via sendBeacon.
 */
export function useEngagementTelemetry({
  productId,
  analyticsConsented,
  observeRef,
  disabled = false,
}: EngagementTelemetryOptions) {
  const sessionIdRef = useRef<string | null>(null);
  const accRef = useRef<TelemetryAccumulator>(createTelemetryAccumulator(0));
  const consentedRef = useRef(analyticsConsented);

  useEffect(() => {
    consentedRef.current = analyticsConsented;
    if (!analyticsConsented || disabled) {
      accRef.current = createTelemetryAccumulator(Date.now());
      return;
    }

    if (!sessionIdRef.current) {
      sessionIdRef.current = createTelemetryUuid();
    }

    const now = Date.now();
    accRef.current = createTelemetryAccumulator(now);
    accRef.current.isVisible = document.visibilityState === "visible";
    accRef.current.lastActiveAt = accRef.current.isVisible ? now : null;

    const flush = () => {
      if (!consentedRef.current || !sessionIdRef.current) return;
      const flushNow = Date.now();
      const batch = buildEngagementBatch(
        sessionIdRef.current,
        productId,
        accRef.current,
        flushNow
      );
      if (sendTelemetryBatch(batch, consentedRef.current)) {
        accRef.current = {
          ...accRef.current,
          activeDwellMs: 0,
          lastActiveAt:
            accRef.current.isVisible && accRef.current.isInViewport ? flushNow : null,
          events: [],
        };
      }
    };

    const markActivity = () => {
      const ts = Date.now();
      accRef.current = accumulateActiveDwell(accRef.current, ts);
      accRef.current.lastInteractionAt = ts;
      if (accRef.current.isVisible && accRef.current.isInViewport && accRef.current.lastActiveAt === null) {
        accRef.current.lastActiveAt = ts;
      }
    };

    const onVisibilityChange = () => {
      const ts = Date.now();
      accRef.current = accumulateActiveDwell(accRef.current, ts);
      accRef.current.isVisible = document.visibilityState === "visible";
      if (!accRef.current.isVisible) {
        accRef.current.lastActiveAt = null;
        flush();
      } else if (accRef.current.isInViewport) {
        accRef.current.lastInteractionAt = ts;
        accRef.current.lastActiveAt = ts;
      }
    };

    const idleInterval = window.setInterval(() => {
      const ts = Date.now();
      accRef.current = accumulateActiveDwell(accRef.current, ts);
    }, 5_000);

    let observer: IntersectionObserver | null = null;
    if (observeRef?.current && typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          if (!entry) return;
          const ts = Date.now();
          accRef.current = accumulateActiveDwell(accRef.current, ts);
          accRef.current.isInViewport = entry.isIntersecting;
          accRef.current.lastActiveAt =
            entry.isIntersecting && accRef.current.isVisible ? ts : null;
        },
        { threshold: 0.15 }
      );
      observer.observe(observeRef.current);
    }

    const activityEvents = ["pointerdown", "keydown", "scroll", "touchstart"] as const;
    for (const evt of activityEvents) {
      window.addEventListener(evt, markActivity, { passive: true });
    }
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("pagehide", flush);

    return () => {
      window.clearInterval(idleInterval);
      observer?.disconnect();
      for (const evt of activityEvents) {
        window.removeEventListener(evt, markActivity);
      }
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, [analyticsConsented, disabled, observeRef, productId]);

  const trackEvent = useCallback(
    ({ eventType, shareChannel, referrerSource }: EngagementEventInput) => {
      if (disabled || !consentedRef.current) {
        return;
      }
      if (!sessionIdRef.current) {
        sessionIdRef.current = createTelemetryUuid();
      }
      accRef.current.events.push({
        product_id: productId,
        event_type: eventType,
        share_channel: shareChannel,
        referrer_source: referrerSource,
        occurred_at: new Date().toISOString(),
      });
    },
    [disabled, productId]
  );

  return { trackEvent };
}
