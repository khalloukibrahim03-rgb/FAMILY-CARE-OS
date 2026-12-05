// Protected area: requires a session and a family.
// Signed-out → sign-in; signed-in without family → onboarding.
import { Redirect, Stack } from "expo-router";

import { useSession } from "@/features/auth/hooks";
import { useMyFamily } from "@/features/family/hooks";
import { theme } from "@/shared/theme";

export default function ProtectedLayout() {
  const { session, initialized } = useSession();
  const { family, isPending } = useMyFamily();

  if (initialized && !session) {
    return <Redirect href="/sign-in" />;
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
