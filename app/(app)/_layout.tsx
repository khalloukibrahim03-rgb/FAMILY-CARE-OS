// Protected area: requires a session and a family.
// Signed-out → sign-in; signed-in without family → onboarding.
import { Redirect, Stack } from "expo-router";

import { useSession } from "@/features/auth/hooks";
import { useMyFamily } from "@/features/family/hooks";
import { t } from "@/shared/i18n";
import { useAppTheme } from "@/shared/useAppTheme";
import { Button } from "@/shared/ui/Button";
import { Screen } from "@/shared/ui/Screen";
import { AppText } from "@/shared/ui/Text";

export default function ProtectedLayout() {
  const { session, initialized } = useSession();
  const { family, isPending, isError, refetch } = useMyFamily();
  const { colors } = useAppTheme();

  if (initialized && !session) return <Redirect href="/sign-in" />;
  if (session && isError && !family) {
    return (
      <Screen>
        <AppText variant="title" color="danger">{t("common.error")}</AppText>
        <AppText variant="body" color="textSecondary">{t("family.membershipLoadError")}</AppText>
        <Button title={t("parent.requestsRetry")} onPress={() => void refetch()} />
      </Screen>
    );
  }
  if (session && !isPending && !family) return <Redirect href="/onboarding/decide" />;
  if (!initialized || (session && isPending)) return null;

  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }} />;
}
