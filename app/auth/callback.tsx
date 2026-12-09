import { useEffect, useState } from "react";
import { ActivityIndicator, View, StyleSheet } from "react-native";
import { router } from "expo-router";

import { useSession } from "@/features/auth/hooks";
import { theme } from "@/shared/theme";
import { Button } from "@/shared/ui/Button";
import { Screen } from "@/shared/ui/Screen";
import { AppText } from "@/shared/ui/Text";

/**
 * Supabase email confirmation links target familycareos://auth/callback.
 * The root layout consumes the incoming URL, exchanges the PKCE code (or
 * installs the token session), and redirects to the app. This route must
 * exist so Expo Router does not render its Unmatched Route screen first.
 */
export default function AuthCallbackScreen() {
  const { session, initialized } = useSession();
  const [timedOut, setTimedOut] = useState(false);

  useEffect(() => {
    if (initialized && session) {
      router.replace("/");
      return;
    }

    const timeout = setTimeout(() => setTimedOut(true), 15000);
    return () => clearTimeout(timeout);
  }, [initialized, session]);

  return (
    <Screen>
      <View style={styles.container}>
        {!timedOut ? (
          <>
            <ActivityIndicator size="large" color={theme.colors.primary} />
            <AppText variant="title">Confirming your email</AppText>
            <AppText variant="body" color="textSecondary">
              Please wait while FAMILY CARE OS completes your sign-in.
            </AppText>
          </>
        ) : (
          <>
            <AppText variant="title">We couldn't finish verification</AppText>
            <AppText variant="body" color="textSecondary">
              This confirmation link may have expired, already been used, or
              could not be processed. Request a new confirmation email and try
              opening its link again.
            </AppText>
            <Button
              title="Return to sign in"
              onPress={() => router.replace("/sign-in")}
            />
          </>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: theme.spacing.l,
  },
});
