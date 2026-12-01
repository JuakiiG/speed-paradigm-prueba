// Decides whether a state-changing request was sent from this site, as a CSRF guard for POST /salir.
// Like Next does for Server Actions (node_modules/next/dist/docs/01-app/02-guides/data-security.md), Origin is
// compared with the host the request was addressed to (X-Forwarded-Host behind a proxy, else Host).
// Without Origin, Sec-Fetch-Site decides. With neither header the request is refused: browsers send Origin on a
// form POST, so a request without either one is not a browser form from this site.
export function isSameSiteRequest(headers: Headers): boolean {
  const origin = headers.get("origin");
  if (origin !== null) {
    const host = headers.get("x-forwarded-host") ?? headers.get("host");
    return host !== null && originHost(origin) === host;
  }
  return headers.get("sec-fetch-site") === "same-origin";
}

// "null" (sandboxed or opaque origins) and malformed values have no host, so they never match.
function originHost(origin: string): string | null {
  try {
    return new URL(origin).host;
  } catch {
    return null;
  }
}
