// Screen container: safe area + semantic theme + consistent padding.
import { useEffect } from "react";
import { StyleSheet, View, type ViewProps } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { hydrateLocale, useLocale } from "@/shared/i18n";
import { useAppTheme } from "@/shared/useAppTheme";
import { theme } from "@/shared/theme";

export type ScreenProps = ViewProps & { padded?: boolean };

export function Screen({ padded = true, style, ...rest }: ScreenProps) {
  const insets = useSafeAreaInsets();
  const locale = useLocale();
  const { colors } = useAppTheme();
  useEffect(() => { void hydrateLocale(); }, []);
  return (
    <View
      {...rest}
      style={[
        styles.base,
        { backgroundColor: colors.background, paddingTop: insets.top, paddingBottom: insets.bottom, direction: locale === "ar" ? "rtl" : "ltr" },
        padded && styles.padded,
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  base: { flex: 1 },
  padded: { paddingHorizontal: theme.spacing.l },
});
