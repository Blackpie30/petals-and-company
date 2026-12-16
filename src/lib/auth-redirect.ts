/**
 * Restricts post-login `?next=` redirect targets strictly to safe same-origin relative paths
 * matching `/^\/(?!\/)/` (rejects protocol-relative `//`, full URLs, backslashes, and scripts).
 */
export function sanitizeNextPath(
  raw: string | null | undefined,
  fallback = "/account"
): string {
  if (!raw) return fallback;
  const trimmed = raw.trim();
  if (!/^\/(?!\/)/.test(trimmed) || trimmed.includes("\\")) {
    return fallback;
  }
  return trimmed;
}
