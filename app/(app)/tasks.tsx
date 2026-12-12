// Tasks (§7): the family's shared to-do list with claiming, fair-share
// rotation badges, recurrence, and completion. RLS keeps it family-private.
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";

import { useSession } from "@/features/auth/hooks";
import { useMyFamily } from "@/features/family/hooks";
import {
  claimTask,
  completeMyTask,
  setTaskStatus,
  type TaskRow,
} from "@/features/tasks/api";
import { mapTaskError } from "@/features/tasks/errors";
import { useInvalidateTasks, useTasksQuery } from "@/features/tasks/hooks";
import type { TaskPriority } from "@/features/tasks/schemas";
import { t, type StringKey } from "@/shared/i18n";
import { theme } from "@/shared/theme";
import { useAppTheme } from "@/shared/useAppTheme";
import { Button } from "@/shared/ui/Button";
import { Screen } from "@/shared/ui/Screen";
import { Skeleton } from "@/shared/ui/Skeleton";
import { AppText } from "@/shared/ui/Text";
import { formatDate } from "@/shared/utils/time";
import { todayInTimeZone } from "@/shared/utils/timezone";

type Filter = "mine" | "open" | "done";

const priorityColor: Record<TaskPriority, string> = {
  low: theme.colors.sage,
  medium: theme.colors.warning,
  high: theme.colors.danger,
};

function dueLabel(task: TaskRow, today: string): { text: string; overdue: boolean } | null {
  if (!task.dueDate) return null;
  if (task.dueDate < today) return { text: `${t("tasks.overdue")} · ${formatDate(task.dueDate)}`, overdue: true };
  if (task.dueDate === today) return { text: t("tasks.dueToday"), overdue: false };
  return { text: `${t("tasks.due")} ${formatDate(task.dueDate)}`, overdue: false };
}

export default function TasksScreen() {
  const { colors } = useAppTheme();
  const router = useRouter();
  const { session } = useSession();
  const { family } = useMyFamily();
  const familyId = family?.family.id;
  const uid = session?.user.id;
  const tasksQuery = useTasksQuery(familyId);
  const tasks = tasksQuery.data ?? [];
  const invalidateTasks = useInvalidateTasks();
  const isAdmin = family?.role === "owner" || family?.role === "admin";

  const [filter, setFilter] = useState<Filter>("mine");
  const [errorKey, setErrorKey] = useState<StringKey | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const today = todayInTimeZone(family?.family.timezone ?? "UTC");
  const myPending = (task: TaskRow) =>
    task.status !== "done" &&
    task.assignments.some((a) => a.isMine && (a.status === "assigned" || a.status === "accepted"));
  const visible = tasks.filter((task) => {
    if (filter === "mine") return myPending(task);
    if (filter === "open") return task.status !== "done";
    return task.status === "done";
  });

  async function run(taskId: string, action: () => Promise<void>) {
    setErrorKey(null);
    setBusyId(taskId);
    try {
      await action();
      invalidateTasks();
    } catch (error) {
      setErrorKey(mapTaskError(error));
    } finally {
      setBusyId(null);
    }
  }

  function complete(task: TaskRow) {
    const assignment = task.assignments.find(
      (a) => a.isMine && (a.status === "assigned" || a.status === "accepted"),
    );
    if (!assignment || !uid) return;
    void run(task.id, () => completeMyTask({ task, assignmentId: assignment.id, userId: uid }));
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <AppText variant="display" tKey="tasks.title" />
          <AppText variant="body" color="textSecondary" tKey="tasks.subtitle" />
          <Button
            title={t("tasks.new")}
            onPress={() => router.push("/tasks/new")}
          />
        </View>

        <View style={styles.filterRow}>
          {(["mine", "open", "done"] as Filter[]).map((f) => (
            <Pressable
              key={f}
              accessibilityRole="tab"
              accessibilityState={{ selected: filter === f }}
              onPress={() => setFilter(f)}
              style={[styles.filterChip, filter === f ? styles.filterChipActive : null, { backgroundColor: filter === f ? colors.sageSoft : colors.surface, borderColor: filter === f ? colors.primary : colors.border }]}
            >
              <AppText variant="bodyStrong" color={filter === f ? "forest" : "textSecondary"}>
                {t(`tasks.filter.${f}`)}
              </AppText>
            </Pressable>
          ))}
        </View>

        {errorKey ? (
          <AppText variant="body" color="danger" accessibilityLiveRegion="polite">
            {t(errorKey)}
          </AppText>
        ) : null}

        {!familyId || tasksQuery.isPending ? (
          <>
            <Skeleton height={96} radius={theme.radius.l} />
            <Skeleton height={96} radius={theme.radius.l} />
          </>
        ) : tasksQuery.isError ? (
          <View style={[styles.empty, { backgroundColor: colors.surface }]}>
            <AppText variant="body" color="danger" tKey="tasks.loadError" />
            <Button
              title={t("tasks.retry")}
              variant="secondary"
              onPress={() => void tasksQuery.refetch()}
            />
          </View>
        ) : visible.length === 0 ? (
          <View style={[styles.empty, { backgroundColor: colors.surface }]}>
            <AppText variant="body" color="textSecondary" tKey={`tasks.empty.${filter}`} />
          </View>
        ) : (
          visible.map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              today={today}
              busy={busyId === task.id}
              canCancel={isAdmin || task.createdBy === uid}
              onComplete={() => complete(task)}
              onClaim={() =>
                uid &&
                familyId &&
                void run(task.id, () => claimTask({ taskId: task.id, familyId, userId: uid }))
              }
              onCancel={() => void run(task.id, () => setTaskStatus(task.id, "cancelled"))}
            />
          ))
        )}
      </ScrollView>
    </Screen>
  );
}

