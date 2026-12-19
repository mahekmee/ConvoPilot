const DEFAULT_REDIRECT = "/dashboard";

/**
 * Only same-origin, path-relative redirects are allowed after sign-in. This blocks
 * open-redirect payloads such as `//evil.example` or `/\evil.example`.
 */
export function safeNextPath(
  value: unknown,
  fallback: string = DEFAULT_REDIRECT,
): string {
  if (typeof value !== "string") {
    return fallback;
  }

  const candidate = value.trim();
  if (candidate.length === 0 || candidate.length > 512) {
    return fallback;
  }
  if (!candidate.startsWith("/")) {
    return fallback;
  }
  if (candidate.startsWith("//") || candidate.startsWith("/\\")) {
    return fallback;
  }
  if (candidate.includes("\\") || /[\u0000-\u001f]/.test(candidate)) {
    return fallback;
  }

  return candidate;
}
