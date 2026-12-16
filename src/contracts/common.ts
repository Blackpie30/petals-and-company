import { z } from "zod";

export const LocaleSchema = z.enum(["en", "hi"]);
export type Locale = z.infer<typeof LocaleSchema>;

export const CurrencyCodeSchema = z.enum([
  "INR",
  "USD",
  "GBP",
  "SGD",
  "AUD",
  "AED",
  "CAD",
]);
export type CurrencyCode = z.infer<typeof CurrencyCodeSchema>;

export const MarketCodeSchema = z.enum([
  "IN",
  "US",
  "GB",
  "SG",
  "AU",
  "AE",
  "CA",
  "RW",
]);
export type MarketCode = z.infer<typeof MarketCodeSchema>;

export const IndianSizeCodeSchema = z.enum([
  "30/XS",
  "32/S",
  "34/M",
  "36/L",
  "38/XL",
  "40/2XL",
  "42/3XL",
  "44/4XL",
  "46/4XL",
  "FREE_SIZE",
]);
export type IndianSizeCode = z.infer<typeof IndianSizeCodeSchema>;

export const StockStatusSchema = z.enum([
  "IN_STOCK",
  "LOW_STOCK",
  "OUT_OF_STOCK",
]);
export type StockStatus = z.infer<typeof StockStatusSchema>;

export const InventoryStreamEventSchema = z.object({
  variant_id: z.uuid(),
  product_id: z.uuid(),
  node_id: z.uuid(),
  available_qty: z.number().int().nonnegative(),
  status: StockStatusSchema,
  version: z.number().int().positive(),
  updated_at: z.iso.datetime(),
});
export type InventoryStreamEvent = z.infer<typeof InventoryStreamEventSchema>;

export const ApiErrorSchema = z.object({
  error: z.object({
    code: z.string().min(1),
    message: z.string().min(1),
    details: z.record(z.string(), z.unknown()).optional(),
    correlation_id: z.string().min(1),
  }),
});
export type ApiErrorPayload = z.infer<typeof ApiErrorSchema>;
