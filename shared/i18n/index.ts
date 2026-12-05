import { arStrings } from "./ar";
import { frStrings } from "./fr";
import { en, type Dictionary, type StringKey } from "./en";

export type { Dictionary, StringKey };
export type Locale = "en" | "ar" | "fr";

const dictionaries: Record<Locale, Partial<Dictionary>> = {
  en,
  ar: arStrings,
  fr: frStrings,
};

let currentLocale: Locale = "en";

export function setLocale(locale: Locale): void {
  currentLocale = locale;
}

export function getLocale(): Locale {
  return currentLocale;
}

// Missing keys fall back to English (canonical), so screens never blank out.
export function t(key: StringKey): string {
  return dictionaries[currentLocale]?.[key] ?? en[key];
}
