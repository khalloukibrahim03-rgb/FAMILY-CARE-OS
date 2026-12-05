// Protected area: requires a session once initialized.
import { Redirect, Stack } from "expo-router";

import { useSession } from "@/features/auth/hooks";
import { theme } from "@/shared/theme";

export default function ProtectedLayout() {
  const { session, initialized } = useSession();
  if (initialized && !session) {
    return <Redirect href="/sign-in" />;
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
