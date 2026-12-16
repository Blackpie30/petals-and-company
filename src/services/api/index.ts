import { getApiMode } from "../config";
import { createMockApiClient } from "../mocks/mock-client";
import { createLiveApiClient } from "./live";
import type { PetalsApiClient } from "./types";

export { PetalsApiError } from "./http-client";
export type * from "./types";

let cachedMockClient: PetalsApiClient | null = null;
let cachedLiveClient: PetalsApiClient | null = null;

/**
 * Resolves the active API client based on NEXT_PUBLIC_API_MODE ('mock' | 'live').
 * Flipping NEXT_PUBLIC_API_MODE=live in Stage B swaps all UI adapters to NestJS /api/v1
 * with zero component rewrites.
 */
export function getApiClient(): PetalsApiClient {
  if (getApiMode() === "live") {
    if (!cachedLiveClient) {
      cachedLiveClient = createLiveApiClient();
    }
    return cachedLiveClient;
  }

  if (!cachedMockClient) {
    cachedMockClient = createMockApiClient();
  }
  return cachedMockClient;
}
