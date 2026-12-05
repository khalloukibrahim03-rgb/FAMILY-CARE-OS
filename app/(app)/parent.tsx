// Parent Home (§6): three large, warm actions. Live in Phase 3; the shell
// already demonstrates the target look and accessibility behavior.
import { StyleSheet, View } from "react-native";
import { router } from "expo-router";

import { t } from "@/shared/i18n";
import { theme } from "@/shared/theme";
import { Button } from "@/shared/ui/Button";
import { Screen } from "@/shared/ui/Screen";
import { AppText } from "@/shared/ui/Text";

export default function ParentHomeScreen() {
  return (
    <Screen>
      <View style={styles.header}>
        <AppText variant="display" tKey="parent.title" />
      </View>

      <Button
        title={t("parent.checkIn")}
        size="parent"
        onPress={() => undefined}
        disabled
        accessibilityLabel={t("parent.checkIn")}
      />
      <Button
        title={t("parent.share")}
        size="parent"
        variant="secondary"
        onPress={() => undefined}
        disabled
        accessibilityLabel={t("parent.share")}
      />
      <Button
        title={t("parent.need")}
        size="parent"
        variant="secondary"
        onPress={() => undefined}
        disabled
        accessibilityLabel={t("parent.need")}
      />

      <View style={styles.note}>
        <AppText variant="body" color="textSecondary" tKey="parent.phaseNote" />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    marginTop: theme.spacing.l,
    marginBottom: theme.spacing.xl,
  },
  note: {
    backgroundColor: theme.colors.beige,
    borderRadius: theme.radius.l,
    padding: theme.spacing.m,
    marginTop: theme.spacing.l,
  },
});
