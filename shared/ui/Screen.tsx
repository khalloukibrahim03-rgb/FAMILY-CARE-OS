// Screen container: safe area + consistent background and padding.
import { StyleSheet, View, type ViewProps } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { theme } from "@/shared/theme";

export type ScreenProps = ViewProps & {
  padded?: boolean;
};

export function Screen({ padded = true, style, ...rest }: ScreenProps) {
  const insets = useSafeAreaInsets();
  return (
    <View
      {...rest}
      style={[
        styles.base,
        { paddingTop: insets.top, paddingBottom: insets.bottom },
        padded && styles.padded,
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  base: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  padded: {
    paddingHorizontal: theme.spacing.l,
  },
});
