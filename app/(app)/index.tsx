// Family Dashboard — Phase 3: live today-status cards (check-ins, help
// requests gated by per-member permissions) + navigation. Phase 4 makes
// this the full coordination hub.
import { ScrollView, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";

import { useSession } from "@/features/auth/hooks";
import { useMyFamily } from "@/features/family/hooks";
import {
  useFamilyCheckinsToday,
  useOpenRequests,
  useTodayCheckin,
} from "@/features/care/hooks";
import { t } from "@/shared/i18n";
import { theme } from "@/shared/theme";
import { Button } from "@/shared/ui/Button";
import { Screen } from "@/shared/ui/Screen";
import { AppText } from "@/shared/ui/Text";
import { clockTime } from "@/shared/utils/time";

export default function DashboardScreen() {
  const router = useRouter();
  const { session } = useSession();
  const { family } = useMyFamily();
  const familyId = family?.family.id;
  const uid = session?.user.id;

  const canSeeCheckins = family?.permissions.viewCheckins ?? false;
  const canSeeRequests = family?.permissions.viewRequests ?? false;

  const { checkin: myCheckin } = useTodayCheckin(familyId, uid);
  const familyCheckins = useFamilyCheckinsToday(
    canSeeCheckins && familyId ? familyId : undefined,
  );
  const requests = useOpenRequests(
    canSeeRequests && familyId ? familyId : undefined,
  );
  const openCount = requests.filter((r) => r.status === "open").length;

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <AppText variant="display" tKey="dashboard.title" />
        {family ? (
          <AppText variant="title" color="forest">
            {family.family.name}
          </AppText>
        ) : null}
        {session?.user.email ? (
          <AppText variant="caption" color="textSecondary" tKey="auth.signedInAs" />
        ) : null}
        {session?.user.email ? (
          <AppText variant="body">{session.user.email}</AppText>
        ) : null}

        <View style={styles.card}>
          <AppText variant="heading" tKey="dashboard.today" />
          <AppText variant="bodyStrong" color={myCheckin ? "success" : "warning"}>
            {myCheckin
              ? `${t("dashboard.checkinDone")} (${clockTime(myCheckin.checkedInAt)})`
              : t("dashboard.checkinWaiting")}
          </AppText>
          {canSeeCheckins ? (
            <AppText variant="body" color="textSecondary">
              {`${familyCheckins.length} ${t("dashboard.familyCheckins")}`}
            </AppText>
          ) : null}
        </View>

        {canSeeRequests && openCount > 0 ? (
          <View style={styles.card}>
            <AppText variant="heading" tKey="dashboard.openRequests" />
            <AppText variant="bodyStrong" color="warning">
              {String(openCount)}
            </AppText>
          </View>
        ) : null}

        <View style={styles.nav}>
          <Button
            title={t("nav.council")}
            onPress={() => router.push("/council")}
          />
          <Button
            title={t("nav.parent")}
            variant="secondary"
            onPress={() => router.push("/parent")}
          />
          <Button
            title={t("nav.feedback")}
            variant="secondary"
            onPress={() => router.push("/feedback")}
          />
          <Button
            title={t("nav.settings")}
            variant="ghost"
            onPress={() => router.push("/settings")}
          />
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: theme.spacing.m,
    paddingBottom: theme.spacing.xxl,
  },
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.l,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing.m,
    gap: theme.spacing.s,
  },
  nav: {
    gap: theme.spacing.xs,
    marginTop: theme.spacing.s,
  },
});
