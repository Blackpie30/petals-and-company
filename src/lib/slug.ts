/**
 * Produces a clean, URL-safe kebab-case slug matching storefront `/p/[slug]` routes.
 */
export function normalizeProductSlug(
  raw: string,
  fallback = "custom-product"
): string {
  const cleaned = raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return cleaned || fallback;
}
