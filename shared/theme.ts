// Design tokens (spec §19): warm, minimal, elegant, human, accessible.
// The ONLY source of colors/spacing/typography — screens use these tokens.

export const theme = {
  colors: {
    background: "#FAF6F0", // warm off-white
    surface: "#FFFFFF",
    surfaceMuted: "#F3EDE3", // subtle beige
    border: "#E7DED0",
    text: "#253226", // deep green-tinted charcoal
    textSecondary: "#5F6D61",
    forest: "#2F5D46", // primary actions
    forestDark: "#24493A",
    sage: "#A9C6B4", // soft accent
    sageSoft: "#E7F0E9",
    beige: "#EFE7D9",
    danger: "#B5563F",
    dangerSoft: "#F6E7E2",
    warning: "#C0913D",
    success: "#4E7A5A",
    skeletonBase: "#EAE3D6",
    white: "#FFFFFF",
  },
  spacing: {
    xs: 4,
    s: 8,
    m: 16,
    l: 24,
    xl: 32,
    xxl: 48,
  },
  radius: {
    s: 8,
    m: 12,
    l: 20,
    pill: 999,
  },
  typography: {
    display: { fontSize: 34, lineHeight: 42, fontWeight: "700" as const },
    title: { fontSize: 24, lineHeight: 32, fontWeight: "700" as const },
    heading: { fontSize: 20, lineHeight: 28, fontWeight: "600" as const },
    body: { fontSize: 16, lineHeight: 24, fontWeight: "400" as const },
    bodyStrong: { fontSize: 16, lineHeight: 24, fontWeight: "600" as const },
    caption: { fontSize: 13, lineHeight: 18, fontWeight: "400" as const },
  },
  // Parent experience (§6): larger type and much larger touch targets.
  parentScale: 1.25,
  touchTarget: {
    standard: 48,
    parent: 64,
  },
} as const;

export type Theme = typeof theme;
