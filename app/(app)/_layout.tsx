// Protected area: requires a session and a family.
// Signed-out → sign-in; signed-in without family → onboarding.
import { Redirect, Stack } from "expo-router";

import { useSession } from "@/features/auth/hooks";
import { useMyFamily } from "@/features/family/hooks";
import { t } from "@/shared/i18n";
import { theme } from "@/shared/theme";
import { Button } from "@/shared/ui/Button";
import { Screen } from "@/shared/ui/Screen";
import { AppText } from "@/shared/ui/Text";

export default function ProtectedLayout() {
  const { session, initialized } = useSession();
  const { family, isPending, isError, refetch } = useMyFamily();

  if (initialized && !session) {
    return <Redirect href="/sign-in" />;
  }
  // A failed family lookup is not proof that the user has no family.
  // Keep the user out of onboarding until the lookup succeeds.
  if (session && isError && !family) {
    return (
      <Screen>
        <AppText variant="title" color="danger">{t("common.error")}</AppText>
        <AppText variant="body" color="textSecondary">
          We couldn't verify your family membership. Check your connection and try again.
        </AppText>
        <Button title={t("parent.requestsRetry")} onPress={() => void refetch()} />
      </Screen>
    );
  }
  if (session && !isPending && !family) {
    return <Redirect href="/onboarding/decide" />;
  }
  // While auth state or family resolution is pending, render nothing
  // (prevents flashes and redirect loops).
  if (!initialized || (session && isPending)) {
    return null;
  }
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: theme.colors.background },
      }}
    />
  );
}
