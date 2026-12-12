// Protected family area: preserve auth and membership checks before rendering navigation.
import { Redirect, Tabs } from "expo-router";

import { useSession } from "@/features/auth/hooks";
import { useMyFamily } from "@/features/family/hooks";
import { t, useLocale } from "@/shared/i18n";
import { useAppTheme } from "@/shared/useAppTheme";
import { Button } from "@/shared/ui/Button";
import { Screen } from "@/shared/ui/Screen";
import { AppText } from "@/shared/ui/Text";

// Keep every existing route addressable; only the five primary destinations
// appear in the persistent bottom navigation.
const hiddenScreens = [
  "parent",
  "invitations",
  "council",
  "council/new-post",
  "calendar",
  "calendar-new",
  "appointments",
  "appointments-new",
  "medications",
  "medications-new",
  "notifications",
  "settings",
  "feedback",
  "tasks/new",
  "memories-new",
] as const;

const hideTabBarScreens = new Set([
  "tasks/new",
  "council/new-post",
  "appointments-new",
  "calendar-new",
  "medications-new",
  "memories-new",
]);

export default function ProtectedLayout() {
  useLocale();
  const { session, initialized } = useSession();
  const { family, isPending, isError, refetch } = useMyFamily();
  const { colors } = useAppTheme();

  if (initialized && !session) {
    return <Redirect href="/sign-in" />;
  }

  // A failed family lookup is not proof that the user has no family.
  if (session && isError && !family) {
    return (
      <Screen>
        <AppText variant="title" color="danger">{t("common.error")}</AppText>
        <AppText variant="body" color="textSecondary">
          {t("family.membershipLoadError")}
        </AppText>
        <Button title={t("parent.requestsRetry")} onPress={() => void refetch()} />
      </Screen>
    );
  }

  if (session && !isPending && !family) {
    return <Redirect href="/onboarding/decide" />;
  }

  // Prevent protected screens flashing before auth and family resolution.
  if (!initialized || (session && isPending)) {
    return null;
  }

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: colors.background },
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          borderTopWidth: 1,
          height: 68,
          paddingTop: 8,
          paddingBottom: 8,
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: "600" },
      }}
    >
      <Tabs.Screen name="index" options={{ title: t("nav.dashboard"), tabBarLabel: t("nav.dashboard") }} />
      <Tabs.Screen name="family" options={{ title: t("nav.family"), tabBarLabel: t("nav.family") }} />
      <Tabs.Screen name="tasks" options={{ title: t("nav.tasks"), tabBarLabel: t("nav.tasks") }} />
      <Tabs.Screen name="memories" options={{ title: t("nav.memories"), tabBarLabel: t("nav.memories") }} />
      <Tabs.Screen name="more" options={{ title: t("nav.more"), tabBarLabel: t("nav.more") }} />
      {hiddenScreens.map((name) => (
        <Tabs.Screen key={name} name={name as never} options={{ href: null, tabBarStyle: hideTabBarScreens.has(name) ? { display: "none" } : undefined }} />
      ))}
    </Tabs>
  );
}
