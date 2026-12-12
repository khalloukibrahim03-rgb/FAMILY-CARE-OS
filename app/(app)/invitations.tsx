// Family invitation management: create, share, copy, and revoke invitations.
import { useState } from "react";
import { Clipboard, Platform, Pressable, ScrollView, Share, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";

import {
  createInvitation,
  invitationLink,
  mapFamilyError,
  revokeInvitation,
} from "@/features/family/api";
import { useInvalidateFamily, useInvitationsQuery, useMyFamily } from "@/features/family/hooks";
import { inviteSchema, type InviteRole } from "@/features/family/schemas";
import { t, type StringKey } from "@/shared/i18n";
import { theme } from "@/shared/theme";
import { useAppTheme } from "@/shared/useAppTheme";
import { Button } from "@/shared/ui/Button";
import { Input } from "@/shared/ui/Input";
import { Screen } from "@/shared/ui/Screen";
import { AppText } from "@/shared/ui/Text";

const roles: InviteRole[] = ["admin", "parent", "member"];

export default function InvitationsScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const { family, isPending, isError, refetch } = useMyFamily();
  const invitationsQuery = useInvitationsQuery(family?.family.id);
  const invitations = invitationsQuery.data ?? [];
  const invalidateFamily = useInvalidateFamily();
  const isAdmin = family?.role === "owner" || family?.role === "admin";

  const [email, setEmail] = useState("");
  const [role, setRole] = useState<InviteRole>("member");
  const [errorKey, setErrorKey] = useState<StringKey | null>(null);
  const [createdToken, setCreatedToken] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);

  async function submit() {
    setErrorKey(null);
    if (!family) return;
    const parsed = inviteSchema.safeParse({ email, role });
    if (!parsed.success) {
      setErrorKey((parsed.error.issues[0]?.message ?? "auth.error.required") as StringKey);
      return;
    }
    setBusy(true);
    setCopied(false);
    try {
      const token = await createInvitation({
        familyId: family.family.id,
        email: parsed.data.email,
        role: parsed.data.role,
      });
      setCreatedToken(token);
      setEmail("");
      invalidateFamily();
    } catch (error) {
      setErrorKey(mapFamilyError(error) as StringKey);
    } finally {
      setBusy(false);
    }
  }

  async function share() {
    if (!createdToken) return;
    try {
      await Share.share({ message: invitationLink(createdToken) });
    } catch {
      // The native share sheet may be dismissed without sharing.
    }
  }

  async function copyLink() {
    if (!createdToken) return;
    const link = invitationLink(createdToken);
    try {
      if (Platform.OS === "web") {
        if (!navigator.clipboard?.writeText) throw new Error("Clipboard unavailable");
        await navigator.clipboard.writeText(link);
      } else {
        Clipboard.setString(link);
      }
      setCopied(true);
    } catch {
      setErrorKey("common.error");
    }
  }

  async function revoke(id: string) {
    if (revokingId) return;
    setRevokingId(id);
    setErrorKey(null);
    try {
      await revokeInvitation(id);
      invalidateFamily();
    } catch (error) {
      setErrorKey(mapFamilyError(error) as StringKey);
    } finally {
      setRevokingId(null);
    }
  }

  if (isPending) {
    return <Screen><AppText tKey="common.loading" /></Screen>;
  }

  if (isError || !family) {
    return (
      <Screen>
        <AppText variant="title" color="danger" tKey="common.error" />
        <Button title={t("common.retry")} variant="secondary" onPress={() => void refetch()} />
      </Screen>
    );
  }

  if (!isAdmin) {
    return (
      <Screen>
        <Button title={t("common.back")} variant="ghost" onPress={() => router.back()} />
        <AppText variant="title" tKey="family.inviteMembers" />
        <AppText color="textSecondary" tKey="family.error.adminRequired" />
      </Screen>
    );
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <Button title={t("common.back")} variant="ghost" onPress={() => router.back()} />
          <AppText variant="display" tKey="family.inviteMembers" />
          <AppText color="textSecondary" tKey="onboarding.invite.subtitle" />
        </View>

        {createdToken ? (
          <View style={[styles.createdCard, { backgroundColor: colors.sageSoft }]}>
            <AppText variant="bodyStrong" color="success" tKey="onboarding.invite.created" />
            <AppText variant="caption" selectable>{invitationLink(createdToken)}</AppText>
            <View style={styles.actions}>
              <Button title={t("onboarding.invite.share")} onPress={() => void share()} />
              <Button title={copied ? "✓" : t("common.copy")} accessibilityLabel={t("common.copy")} variant="secondary" onPress={() => void copyLink()} />
            </View>
          </View>
        ) : null}

        <Input
          label={t("onboarding.invite.emailLabel")}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          value={email}
          onChangeText={setEmail}
        />

        <AppText variant="bodyStrong" tKey="onboarding.invite.roleLabel" />
        <View style={styles.roleRow}>
          {roles.map((value) => (
            <Pressable
              key={value}
              accessibilityRole="radio"
              accessibilityState={{ selected: role === value }}
              onPress={() => setRole(value)}
              style={[styles.chip, { backgroundColor: role === value ? colors.sageSoft : colors.surface, borderColor: role === value ? colors.primary : colors.border }]}
            >
              <AppText variant="bodyStrong" color={role === value ? "forest" : "textSecondary"}>
                {t(`roles.${value}` as StringKey)}
              </AppText>
            </Pressable>
          ))}
        </View>
        <AppText variant="caption" color="textSecondary">{t(`roles.${role}Description` as StringKey)}</AppText>

        {errorKey ? <AppText color="danger" accessibilityLiveRegion="polite">{t(errorKey)}</AppText> : null}
        <Button title={t("onboarding.invite.send")} onPress={() => void submit()} loading={busy} disabled={busy} />

        <View style={styles.pendingBlock}>
          <AppText variant="heading" tKey="onboarding.invite.pending" />
          {invitationsQuery.isPending ? (
            <AppText color="textSecondary" tKey="common.loading" />
          ) : invitationsQuery.isError ? (
            <View style={styles.pendingInfo}>
              <AppText color="danger" tKey="common.error" />
              <Button title={t("common.retry")} variant="secondary" onPress={() => void invitationsQuery.refetch()} loading={invitationsQuery.isFetching} />
            </View>
          ) : invitations.length === 0 ? (
            <AppText color="textSecondary" tKey="onboarding.invite.noneYet" />
          ) : invitations.map((item) => (
            <View key={item.id} style={[styles.pendingRow, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <View style={styles.pendingInfo}>
                <AppText variant="bodyStrong">{item.email}</AppText>
                <AppText variant="caption" color="textSecondary">
                  {t(`roles.${item.role}` as StringKey)} · {new Date(item.expires_at).toLocaleDateString()}
                </AppText>
              </View>
              <Button
                title={t("onboarding.invite.revoke")}
                variant="danger"
                size="md"
                loading={revokingId === item.id}
                disabled={revokingId !== null}
                onPress={() => void revoke(item.id)}
              />
            </View>
          ))}
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: theme.spacing.m, paddingBottom: theme.spacing.xxl },
  header: { gap: theme.spacing.s, marginBottom: theme.spacing.l },
  createdCard: { borderRadius: theme.radius.l, padding: theme.spacing.m, gap: theme.spacing.s },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: theme.spacing.s },
  roleRow: { flexDirection: "row", flexWrap: "wrap", gap: theme.spacing.s },
  chip: { borderRadius: theme.radius.pill, borderWidth: 1, paddingHorizontal: theme.spacing.m, minHeight: theme.touchTarget.standard, justifyContent: "center" },
  pendingBlock: { marginTop: theme.spacing.l, gap: theme.spacing.s },
  pendingRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderRadius: theme.radius.l, borderWidth: 1, padding: theme.spacing.m, gap: theme.spacing.s },
  pendingInfo: { flex: 1, gap: theme.spacing.xs, marginEnd: theme.spacing.s },
});
