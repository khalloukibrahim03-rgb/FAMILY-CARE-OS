import { useState } from "react";
import { Redirect } from "expo-router";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";

import { useSession } from "@/features/auth/hooks";
import { useAdminOverview, useRefreshAdminOverview } from "@/features/admin/hooks";
import { saveBugReportAdminNote, saveFeatureRequestAdminNote, setBugReportStatus, setFeatureRequestStatus } from "@/features/admin/api";
import type { Enums } from "@/services/supabase/database.types";
import { t, type StringKey } from "@/shared/i18n";
import { theme } from "@/shared/theme";
import { useAppTheme } from "@/shared/useAppTheme";
import { Button } from "@/shared/ui/Button";
import { Input } from "@/shared/ui/Input";
import { Screen } from "@/shared/ui/Screen";
import { AppText } from "@/shared/ui/Text";

type AdminTab = "feedback" | "features" | "bugs" | "ratings";

const tabs: AdminTab[] = ["feedback", "features", "bugs", "ratings"];

const featureNextStatus: Partial<Record<Enums<"feedback_status">, Enums<"feedback_status">>> = {
  received: "under_review",
  under_review: "planned",
  planned: "in_development",
  in_development: "completed",
};

function dateLabel(value: string): string {
  return new Date(value).toLocaleDateString();
}

export default function AdminScreen() {
  const { colors } = useAppTheme();
  const { session, initialized } = useSession();
  const overview = useAdminOverview(!!session);
  const refresh = useRefreshAdminOverview();
  const [tab, setTab] = useState<AdminTab>("feedback");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState(false);
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});

  if (initialized && !session) return <Redirect href="/sign-in" />;

  async function updateFeature(id: string, status: Enums<"feedback_status">) {
    setBusyId(id);
    setActionError(false);
    try {
      await setFeatureRequestStatus({ id, status });
      refresh();
    } catch {
      setActionError(true);
    } finally {
      setBusyId(null);
    }
  }

  async function updateBug(id: string, status: "under_review" | "fixed" | "wont_fix") {
    setBusyId(id);
    setActionError(false);
    try {
      await setBugReportStatus({ id, status });
      refresh();
    } catch {
      setActionError(true);
    } finally {
      setBusyId(null);
    }
  }

  async function saveNote(id: string, kind: "feature" | "bug", currentNote: string | null) {
    setBusyId(id);
    setActionError(false);
    try {
      const note = noteDrafts[id] ?? currentNote ?? "";
      if (kind === "feature") {
        await saveFeatureRequestAdminNote({ id, note });
      } else {
        await saveBugReportAdminNote({ id, note });
      }
      refresh();
    } catch {
      setActionError(true);
    } finally {
      setBusyId(null);
    }
  }

  if (!initialized || overview.isPending) {
    return (
      <Screen style={styles.center}>
        <AppText tKey="common.loading" />
      </Screen>
    );
  }

  if (overview.isError) {
    return (
      <Screen style={styles.page}>
        <AppText variant="display" tKey="admin.title" />
        <AppText color="danger" tKey="admin.loadError" />
        <Button title={t("admin.retry")} onPress={() => void overview.refetch()} />
      </Screen>
    );
  }

  if (!overview.data?.isAdmin) {
    return (
      <Screen style={styles.page}>
        <AppText variant="display" tKey="admin.title" />
        <AppText color="danger" tKey="admin.denied" />
      </Screen>
    );
  }

  const data = overview.data;

  return (
    <Screen style={styles.page}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <AppText variant="display" tKey="admin.title" />
          <AppText color="textSecondary" tKey="admin.subtitle" />
          <Button title={t("admin.refresh")} variant="secondary" onPress={() => void overview.refetch()} />
        </View>

        <View style={styles.metrics}>
          <Metric label="admin.metricUsers" value={data.metrics.total_users} />
          <Metric label="admin.metricFamilies" value={data.metrics.total_families} />
          <Metric label="admin.metricActiveSubscriptions" value={data.metrics.active_subscriptions} />
          <Metric label="admin.metricPaidSubscriptions" value={data.metrics.paid_subscriptions} />
          <Metric label="admin.metricFeedback" value={data.feedback.length} />
          <Metric label="admin.metricFeatures" value={data.featureRequests.length} />
          <Metric label="admin.metricBugs" value={data.bugReports.length} />
          <Metric label="admin.metricRatings" value={data.ratings.length} />
        </View>

        <View style={styles.tabs}>
          {tabs.map((value) => (
            <Pressable
              key={value}
              accessibilityRole="tab"
              accessibilityState={{ selected: tab === value }}
              onPress={() => setTab(value)}
              style={[styles.tab, tab === value && styles.tabActive, { backgroundColor: tab === value ? colors.sageSoft : colors.surface, borderColor: tab === value ? colors.primary : colors.border }]}
            >
              <AppText variant="bodyStrong" color={tab === value ? "forest" : "textSecondary"}>
                {t(`admin.tab.${value}` as StringKey)}
              </AppText>
            </Pressable>
          ))}
        </View>

        {actionError ? <AppText color="danger" tKey="admin.actionError" /> : null}

        {tab === "feedback" ? (
          data.feedback.length ? data.feedback.map((item) => (
            <View key={item.id} style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <AppText variant="caption" color="textSecondary">{dateLabel(item.created_at)}</AppText>
              <AppText>{item.message}</AppText>
              <AppText variant="caption" color="textSecondary">
                {item.user_id ? t("admin.accountLinked") : t("admin.anonymous")}
              </AppText>
            </View>
          )) : <EmptyState />
        ) : null}

        {tab === "features" ? (
          data.featureRequests.length ? data.featureRequests.map((item) => {
            const next = featureNextStatus[item.status as Enums<"feedback_status">];
            return (
              <View key={item.id} style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <AppText variant="caption" color="textSecondary">{dateLabel(item.created_at)}</AppText>
                <AppText variant="heading">{item.title}</AppText>
                <AppText>{item.description}</AppText>
                <AppText variant="caption" color="forest">
                  {t(`admin.status.${item.status}` as StringKey)}
                </AppText>
              <Input
                label={t("admin.internalNote")}
                  value={noteDrafts[item.id] ?? item.admin_notes ?? ""}
                  onChangeText={(value) => setNoteDrafts((current) => ({ ...current, [item.id]: value }))}
                  multiline
                  maxLength={2000}
                />
                <Button
                  title={t("admin.saveNote")}
                  variant="secondary"
                  size="md"
                  loading={busyId === item.id}
                  disabled={!!busyId}
                  onPress={() => void saveNote(item.id, "feature", item.admin_notes)}
                />
                <View style={styles.actions}>
                  {next ? (
                    <Button
                      title={t("admin.advance")}
                      size="md"
                      loading={busyId === item.id}
                      disabled={!!busyId}
                      onPress={() => void updateFeature(item.id, next)}
                    />
                  ) : null}
                  {item.status !== "not_planned" && item.status !== "completed" ? (
                    <Button
                      title={t("admin.notPlanned")}
                      variant="ghost"
                      size="md"
                      loading={busyId === item.id}
                      disabled={!!busyId}
                      onPress={() => void updateFeature(item.id, "not_planned")}
                    />
                  ) : null}
                </View>
              </View>
            );
          }) : <EmptyState />
        ) : null}

        {tab === "bugs" ? (
          data.bugReports.length ? data.bugReports.map((item) => (
            <View key={item.id} style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <AppText variant="caption" color="textSecondary">{dateLabel(item.created_at)}</AppText>
              <AppText variant="heading">{item.title}</AppText>
              <AppText>{item.description}</AppText>
              <AppText variant="caption" color="forest">
                {t(`admin.status.${item.status}` as StringKey)}
              </AppText>
                <Input
                  label={t("admin.internalNote")}
                  value={noteDrafts[item.id] ?? item.admin_notes ?? ""}
                  onChangeText={(value) => setNoteDrafts((current) => ({ ...current, [item.id]: value }))}
                  multiline
                  maxLength={2000}
              />
              <Button
                title={t("admin.saveNote")}
                variant="secondary"
                size="md"
                loading={busyId === item.id}
                disabled={!!busyId}
                onPress={() => void saveNote(item.id, "bug", item.admin_notes)}
              />
              <View style={styles.actions}>
                {item.status === "received" ? (
                  <Button title={t("admin.review")} size="md" loading={busyId === item.id} disabled={!!busyId} onPress={() => void updateBug(item.id, "under_review")} />
                ) : null}
                {item.status !== "fixed" ? (
                  <Button title={t("admin.fixed")} size="md" loading={busyId === item.id} disabled={!!busyId} onPress={() => void updateBug(item.id, "fixed")} />
                ) : null}
                {item.status !== "wont_fix" ? (
                  <Button title={t("admin.wontFix")} variant="ghost" size="md" loading={busyId === item.id} disabled={!!busyId} onPress={() => void updateBug(item.id, "wont_fix")} />
                ) : null}
              </View>
            </View>
          )) : <EmptyState />
        ) : null}

        {tab === "ratings" ? (
          data.ratings.length ? data.ratings.map((item) => (
            <View key={item.id} style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <AppText variant="heading">{item.rating} / 5</AppText>
              {item.comment ? <AppText>{item.comment}</AppText> : <AppText color="textSecondary" tKey="admin.noComment" />}
              <AppText variant="caption" color="textSecondary">{dateLabel(item.created_at)}</AppText>
            </View>
          )) : <EmptyState />
        ) : null}

        <AppText variant="caption" color="textSecondary" tKey="admin.privacyNote" />
      </ScrollView>
    </Screen>
  );
}

