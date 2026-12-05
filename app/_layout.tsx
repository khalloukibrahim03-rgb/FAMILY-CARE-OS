import { useEffect } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Stack, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as ExpoLinking from "expo-linking";
import { Linking } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { handleRecoveryUrl } from "@/features/auth/api";
import { SessionProvider } from "@/features/auth/hooks";
import { usePendingInvite } from "@/features/family/pendingInvite";
import { theme } from "@/shared/theme";

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 2, staleTime: 30_000 } },
});

function handleIncomingUrl(url: string, navigate: (path: string) => void): void {
  const { path, queryParams } = ExpoLinking.parse(url);
  const token = queryParams?.token ? String(queryParams.token) : null;

  if ((path === "invite" || path === "/invite") && token) {
    // Stash the invitation, then let onboarding take over (it requires a
    // session first — unauthenticated users land on sign-in automatically).
    usePendingInvite.getState().setToken(token);
    navigate("/onboarding/decide");
    return;
  }
  // Password-recovery links: familycareos://reset-password#tokens...
  void handleRecoveryUrl(url).catch(() => undefined);
}

export default function RootLayout() {
  const router = useRouter();

  useEffect(() => {
    const navigate = (path: string) => {
      try {
        router.replace(path);
      } catch {
        // router not ready yet — decide screen picks up the token later
      }
    };
    const sub = Linking.addEventListener("url", ({ url }) =>
      handleIncomingUrl(url, navigate),
    );
    void Linking.getInitialURL().then((url) => {
      if (url) handleIncomingUrl(url, navigate);
    });
    return () => sub.remove();
  }, [router]);

  return (
    <QueryClientProvider client={queryClient}>
      <SafeAreaProvider>
        <SessionProvider>
          <StatusBar style="dark" />
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: theme.colors.background },
            }}
          >
            <Stack.Screen name="(auth)" />
            <Stack.Screen name="(onboarding)" />
            <Stack.Screen name="(app)" />
          </Stack>
        </SessionProvider>
      </SafeAreaProvider>
    </QueryClientProvider>
  );
}
