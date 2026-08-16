// Validates a post-auth "next"/redirect target so it can only point back into
// this app. A naive `value.startsWith("/")` check is NOT enough: protocol-
// relative URLs ("//evil.com") and backslash variants ("/\\evil.com", which
// browsers normalize to "//evil.com") also start with "/" yet navigate off-
// site — a classic open-redirect / phishing vector after login.
//
// Returns the original path when it is a safe internal path, otherwise null so
// callers can fall back to a known-good default.
export function safeInternalPath(
  value: string | null | undefined,
): string | null {
  if (typeof value !== "string" || value.length === 0) return null;
  // Must be an absolute, app-internal path.
  if (!value.startsWith("/")) return null;
  // Reject protocol-relative URLs ("//host" / "/\host").
  if (value.startsWith("//")) return null;
  // Any backslash can be normalized to "/" by the browser → treat as unsafe.
  if (value.includes("\\")) return null;
  return value;
}
