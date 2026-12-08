import { getAuthCallbackParams, getDeepLinkRoute } from "./deepLinks";

describe("auth deep links", () => {
  it("recognizes custom-scheme host routes", () => {
    expect(getDeepLinkRoute("familycareos://invite?token=abc")).toBe("invite");
    expect(getDeepLinkRoute("familycareos://reset-password")).toBe("reset-password");
  });

  it("recognizes custom-scheme path routes", () => {
    expect(getDeepLinkRoute("familycareos:///auth/callback")).toBe("auth/callback");
  });

  it("reads implicit-flow tokens from the URL fragment", () => {
    expect(getAuthCallbackParams(
      "familycareos://reset-password#access_token=access123&refresh_token=refresh123",
    )).toEqual({ accessToken: "access123", refreshToken: "refresh123" });
  });

  it("reads PKCE authorization codes from the query string", () => {
    expect(getAuthCallbackParams("familycareos://auth/callback?code=one-time-code"))
      .toEqual({ code: "one-time-code" });
  });
  it("rejects links using an unregistered scheme or web origin", () => {
    expect(getDeepLinkRoute("otherscheme://reset-password")).toBe("");
    expect(getDeepLinkRoute("https://example.com/reset-password")).toBe("");
    expect(getAuthCallbackParams(
      "otherscheme://auth/callback#access_token=attacker&refresh_token=attacker",
    )).toEqual({});
    expect(getAuthCallbackParams(
      "https://example.com/auth/callback?code=attacker",
    )).toEqual({});
  });

});
