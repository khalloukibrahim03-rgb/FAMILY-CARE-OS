import { useMemo } from "react";
import { useRouter } from "expo-router";
import { FlatList, StyleSheet, View } from "react-native";

import { useMyFamily, useFamilyMembersQuery } from "@/features/family/hooks";
import { t } from "@/shared/i18n";
import { theme } from "@/shared/theme";
import { useAppTheme } from "@/shared/useAppTheme";
import { Button } from "@/shared/ui/Button";
import { Screen } from "@/shared/ui/Screen";
import { Skeleton } from "@/shared/ui/Skeleton";
import { AppText } from "@/shared/ui/Text";

export default function FamilyScreen() {
  const router = useRouter();
  const { family, isPending: familyPending, isError: familyError, refetch } = useMyFamily();
  const { colors } = useAppTheme();
  const membersQuery = useFamilyMembersQuery(family?.family.id);
  const members = useMemo(() => membersQuery.data ?? [], [membersQuery.data]);

  return (
    <Screen padded={false}>
      <FlatList
        data={members}
        keyExtractor={(item) => item.user_id}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <View style={styles.header}>
            <AppText variant="display">{t("nav.family")}</AppText>
            {family ? <AppText variant="title" color="forest">{family.family.name}</AppText> : null}
            {family && (family.role === "owner" || family.role === "admin") ? (
              <Button title={t("family.inviteMembers")} size="md" variant="secondary" onPress={() => router.push("/invitations")} />
            ) : null}
            <AppText variant="body" color="textSecondary" tKey="family.membersSubtitle" />
          </View>
        }
        ListEmptyComponent={
          familyPending || membersQuery.isPending ? (
            <View style={styles.state}><Skeleton height={72} /><Skeleton height={72} /></View>
          ) : familyError || membersQuery.isError ? (
            <View style={styles.state}>
              <AppText color="danger">{t("common.error")}</AppText>
              <Button title={t("parent.requestsRetry")} variant="secondary" onPress={() => { void refetch(); void membersQuery.refetch(); }} />
            </View>
          ) : (
            <View style={styles.state}><AppText color="textSecondary" tKey="family.membersEmpty" /></View>
          )
        }
        renderItem={({ item }) => (
          <View style={[styles.member, { borderBottomColor: colors.border }]}>
            <View style={[styles.avatar, { backgroundColor: colors.sageSoft }]}><AppText variant="heading" color="forest">{(item.display_name || item.profile?.full_name || "?").slice(0, 1).toUpperCase()}</AppText></View>
            <View style={styles.memberInfo}>
              <AppText variant="bodyStrong">{item.display_name || item.profile?.full_name || item.profile?.email || t("common.loading")}</AppText>
              <AppText variant="caption" color="textSecondary">{item.role}</AppText>
            </View>
          </View>
        )}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: theme.spacing.l, paddingBottom: theme.spacing.xxl },
  header: { gap: theme.spacing.xs, marginBottom: theme.spacing.l },
  state: { gap: theme.spacing.m, paddingTop: theme.spacing.l },
  member: { flexDirection: "row", alignItems: "center", gap: theme.spacing.m, paddingVertical: theme.spacing.m, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.colors.border },
  avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: theme.colors.sageSoft, alignItems: "center", justifyContent: "center" },
  memberInfo: { flex: 1, gap: 2 },
});
