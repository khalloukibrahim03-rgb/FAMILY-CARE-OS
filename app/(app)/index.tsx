// Family Dashboard (Phase 4 will fill it; Phase 1-2 prove the shell).
import { ScrollView, StyleSheet, View } from "react-native";
import { router } from "expo-router";

import { useSession } from "@/features/auth/hooks";
import { useMyFamily } from "@/features/family/hooks";
import { t } from "@/shared/i18n";
import { theme } from "@/shared/theme";
import { Button } from "@/shared/ui/Button";
import { Screen } from "@/shared/ui/Screen";
import { Skeleton } from "@/shared/ui/Skeleton";
import { AppText } from "@/shared/ui/Text";

export default function DashboardScreen() {
  const { session } = useSession();
  const { family } = useMyFamily();
  const email = session?.user.email ?? "";

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <AppText variant="display" tKey="dashboard.title" />
        {family ? (
          <AppText variant="title" color="forest">
            {family.family.name}
          </AppText>
        ) : null}
        {email ? (
          <AppText variant="caption" color="textSecondary" tKey="auth.signedInAs" />
        ) : null}
        {email ? <AppText variant="body">{email}</AppText> : null}

        <View style={styles.note}>
          <AppText variant="body" color="textSecondary" tKey="dashboard.phaseNote" />
        </View>

        <AppText variant="heading" tKey="dashboard.recentActivity" />
        <Skeleton height={88} radius={theme.radius.l} />
        <Skeleton height={88} radius={theme.radius.l} />
        <Skeleton height={88} radius={theme.radius.l} />

        <View style={styles.nav}>
          <Button title={t("nav.parent")} variant="secondary" onPress={() => router.push("/parent")} />
          <Button title={t("nav.feedback")} variant="secondary" onPress={() => router.push("/feedback")} />
          <Button title={t("nav.settings")} variant="ghost" onPress={() => router.push("/settings")} />
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: theme.spacing.m,
    paddingBottom: theme.spacing.xxl,
  },
  note: {
    backgroundColor: theme.colors.sageSoft,
    borderRadius: theme.radius.l,
    padding: theme.spacing.m,
  },
  nav: {
    gap: theme.spacing.xs,
    marginTop: theme.spacing.s,
  },
});
