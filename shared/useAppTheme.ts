import { useColorScheme } from "react-native";

import { colorSchemes } from "@/shared/design-system";
import { useLocale } from "@/shared/i18n";

/**
 * Shared semantic palette. Follows the operating-system appearance setting.
 * Explicit in-app preference can be layered on later through the existing
 * settings store without changing consumers of this hook.
 */
export function useAppTheme() {
  // Keep screens that format labels with t() in sync when the locale changes.
  useLocale();
  const systemScheme = useColorScheme();
  const scheme = systemScheme === "dark" ? "dark" : "light";
  const palette = colorSchemes[scheme];

  return {
    scheme,
    isDark: scheme === "dark",
    colors: {
      background: palette.background,
      surface: palette.surface,
      surfaceMuted: palette.surfaceMuted,
      border: palette.border,
      text: palette.text,
      textSecondary: palette.textSecondary,
      forest: palette.primary,
      forestDark: scheme === "dark" ? palette.primary : "#1B4534",
      sage: palette.primary,
      sageSoft: palette.primarySoft,
      beige: palette.surfaceMuted,
      danger: palette.danger,
      dangerSoft: palette.dangerSoft,
      warning: palette.warning,
      success: palette.success,
      skeletonBase: palette.surfaceMuted,
      white: palette.onPrimary,
      primary: palette.primary,
      onPrimary: palette.onPrimary,
      accent: palette.accent,
    },
  } as const;
}
