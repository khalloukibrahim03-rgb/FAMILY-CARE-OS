import { getLocale, setLocale, t } from "./index";

describe("i18n", () => {
  afterEach(() => setLocale("en"));

  it("returns canonical English strings", () => {
    expect(t("auth.signIn")).toBe("Sign in");
    expect(t("parent.checkIn")).toBe("I'M OK ❤️");
  });

  it("switches locale and uses provided translations", () => {
    setLocale("ar");
    expect(getLocale()).toBe("ar");
    expect(t("parent.checkIn")).toBe("أنا بخير ❤️");
  });

  it("falls back to English for missing keys in a locale", () => {
    setLocale("ar");
    expect(t("auth.signIn")).toBe("Sign in"); // not yet translated
    setLocale("fr");
    expect(t("feedback.title")).toBe("VOTRE VOIX COMPTE ❤️");
    expect(t("nav.settings")).toBe("Settings"); // fallback
  });
});
