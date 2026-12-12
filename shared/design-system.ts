/**
 * FamilyCare premium design system.
 * Single source of truth for brand tokens in light and dark appearances.
 * Keep legacy shared/theme.ts stable while screens migrate incrementally.
 */
export const brand = {
  forest: "#245743",
  sage: "#DCE9DF",
  ivory: "#F8F6EF",
  charcoal: "#26352D",
  terracotta: "#C47C61",
} as const;

export const colorSchemes = {
  light: {
    background: "#F8F6EF",
    surface: "#FFFFFF",
    surfaceElevated: "#FFFFFF",
    surfaceMuted: "#EEF2EC",
    text: "#26352D",
    textSecondary: "#718078",
    border: "#E3E9E2",
    primary: "#245743",
    onPrimary: "#FFFFFF",
    primarySoft: "#DCE9DF",
    accent: "#C47C61",
    success: "#347653",
    successSoft: "#E6F1E9",
    warning: "#9A6B20",
    warningSoft: "#F8F0DF",
    danger: "#B64B43",
    dangerSoft: "#F8E9E7",
    disabled: "#AAB4AC",
    overlay: "rgba(22, 35, 27, 0.42)",
  },
  dark: {
    background: "#121B17",
    surface: "#1D2923",
    surfaceElevated: "#26352D",
    surfaceMuted: "#26352D",
    text: "#F1F5F1",
    textSecondary: "#B0BDB4",
    border: "#394A40",
    primary: "#8DBBA0",
    onPrimary: "#14251B",
    primarySoft: "#294637",
    accent: "#D99A7E",
    success: "#8CC6A0",
    successSoft: "#263F31",
    warning: "#E2BD70",
    warningSoft: "#443A26",
    danger: "#F09A91",
    dangerSoft: "#482B2A",
    disabled: "#647168",
    overlay: "rgba(0, 0, 0, 0.62)",
  },
} as const;

export type ColorSchemeName = keyof typeof colorSchemes;
export type AppColors = typeof colorSchemes.light;

export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
  xxxl: 64,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 18,
  xl: 24,
  pill: 999,
} as const;

export const typography = {
  display: { fontSize: 32, lineHeight: 40, fontWeight: "700" as const },
  title: { fontSize: 26, lineHeight: 34, fontWeight: "700" as const },
  heading: { fontSize: 20, lineHeight: 28, fontWeight: "600" as const },
  subheading: { fontSize: 17, lineHeight: 24, fontWeight: "600" as const },
  body: { fontSize: 16, lineHeight: 24, fontWeight: "400" as const },
  bodyStrong: { fontSize: 16, lineHeight: 24, fontWeight: "600" as const },
  caption: { fontSize: 13, lineHeight: 18, fontWeight: "400" as const },
  micro: { fontSize: 11, lineHeight: 16, fontWeight: "500" as const },
} as const;

export const componentMetrics = {
  controlHeight: 52,
  minimumTouchTarget: 48,
  largeTouchTarget: 56,
  screenHorizontalPadding: spacing.md,
  cardPadding: spacing.md,
  bottomBarHeight: 68,
} as const;

export function getColorScheme(name: ColorSchemeName): AppColors {
  return colorSchemes[name] as AppColors;
}