function Metric({ label, value }: { label: StringKey; value: number }) {
  const { colors } = useAppTheme();
  return (
    <View style={[styles.metric, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <AppText variant="heading">{value}</AppText>
      <AppText variant="caption" color="textSecondary" tKey={label} />
    </View>
  );
}

function EmptyState() {
  const { colors } = useAppTheme();
  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <AppText color="textSecondary" tKey="admin.empty" />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  content: { gap: theme.spacing.s, paddingBottom: theme.spacing.xxl },
  center: { alignItems: "center", justifyContent: "center" },
  header: { gap: theme.spacing.xs, marginTop: theme.spacing.l },
  metrics: { flexDirection: "row", flexWrap: "wrap", gap: theme.spacing.s },
  metric: {
    flexGrow: 1,
    minWidth: "44%",
    backgroundColor: theme.colors.surface,
    borderColor: theme.colors.border,
    borderWidth: 1,
    borderRadius: theme.radius.m,
    padding: theme.spacing.m,
    gap: theme.spacing.xs,
  },
  tabs: { flexDirection: "row", flexWrap: "wrap", gap: theme.spacing.xs, marginVertical: theme.spacing.s },
  tab: { borderWidth: 1, borderColor: theme.colors.border, borderRadius: theme.radius.pill, paddingHorizontal: theme.spacing.m, paddingVertical: theme.spacing.s },
  tabActive: { backgroundColor: theme.colors.sageSoft, borderColor: theme.colors.forest },
  card: { backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderWidth: 1, borderRadius: theme.radius.l, padding: theme.spacing.m, gap: theme.spacing.s },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: theme.spacing.xs },
});