function TaskCard({
  const { colors } = useAppTheme();
  task,
  today,
  busy,
  canCancel,
  onComplete,
  onClaim,
  onCancel,
}: {
  task: TaskRow;
  today: string;
  busy: boolean;
  canCancel: boolean;
  onComplete: () => void;
  onClaim: () => void;
  onCancel: () => void;
}) {
  const due = dueLabel(task, today);
  const unassigned = task.status !== "done" && task.assignments.length === 0;
  const myPendingAssignment = task.assignments.find(
    (a) => a.isMine && (a.status === "assigned" || a.status === "accepted"),
  );

  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={styles.cardTop}>
        <View style={[styles.priorityDot, { backgroundColor: priorityColor[task.priority] }]} />
        <View style={styles.titleBlock}>
          <AppText variant="bodyStrong">{task.title}</AppText>
          {task.notes ? (
            <AppText variant="body" color="textSecondary">
              {task.notes}
            </AppText>
          ) : null}
        </View>
        {task.recurrence ? (
          <AppText variant="caption" color="textSecondary">
            {`↻ ${t(`tasks.recurrence.${task.recurrence}`)}`}
          </AppText>
        ) : null}
      </View>

      <View style={styles.metaRow}>
        {due ? (
          <AppText variant="caption" color={due.overdue ? "danger" : "textSecondary"}>
            {due.text}
          </AppText>
        ) : null}
        <AppText variant="caption" color="textSecondary">
          {task.status === "done"
            ? t("tasks.completed")
            : task.assignments.length === 0
              ? t("tasks.unassigned")
              : `${t("tasks.assignedTo")} ${task.assignments
                  .map((a) => a.userName || t("roles.member"))
                  .join(", ")}`}
        </AppText>
      </View>

      {task.status !== "done" ? (
        <View style={styles.actionRow}>
          {myPendingAssignment ? (
            <Button
              title={t("tasks.markDone")}
              size="md"
              loading={busy}
              onPress={onComplete}
            />
          ) : null}
          {unassigned ? (
            <Button title={t("tasks.claim")} size="md" variant="secondary" loading={busy} onPress={onClaim} />
          ) : null}
          {canCancel ? (
            <Button title={t("tasks.cancel")} size="md" variant="ghost" loading={busy} onPress={onCancel} />
          ) : null}
        </View>
      ) : (
        <AppText variant="caption" color="success">
          {task.assignments
            .filter((a) => a.status === "completed")
            .map((a) => a.userName || t("roles.member"))
            .join(", ") || t("tasks.completed")}
        </AppText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: theme.spacing.m,
    paddingBottom: theme.spacing.xxl,
  },
  header: { gap: theme.spacing.s, marginTop: theme.spacing.l },
  filterRow: { flexDirection: "row", gap: theme.spacing.s },
  filterChip: {
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.background,
    paddingHorizontal: theme.spacing.m,
    minHeight: theme.touchTarget.standard,
    justifyContent: "center",
  },
  filterChipActive: {
    borderColor: theme.colors.forest,
    backgroundColor: theme.colors.sageSoft,
  },
  empty: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.l,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing.l,
    alignItems: "center",
  },
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.l,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing.m,
    gap: theme.spacing.s,
  },
  cardTop: { flexDirection: "row", alignItems: "flex-start", gap: theme.spacing.s },
  priorityDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginTop: 6,
  },
  titleBlock: { flex: 1, gap: 2 },
  metaRow: { flexDirection: "row", flexWrap: "wrap", gap: theme.spacing.s },
  actionRow: { flexDirection: "row", flexWrap: "wrap", gap: theme.spacing.s },
});
