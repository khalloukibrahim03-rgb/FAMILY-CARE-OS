// Onboarding: requires a session; requires NO family yet.
// Exits automatically once the user has a family or drops their session.
import { Redirect, Stack } from "expo-router";

import { useSession } from "@/features/auth/hooks";
import { useMyFamily } from "@/features/family/hooks";
import { t } from "@/shared/i18n";
import { theme } from "@/shared/theme";
import { Button } from "@/shared/ui/Button";
import { Screen } from "@/shared/ui/Screen";
import { AppText } from "@/shared/ui/Text";

export default function OnboardingLayout() {
  const { session, initialized } = useSession();
  const { family, isPending, isError, refetch } = useMyFamily();

  if (!initialized) return null;
  if (!session) return <Redirect href="/sign-in" />;
  // Never assume "no family" when the membership request itself failed.
  if (isError && !family) {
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
  if (!isPending && family) return <Redirect href="/" />;

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: theme.colors.background },
      }}
    />
  );
}
