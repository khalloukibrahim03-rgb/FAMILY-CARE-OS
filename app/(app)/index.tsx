// Family Dashboard (§7): the coordination hub — today's check-ins, help
// requests (helpers can claim/resolve), task list, family news preview,
// and quick navigation. Visibility follows per-member permissions; RLS
// backs everything server-side.
import { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";

import { useSession } from "@/features/auth/hooks";
import { useMyFamily } from "@/features/family/hooks";
import {
  useFamilyCheckinsToday,
  useOpenRequests,
  useTodayCheckin,
  useInvalidateCare,
} from "@/features/care/hooks";
import { updateCareRequest } from "@/features/care/api";
import { mapCareError } from "@/features/care/errors";
import { useInvalidateTasks, useTasksQuery } from "@/features/tasks/hooks";
import { useFeed } from "@/features/council/hooks";
import { t, type StringKey } from "@/shared/i18n";
import { theme } from "@/shared/theme";
import { Button } from "@/shared/ui/Button";
import { Screen } from "@/shared/ui/Screen";
import { Skeleton } from "@/shared/ui/Skeleton";
import { AppText } from "@/shared/ui/Text";
import { clockTime, formatDate, relativeTime, utcToday } from "@/shared/utils/time";

export default function DashboardScreen() {
  const router = useRouter();
  const { session } = useSession();
  const { family, isPending } = useMyFamily();
  const familyId = family?.family.id;
  const uid = session?.user.id;

  const canSeeCheckins = family?.permissions.viewCheckins ?? false;
  const canSeeRequests = family?.permissions.viewRequests ?? false;

  const myCheckinQuery = useTodayCheckin(familyId, uid);
  const myCheckin = myCheckinQuery.checkin;
  const familyCheckinsQuery = useFamilyCheckinsToday(
    canSeeCheckins && familyId ? familyId : undefined,
  );
  const requests = useOpenRequests(
    canSeeRequests && familyId ? familyId : undefined,
  );
  const tasksQuery = useTasksQuery(familyId);
  const tasks = tasksQuery.data ?? [];
  const feed = useFeed(familyId);
  const latestPosts = feed.data ? feed.data.pages.flat().slice(0, 2) : [];

  const invalidateCare = useInvalidateCare();
  const invalidateTasks = useInvalidateTasks();
  const [errorKey, setErrorKey] = useState<StringKey | null>(null);
  const [requestActionId, setRequestActionId] = useState<string | null>(null);

  const today = utcToday();
  const openTasks = tasks.filter((task) => task.status !== "done").slice(0, 3);
  const myOpenTasks = openTasks.filter(
    (task) =>
      task.assignments.some(
        (a) => a.isMine && (a.status === "assigned" || a.status === "accepted"),
      ),
  );

  async function act(action: () => Promise<void>, requestId?: string) {
    if (requestActionId) return;
    setRequestActionId(requestId ?? "dashboard-action");
    setErrorKey(null);
    try {
      await action();
      invalidateCare();
    } catch (error) {
      setErrorKey(mapCareError(error));
    } finally {
      setRequestActionId(null);
    }
  }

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

        {errorKey ? (
          <AppText variant="body" color="danger" accessibilityLiveRegion="polite">
            {t(errorKey)}
          </AppText>
        ) : null}

        {isPending && !family ? (
          <>
            <Skeleton height={110} radius={theme.radius.l} />
            <Skeleton height={110} radius={theme.radius.l} />
          </>
        ) : (
          <>
            <View style={styles.card}>
              <AppText variant="heading" tKey="dashboard.today" />
              {myCheckinQuery.isPending ? (
                <AppText variant="body" color="textSecondary" tKey="common.loading" />
              ) : myCheckinQuery.isError ? (
                <View style={styles.requestFeedback}>
                  <AppText variant="body" color="danger" tKey="care.checkinLoadError" />
                  <Button title={t("parent.requestsRetry")} size="md" variant="secondary" onPress={() => void myCheckinQuery.refetch()} />
                </View>
              ) : (
                <AppText variant="bodyStrong" color={myCheckin ? "success" : "warning"}>
                  {myCheckin
                    ? `${t("dashboard.checkinDone")} (${clockTime(myCheckin.checkedInAt)})`
                    : t("dashboard.checkinWaiting")}
                </AppText>
              )}
              {canSeeCheckins ? (
                familyCheckinsQuery.isPending ? (
                  <AppText variant="body" color="textSecondary" tKey="common.loading" />
                ) : familyCheckinsQuery.isError ? (
                  <View style={styles.requestFeedback}>
                    <AppText variant="body" color="danger" tKey="care.familyCheckinsLoadError" />
                    <Button title={t("parent.requestsRetry")} size="md" variant="secondary" onPress={() => void familyCheckinsQuery.refetch()} />
                  </View>
                ) : (
                  <AppText variant="body" color="textSecondary">
                    {`${familyCheckinsQuery.checkins.length} ${t("dashboard.familyCheckins")}`}
                  </AppText>
                )
              ) : null}
              <Button
                title={t("nav.parent")}
                size="md"
                variant="ghost"
                onPress={() => router.push("/parent")}
              />
            </View>

            {canSeeRequests ? (
              <View style={styles.card}>
                <AppText variant="heading" tKey="dashboard.openRequests" />
                {requests.isPending ? (
                  <AppText variant="body" color="textSecondary" tKey="parent.requestsLoading" />
                ) : requests.isError ? (
                  <View style={styles.requestFeedback}>
                    <AppText variant="body" color="danger" tKey="parent.requestsError" />
                    <Button
                      title={t("parent.requestsRetry")}
                      size="md"
                      variant="secondary"
                      onPress={() => void requests.refetch()}
                    />
                  </View>
                ) : requests.requests.length === 0 ? (
                  <AppText variant="body" color="textSecondary" tKey="dashboard.noRequests" />
                ) : (
                  requests.requests.slice(0, 3).map((r) => (
                    <View key={r.id} style={styles.rowItem}>
                      <View style={styles.rowText}>
                        <AppText variant="bodyStrong">{t(`care.type.${r.requestType}`)}</AppText>
                        {r.details ? (
                          <AppText variant="body" color="textSecondary" numberOfLines={2}>
                            {r.details}
                          </AppText>
                        ) : null}
                        <AppText variant="caption" color="textSecondary">
                          {`${relativeTime(r.createdAt)} · ${t(`parent.status.${r.status}`)}${
                            r.claimerName ? ` · ${r.claimerName}` : ""
                          }`}
                        </AppText>
                      </View>
                      {r.status === "open" && !r.isMine ? (
                        <Button
                          title={t("dashboard.claim")}
                          size="md"
                          variant="secondary"
                          loading={requestActionId === r.id}
                          disabled={requestActionId !== null && requestActionId !== r.id}
                          onPress={() => void act(() => updateCareRequest(r.id, "claim", uid ?? ""), r.id)}
                        />
                      ) : null}
                      {r.status === "claimed" && r.claimerName && r.isMine ? (
                        <Button
                          title={t("dashboard.resolve")}
                          size="md"
                          variant="secondary"
                          loading={requestActionId === r.id}
                          disabled={requestActionId !== null && requestActionId !== r.id}
                          onPress={() => void act(() => updateCareRequest(r.id, "resolve", uid ?? ""), r.id)}
                        />
                      ) : null}
                    </View>
                  ))
                )}
              </View>
            ) : null}

            <View style={styles.card}>
              <AppText variant="heading" tKey="dashboard.tasksToday" />
              {tasksQuery.isError ? (
                <View style={styles.requestFeedback}>
                  <AppText variant="body" color="danger" tKey="dashboard.tasksLoadError" />
                  <Button title={t("parent.requestsRetry")} size="md" variant="secondary" onPress={() => void tasksQuery.refetch()} loading={tasksQuery.isFetching} />
                </View>
              ) : null}
              {tasksQuery.isPending && !tasksQuery.data ? (
                <AppText variant="body" color="textSecondary" tKey="common.loading" />
              ) : null}
              {tasksQuery.data && openTasks.length === 0 && !tasksQuery.isError ? (
                <AppText variant="body" color="textSecondary" tKey="dashboard.noTasks" />
              ) : null}
              {tasksQuery.data && openTasks.length > 0 ? (
                openTasks.map((task) => {
                  const mine = myOpenTasks.some((mt) => mt.id === task.id);
                  return (
                    <View key={task.id} style={styles.rowItem}>
                      <View style={styles.rowText}>
                        <AppText variant="bodyStrong">
                          {mine ? `→ ${task.title}` : task.title}
                        </AppText>
                        <AppText variant="caption" color="textSecondary">
                          {task.dueDate
                            ? task.dueDate < today
                              ? `${t("tasks.overdue")} · ${formatDate(task.dueDate)}`
                              : task.dueDate === today
                                ? t("tasks.dueToday")
                                : `${t("tasks.due")} ${formatDate(task.dueDate)}`
                            : task.recurrence
                              ? t(`tasks.recurrence.${task.recurrence}`)
                              : t("tasks.unassigned")}
                        </AppText>
                      </View>
                    </View>
                  );
                })
              ) : null}
              <View style={styles.buttonRow}>
                <Button title={t("dashboard.openTasks")} size="md" variant="secondary" onPress={() => router.push("/tasks")} />
                <Button title={t("tasks.new")} size="md" variant="ghost" onPress={() => router.push("/tasks/new")} />
              </View>
            </View>

            <View style={styles.card}>
              <AppText variant="heading" tKey="dashboard.news" />
              {feed.isError ? (
                <View style={styles.requestFeedback}>
                  <AppText variant="body" color="danger" tKey="dashboard.newsLoadError" />
                  <Button title={t("parent.requestsRetry")} size="md" variant="secondary" onPress={() => void feed.refetch()} loading={feed.isFetching} />
                </View>
              ) : null}
              {feed.isPending && !feed.data ? (
                <AppText variant="body" color="textSecondary" tKey="common.loading" />
              ) : null}
              {feed.data && latestPosts.length === 0 && !feed.isError ? (
                <AppText variant="body" color="textSecondary" tKey="council.empty" />
              ) : null}
              {feed.data && latestPosts.length > 0 ? (
                latestPosts.map((post) => (
                  <View key={post.id} style={styles.rowItem}>
                    <View style={styles.rowText}>
                      <AppText variant="caption" color="textSecondary">
                        {`${post.author.fullName} · ${relativeTime(post.createdAt)}`}
                      </AppText>
                      <AppText variant="body" numberOfLines={2}>
                        {post.content || t("council.comments")}
                      </AppText>
                    </View>
                  </View>
                ))
              ) : null}
              <Button title={t("dashboard.openCouncil")} size="md" variant="ghost" onPress={() => router.push("/council")} />
            </View>
          </>
        )}

        <View style={styles.nav}>
          <Button title={t("nav.notifications")} variant="secondary" onPress={() => router.push("/notifications")} />
          <Button title={t("nav.tasks")} variant="secondary" onPress={() => router.push("/tasks")} />
          <Button title={t("nav.medications")} variant="secondary" onPress={() => router.push("/medications")} />
          <Button title={t("nav.appointments")} variant="secondary" onPress={() => router.push("/appointments")} />
          <Button title={t("nav.memories")} variant="secondary" onPress={() => router.push("/memories")} />
          <Button title={t("nav.calendar")} variant="secondary" onPress={() => router.push("/calendar")} />
          <Button title={t("nav.feedback")} variant="secondary" onPress={() => router.push("/feedback")} />
          <Button title={t("nav.settings")} variant="ghost" onPress={() => router.push("/settings")} />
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
  rowItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.s,
  },
  rowText: { flex: 1, gap: 2 },
  requestFeedback: { gap: theme.spacing.s, alignItems: "flex-start" },
  buttonRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: theme.spacing.s,
  },
  nav: {
    gap: theme.spacing.xs,
    marginTop: theme.spacing.s,
  },
});
