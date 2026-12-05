import { useEffect } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { Linking } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { handleRecoveryUrl } from "@/features/auth/api";
import { SessionProvider } from "@/features/auth/hooks";
import { theme } from "@/shared/theme";

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 2, staleTime: 30_000 } },
});

export default function RootLayout() {
  // Password-recovery deep links: familycareos://reset-password#tokens...
  useEffect(() => {
    const sub = Linking.addEventListener("url", ({ url }) => {
      void handleRecoveryUrl(url).catch(() => undefined);
    });
    void Linking.getInitialURL().then((url) => {
      if (url) void handleRecoveryUrl(url).catch(() => undefined);
    });
    return () => sub.remove();
  }, []);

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
            <Stack.Screen name="(app)" />
          </Stack>
        </SessionProvider>
      </SafeAreaProvider>
    </QueryClientProvider>
  );
}
