export type ApiMode = "mock" | "live";

export function getApiMode(): ApiMode {
  const raw = process.env.NEXT_PUBLIC_API_MODE?.trim().toLowerCase();
  return raw === "live" ? "live" : "mock";
}

export function isMockMode(): boolean {
  return getApiMode() === "mock";
}

export function getApiBaseUrl(): string {
  const raw = process.env.NEXT_PUBLIC_API_BASE_URL?.trim();
  return raw && raw.length > 0 ? raw.replace(/\/+$/, "") : "/api/v1";
}
