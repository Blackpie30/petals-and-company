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
  "S - 36",
  "M - 38",
  "L - 40",
  "XL - 42",
  "XXL - 44",
  "3XL - 46",
  "4XL - 48",
  "5XL - 50",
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
