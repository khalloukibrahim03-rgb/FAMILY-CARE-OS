// Text input with accessible label, validation and semantic theme colors.
import { StyleSheet, TextInput, View, type TextInputProps } from "react-native";

import { t, type StringKey, useLocale } from "@/shared/i18n";
import { theme } from "@/shared/theme";
import { useAppTheme } from "@/shared/useAppTheme";
import { AppText } from "./Text";

export type InputProps = TextInputProps & { label: string; errorKey?: StringKey | null };

export function Input({ label, errorKey, style, ...rest }: InputProps) {
  const locale = useLocale();
  const { colors } = useAppTheme();
  return (
    <View style={styles.container}>
      <AppText variant="bodyStrong">{label}</AppText>
      <TextInput {...rest} accessibilityLabel={label} placeholderTextColor={colors.textSecondary}
        style={[
          styles.input,
          { writingDirection: locale === "ar" ? "rtl" : "ltr", textAlign: "auto", borderColor: errorKey ? colors.danger : colors.border, backgroundColor: colors.surface, color: colors.text },
          style,
        ]}
      />
      {errorKey ? <AppText variant="caption" color="danger">{t(errorKey)}</AppText> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginVertical: theme.spacing.s },
  input: { minHeight: theme.touchTarget.standard, borderRadius: theme.radius.m, borderWidth: 1, paddingHorizontal: theme.spacing.m, fontSize: theme.typography.body.fontSize, marginTop: theme.spacing.xs },
});
