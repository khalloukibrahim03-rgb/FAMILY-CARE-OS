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
  // Expo's ParsedURL type omits the fragment, so read it from the raw URL.
  const hashIndex = url.indexOf("#");
  const fragment = hashIndex >= 0 ? url.slice(hashIndex + 1) : "";
  const fragmentParams = new URLSearchParams(fragment.replace(/^[#?]/, ""));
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
