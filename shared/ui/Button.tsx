// Accessible, loading-aware, system-theme-aware button.
import { ActivityIndicator, Pressable, StyleSheet, type ViewStyle } from "react-native";

import { theme } from "@/shared/theme";
import { useAppTheme } from "@/shared/useAppTheme";
import { AppText, type AppTextProps } from "./Text";

type Variant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonProps = {
  title: string; onPress: () => void; variant?: Variant; size?: "md" | "lg" | "parent";
  disabled?: boolean; loading?: boolean; accessibilityLabel?: AppTextProps["accessibilityLabel"];
};

const minHeightFor = (size: ButtonProps["size"]) => size === "parent" ? theme.touchTarget.parent : theme.touchTarget.standard;

export function Button({ title, onPress, variant = "primary", size = "lg", disabled = false, loading = false, accessibilityLabel }: ButtonProps) {
  const { colors } = useAppTheme();
  const variantColors = {
    primary: { bg: colors.forest, fg: colors.white },
    secondary: { bg: colors.sageSoft, fg: colors.forest, border: colors.sage },
    ghost: { bg: "transparent", fg: colors.forest },
    danger: { bg: colors.dangerSoft, fg: colors.danger, border: colors.danger },
  } as const;
  const palette = variantColors[variant];
  const contentStyle: ViewStyle[] = [
    styles.base,
    { minHeight: minHeightFor(size), backgroundColor: palette.bg },
    "border" in palette ? { borderWidth: StyleSheet.hairlineWidth, borderColor: palette.border } : null,
    size === "parent" ? styles.parentPadding : null,
    (disabled || loading) && styles.dimmed,
  ].filter(Boolean) as ViewStyle[];

  return (
    <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      onPress={onPress} disabled={disabled || loading}
      style={({ pressed }) => [contentStyle, pressed && styles.pressed]}>
      {loading ? <ActivityIndicator color={palette.fg} /> :
        <AppText variant={size === "md" ? "bodyStrong" : "title"} style={{ color: palette.fg }}>{title}</AppText>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { borderRadius: theme.radius.m, alignItems: "center", justifyContent: "center", paddingHorizontal: theme.spacing.l, marginVertical: theme.spacing.s },
  parentPadding: { paddingHorizontal: theme.spacing.xl, paddingVertical: theme.spacing.m },
  pressed: { opacity: 0.85 },
  dimmed: { opacity: 0.55 },
});
