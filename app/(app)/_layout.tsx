// Authenticated family area. Primary destinations use a persistent bottom bar;
// all existing detail and secondary routes remain reachable as stack destinations.
import { Tabs } from "expo-router";
import { useAppTheme } from "@/shared/useAppTheme";
import { theme } from "@/shared/theme";
import { t } from "@/shared/i18n";

const hiddenScreens = [
  "parent", "council", "council/new-post", "calendar", "calendar-new",
  "appointments", "appointments-new", "medications", "medications-new",
  "notifications", "settings", "feedback", "tasks/new", "memories/new",
] as const;

export default function ProtectedLayout() {
  const { colors } = useAppTheme();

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
        <Tabs.Screen key={name} name={name as never} options={{ href: null }} />
      ))}
    </Tabs>
  );
}
