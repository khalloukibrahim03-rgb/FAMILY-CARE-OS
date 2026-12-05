// Primary button: accessible, loading-aware, parent-sizeable (§6).
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  type ViewStyle,
} from "react-native";

import { theme } from "@/shared/theme";
import { AppText, type AppTextProps } from "./Text";

type Variant = "primary" | "secondary" | "ghost" | "danger";

export type ButtonProps = {
  title: string;
  onPress: () => void;
  variant?: Variant;
  size?: "md" | "lg" | "parent";
  disabled?: boolean;
  loading?: boolean;
  accessibilityLabel?: AppTextProps["accessibilityLabel"];
};

const variantColors: Record<Variant, { bg: string; fg: string; border?: string }> = {
  primary: { bg: theme.colors.forest, fg: theme.colors.white },
  secondary: { bg: theme.colors.sageSoft, fg: theme.colors.forest, border: theme.colors.sage },
  ghost: { bg: "transparent", fg: theme.colors.forest },
  danger: { bg: theme.colors.dangerSoft, fg: theme.colors.danger, border: theme.colors.danger },
};

const minHeightFor = (size: ButtonProps["size"]) =>
  size === "parent"
    ? theme.touchTarget.parent
    : size === "lg"
      ? theme.touchTarget.standard
      : theme.touchTarget.standard;

export function Button({
  title,
  onPress,
  variant = "primary",
  size = "lg",
  disabled = false,
  loading = false,
  accessibilityLabel,
}: ButtonProps) {
  const colors = variantColors[variant];
  const contentStyle: ViewStyle[] = [
    styles.base,
    { minHeight: minHeightFor(size), backgroundColor: colors.bg },
    colors.border ? { borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border } : null,
    size === "parent" ? styles.parentPadding : null,
    (disabled || loading) && styles.dimmed,
  ].filter(Boolean) as ViewStyle[];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [contentStyle, pressed && styles.pressed]}
    >
      {loading ? (
        <ActivityIndicator color={colors.fg} />
      ) : (
        <AppText variant={size === "md" ? "bodyStrong" : "title"} style={{ color: colors.fg }}>
          {title}
        </AppText>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: theme.radius.m,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: theme.spacing.l,
    marginVertical: theme.spacing.s,
  },
  parentPadding: {
    paddingHorizontal: theme.spacing.xl,
    paddingVertical: theme.spacing.m,
  },
  pressed: {
    opacity: 0.85,
  },
  dimmed: {
    opacity: 0.55,
  },
});
