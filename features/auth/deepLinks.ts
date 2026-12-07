import * as ExpoLinking from "expo-linking";

export function getDeepLinkRoute(url: string): string {
  const { hostname, path } = ExpoLinking.parse(url);
  // familycareos://invite uses the hostname; familycareos:///invite uses path.
  return [hostname, path]
    .filter((part): part is string => Boolean(part))
    .join("/")
    .split("/")
    .filter(Boolean)
    .join("/");
}

export function getAuthCallbackParams(url: string): {
  accessToken?: string;
  refreshToken?: string;
  code?: string;
} {
  const parsed = ExpoLinking.parse(url);
  const fragmentParams = new URLSearchParams(
    (parsed.fragment ?? "").replace(/^[#?]/, ""),
  );
  const read = (key: string): string | undefined => {
    const value = parsed.queryParams?.[key];
    if (typeof value === "string" && value.length > 0) return value;
    if (Array.isArray(value) && typeof value[0] === "string") return value[0];
    return fragmentParams.get(key) ?? undefined;
  };
  return {
    accessToken: read("access_token"),
    refreshToken: read("refresh_token"),
    code: read("code"),
  };
}
