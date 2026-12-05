// Account settings: session info + working sign-out; deletion ships with
// onboarding (Phase 2) via the delete-account Edge Function.
import { StyleSheet, View } from "react-native";
import { router } from "expo-router";
import { useState } from "react";

import { useSession } from "@/features/auth/hooks";
import { t } from "@/shared/i18n";
import { theme } from "@/shared/theme";
import { Button } from "@/shared/ui/Button";
import { Screen } from "@/shared/ui/Screen";
import { AppText } from "@/shared/ui/Text";

export default function SettingsScreen() {
  const { session, signOut } = useSession();
  const [signingOut, setSigningOut] = useState(false);

  async function doSignOut() {
    setSigningOut(true);
    try {
      await signOut();
      router.replace("/sign-in");
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <Screen>
      <AppText variant="display" tKey="settings.title" />

      <View style={styles.card}>
        <AppText variant="heading" tKey="settings.account" />
        <AppText variant="caption" color="textSecondary" tKey="auth.signedInAs" />
        <AppText variant="bodyStrong">{session?.user.email ?? ""}</AppText>
      </View>

      <View style={styles.card}>
        <AppText variant="heading" tKey="settings.language" />
        <AppText variant="body" color="textSecondary">
          English · العربية · Français (coming soon)
        </AppText>
      </View>

      <Button
        title={t("auth.signOut")}
        variant="ghost"
        onPress={doSignOut}
        loading={signingOut}
        accessibilityLabel={t("auth.signOut")}
      />

      <View style={styles.note}>
        <AppText variant="bodyStrong" tKey="settings.deleteAccount" />
        <AppText variant="caption" color="textSecondary" tKey="settings.deleteAccountNote" />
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
    gap: theme.spacing.xs,
    marginVertical: theme.spacing.s,
  },
  note: {
    backgroundColor: theme.colors.beige,
    borderRadius: theme.radius.l,
    padding: theme.spacing.m,
    marginTop: theme.spacing.s,
    gap: theme.spacing.xs,
  },
});
