jest.mock("@/services/supabase/client", () => ({
  supabase: { auth: {} },
}));

import { mapAuthError } from "./api";

describe("mapAuthError", () => {
  it("maps invalid credentials", () => {
    expect(mapAuthError({ code: "invalid_credentials" })).toBe("auth.error.invalidCredentials");
    expect(mapAuthError({ message: "Invalid login credentials" })).toBe("auth.error.invalidCredentials");
  });

  it("maps duplicate email responses from Supabase", () => {
    expect(mapAuthError({ code: "user_already_exists" })).toBe("auth.error.emailInUse");
    expect(mapAuthError({ code: "email_exists" })).toBe("auth.error.emailInUse");
    expect(mapAuthError({ message: "User is already registered" })).toBe("auth.error.emailInUse");
  });

  it("maps throttling responses", () => {
    expect(mapAuthError({ code: "over_request_rate_limit" })).toBe("auth.error.rateLimited");
    expect(mapAuthError({ message: "Too many requests" })).toBe("auth.error.rateLimited");
  });

  it("does not expose unknown backend messages", () => {
    expect(mapAuthError({ message: "private backend detail" })).toBe("common.error");
    expect(mapAuthError(null)).toBe("common.error");
  });
});
