import type { ZodType } from "zod";
import { ApiErrorSchema, type ApiErrorPayload } from "@/contracts";
import { getApiBaseUrl } from "../config";

export class PetalsApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly correlationId: string;
  readonly details?: Record<string, unknown>;

  constructor(params: {
    status: number;
    code: string;
    message: string;
    correlationId: string;
    details?: Record<string, unknown>;
  }) {
    super(params.message);
    this.name = "PetalsApiError";
    this.status = params.status;
    this.code = params.code;
    this.correlationId = params.correlationId;
    this.details = params.details;
  }
}

function generateUuidV4(): string {
  return crypto.randomUUID();
}

export interface RequestOptions<TOutput> {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
  query?: Record<string, string | number | boolean | string[] | undefined>;
  schema?: ZodType<TOutput>;
  idempotencyKey?: string;
  signal?: AbortSignal;
}

export async function apiFetch<TOutput>(
  path: string,
  options: RequestOptions<TOutput> = {}
): Promise<TOutput> {
  const method = options.method ?? "GET";
  const baseUrl = getApiBaseUrl();
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;

  const url = new URL(`${baseUrl}${normalizedPath}`, "http://localhost");
  if (options.query) {
    for (const [key, val] of Object.entries(options.query)) {
      if (val === undefined) continue;
      if (Array.isArray(val)) {
        for (const item of val) {
          url.searchParams.append(key, item);
        }
      } else {
        url.searchParams.set(key, String(val));
      }
    }
  }

  const targetUrl =
    baseUrl.startsWith("http://") || baseUrl.startsWith("https://")
      ? url.toString()
      : `${url.pathname}${url.search}`;

  const correlationId = generateUuidV4();
  const headers: Record<string, string> = {
    Accept: "application/json",
    "X-Correlation-ID": correlationId,
  };

  if (method === "POST" || method === "PUT" || method === "PATCH") {
    headers["Content-Type"] = "application/json";
    headers["Idempotency-Key"] = options.idempotencyKey ?? generateUuidV4();
  }

  const response = await fetch(targetUrl, {
    method,
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    credentials: "include",
    signal: options.signal,
  });

  if (!response.ok) {
    let parsedError: ApiErrorPayload | null = null;
    try {
      const raw = await response.json();
      const result = ApiErrorSchema.safeParse(raw);
      if (result.success) {
        parsedError = result.data;
      }
    } catch {
      // Ignore non-JSON error body
    }

    throw new PetalsApiError({
      status: response.status,
      code: parsedError?.error.code ?? `HTTP_${response.status}`,
      message:
        parsedError?.error.message ??
        `Request failed with status ${response.status}`,
      correlationId: parsedError?.error.correlation_id ?? correlationId,
      details: parsedError?.error.details,
    });
  }

  if (response.status === 204) {
    return undefined as TOutput;
  }

  const payload = await response.json();
  if (options.schema) {
    return options.schema.parse(payload);
  }
  return payload as TOutput;
}
