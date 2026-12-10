function parseDeepLink(url: string): URL | null {
  try {
    const parsed = new URL(url);
    // Only accept links addressed to this app's registered custom scheme.
    if (parsed.protocol !== "familycareos:") return null;
    return parsed;
  } catch {
    return null;
  }
}

export function getDeepLinkRoute(url: string): string {
  const parsed = parseDeepLink(url);
  if (!parsed) return "";
  // familycareos://invite uses the hostname; triple-slash URLs use pathname.
  return [parsed.hostname, parsed.pathname]
    .filter(Boolean)
    .join("/")
    .split("/")
    .filter(Boolean)
    .join("/");
}

export function getAuthLinkRoute(
  url: string,
): "reset-password" | "auth/callback" | null {
  const route = getDeepLinkRoute(url);
  return route === "reset-password" || route === "auth/callback"
    ? route
    : null;
}

export function getDeepLinkQueryParam(url: string, key: string): string | null {
  return parseDeepLink(url)?.searchParams.get(key) ?? null;
}

export function getAuthCallbackParams(url: string): {
  accessToken?: string;
  refreshToken?: string;
  code?: string;
} {
  const parsed = parseDeepLink(url);
  if (!parsed) return {};
  const fragmentParams = new URLSearchParams(parsed.hash.replace(/^#/, ""));
  const read = (key: string): string | undefined =>
    parsed.searchParams.get(key) ?? fragmentParams.get(key) ?? undefined;
  return {
    accessToken: read("access_token"),
    refreshToken: read("refresh_token"),
    code: read("code"),
  };
}
