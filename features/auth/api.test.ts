jest.mock("@/services/supabase/client", () => ({
  supabase: {
    auth: {
      signInWithPassword: jest.fn().mockResolvedValue({ error: null }),
      signUp: jest.fn().mockResolvedValue({ error: null }),
      resetPasswordForEmail: jest.fn().mockResolvedValue({ error: null }),
    },
  },
}));

import { supabase } from "@/services/supabase/client";
import { mapAuthError, requestPasswordReset, signIn, signUp } from "./api";

const authMock = supabase.auth as unknown as {
  signInWithPassword: jest.Mock;
  signUp: jest.Mock;
  resetPasswordForEmail: jest.Mock;
};

beforeEach(() => {
  jest.clearAllMocks();
});

describe("auth email normalization", () => {
  it("normalizes email consistently before sign-in", async () => {
    await signIn({ email: "  USER@Example.COM ", password: "password" });
    expect(authMock.signInWithPassword).toHaveBeenCalledWith({
      email: "user@example.com",
      password: "password",
    });
  });

  it("normalizes email and full name before sign-up", async () => {
    await signUp({
      fullName: "  Amal Family  ",
      email: "  USER@Example.COM ",
      password: "password-123",
      confirmPassword: "password-123",
    });
    expect(authMock.signUp).toHaveBeenCalledWith({
      email: "user@example.com",
      password: "password-123",
      options: {
        data: { full_name: "Amal Family" },
        emailRedirectTo: "familycareos://auth/callback",
      },
    });
  });

  it("normalizes email and keeps the native reset redirect", async () => {
    await requestPasswordReset({ email: " USER@Example.COM " });
    expect(authMock.resetPasswordForEmail).toHaveBeenCalledWith(
      "user@example.com",
      { redirectTo: "familycareos://reset-password" },
    );
  });
});

describe("mapAuthError", () => {
  it("explains that email confirmation is required", () => {
    expect(mapAuthError({ code: "email_not_confirmed" })).toBe("auth.error.emailNotConfirmed");
    expect(mapAuthError({ message: "Email not confirmed" })).toBe("auth.error.emailNotConfirmed");
  });

  it("maps invalid credentials", () => {
    expect(mapAuthError({ code: "invalid_credentials" })).toBe("auth.error.invalidCredentials");
    expect(mapAuthError({ message: "Invalid login credentials" })).toBe("auth.error.invalidCredentials");
  });

  it("maps duplicate email responses from Supabase", () => {
    expect(mapAuthError({ code: "user_already_exists" })).toBe("auth.error.emailInUse");
    expect(mapAuthError({ code: "email_exists" })).toBe("auth.error.emailInUse");
    expect(mapAuthError({ message: "User is already registered" })).toBe("auth.error.emailInUse");
  });

  it("maps email throttling responses", () => {
    expect(mapAuthError({ code: "over_request_rate_limit" })).toBe("auth.error.rateLimited");
    expect(mapAuthError({ code: "over_email_send_rate_limit" })).toBe("auth.error.rateLimited");
    expect(mapAuthError({ message: "Too many requests" })).toBe("auth.error.rateLimited");
  });

  it("does not expose unknown backend messages", () => {
    expect(mapAuthError({ message: "private backend detail" })).toBe("common.error");
    expect(mapAuthError(null)).toBe("common.error");
  });
});
