// Onboarding: requires a session; requires NO family yet.
// Exits automatically once the user has a family or drops their session.
import { Redirect, Stack } from "expo-router";

import { useSession } from "@/features/auth/hooks";
import { useMyFamily } from "@/features/family/hooks";
import { theme } from "@/shared/theme";

export default function OnboardingLayout() {
  const { session, initialized } = useSession();
  const { family, isPending } = useMyFamily();

  if (!initialized) return null;
  if (!session) return <Redirect href="/sign-in" />;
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
