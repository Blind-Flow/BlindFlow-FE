// =============================================================================
// Client portal absolute URLs (email deep links, CTA, assets)
// =============================================================================

export function getClientPortalBaseUrl(): string {
  const raw = process.env.NEXT_PUBLIC_CLIENT_PORTAL_URL?.trim();
  if (!raw) {
    throw new Error("NEXT_PUBLIC_CLIENT_PORTAL_URL is not set");
  }
  return raw.replace(/\/$/, "");
}

/** Logo and static assets are served from site root, not under `/client`. */
export function getSiteOriginFromClientPortal(): string {
  const portal = getClientPortalBaseUrl();
  if (portal.endsWith("/client")) {
    const origin = portal.slice(0, -"/client".length);
    return origin || portal;
  }
  return portal;
}

export function clientPortalHomeUrl(): string {
  return getClientPortalBaseUrl();
}

export function clientPortalJobUrl(jobId: number): string {
  return `${getClientPortalBaseUrl()}/jobs/${jobId}`;
}

export function companyLogoAbsoluteUrl(): string {
  return `${getSiteOriginFromClientPortal()}/company-logo.png`;
}

/** Post-login redirect — only in-app `/client/…` paths. */
export function parseSafeClientReturnUrl(
  value: string | null | undefined
): string | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  if (!trimmed.startsWith("/client/")) return null;
  if (trimmed.startsWith("//") || trimmed.includes("://")) return null;
  return trimmed;
}
