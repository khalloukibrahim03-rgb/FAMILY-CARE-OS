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

async function handleIncomingUrl(
  url: string,
  navigate: (path: string) => void,
): Promise<void> {
  const parsed = ExpoLinking.parse(url);
  // Custom-scheme URLs such as familycareos://invite put the route in
  // hostname; triple-slash URLs put it in path. Normalize both forms.
  const route = [parsed.hostname, parsed.path]
    .filter(Boolean)
    .join("/")
    .replace(/^\\/+|\\/+$/g, "");
  const tokenValue = parsed.queryParams?.token;
  const token = typeof tokenValue === "string" ? tokenValue : null;

  if (route === "invite" && token) {
    usePendingInvite.getState().setToken(token);
    navigate("/onboarding/decide");
    return;
  }

  if (route === "reset-password" || route === "auth/callback") {
    try {
      const handled = await handleRecoveryUrl(url);
      if (handled) {
        navigate(route === "reset-password" ? "/reset-password" : "/");
      }
    } catch {
      // Invalid, expired, or already-used auth links must not create a session.
    }
  }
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
