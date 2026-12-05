// "YOUR VOICE MATTERS ❤️" (§14): entry point lives in main navigation from
// Phase 1; submission forms ship in Phase 8.
import { StyleSheet, View } from "react-native";

import { t } from "@/shared/i18n";
import { theme } from "@/shared/theme";
import { Screen } from "@/shared/ui/Screen";
import { AppText } from "@/shared/ui/Text";

const items = [
  "feedback.general",
  "feedback.feature",
  "feedback.bug",
  "feedback.rating",
  "feedback.anonymous",
] as const;

export default function FeedbackScreen() {
  return (
    <Screen>
      <AppText variant="display" tKey="feedback.title" />
      <AppText variant="body" color="textSecondary" tKey="feedback.subtitle" />

      {items.map((key) => (
        <View key={key} style={styles.card}>
          <AppText variant="bodyStrong" tKey={key} />
        </View>
      ))}

      <View style={styles.note}>
        <AppText variant="caption" color="textSecondary" tKey="feedback.phaseNote" />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.l,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing.m,
  },
  note: {
    backgroundColor: theme.colors.sageSoft,
    borderRadius: theme.radius.l,
    padding: theme.spacing.m,
    marginTop: theme.spacing.s,
  },
});
