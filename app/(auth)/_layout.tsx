// Auth area: redirects signed-in users to the protected area.
import { Redirect, Stack } from "expo-router";

import { useSession } from "@/features/auth/hooks";
import { theme } from "@/shared/theme";

export default function AuthLayout() {
  const { session, initialized } = useSession();
  if (initialized && session) {
    return <Redirect href="/" />;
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
