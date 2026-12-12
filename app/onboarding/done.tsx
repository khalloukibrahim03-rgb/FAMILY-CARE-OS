// Onboarding Step 8 (§4): feature tour, then into the family home.
import { StyleSheet, View } from "react-native";
import { router } from "expo-router";

import { t } from "@/shared/i18n";
import { usePendingInvite } from "@/features/family/pendingInvite";
import { theme } from "@/shared/theme";
import { useAppTheme } from "@/shared/useAppTheme";
import { Button } from "@/shared/ui/Button";
import { OnboardingProgress } from "@/shared/ui/OnboardingProgress";
import { Screen } from "@/shared/ui/Screen";
import { AppText } from "@/shared/ui/Text";

const STEP = 8;
const TOTAL = 8;

const FEATURES = [
  "onboarding.done.feature.council",
  "onboarding.done.feature.parent",
  "onboarding.done.feature.dashboard",
  "onboarding.done.feature.tasks",
  "onboarding.done.feature.medications",
  "onboarding.done.feature.appointments",
  "onboarding.done.feature.memories",
  "onboarding.done.feature.feedback",
] as const;

export default function DoneScreen() {
  const { colors } = useAppTheme();
  const setPendingToken = usePendingInvite((state) => state.setToken);
  const setOnboardingActive = usePendingInvite((state) => state.setOnboardingActive);
  return (
    <Screen>
      <OnboardingProgress step={STEP} total={TOTAL} labelKey="onboarding.done.title" />
      <View style={styles.header}>
        <AppText variant="display" tKey="onboarding.done.title" />
        <AppText variant="body" color="textSecondary" tKey="onboarding.done.subtitle" />
      </View>

      {FEATURES.map((key) => (
        <View key={key} style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <AppText variant="body" tKey={key} />
        </View>
      ))}

      <Button
        title={t("onboarding.done.enter")}
        onPress={async () => {
          await setPendingToken(null);
          setOnboardingActive(false);
          router.replace("/");
        }}
        accessibilityLabel={t("onboarding.done.enter")}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: theme.spacing.s,
    marginBottom: theme.spacing.l,
  },
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.m,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing.m,
    marginVertical: theme.spacing.xs,
  },
});
