// Task composer (§7): title, notes, priority, due presets, recurrence and
// assignment — pick helpers manually or let the fair-share rotation choose
// (families.rotation_enabled). The parent (elder) is never auto-assigned.
import { useState, type ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";

import { useSession } from "@/features/auth/hooks";
import { useMyFamily, useFamilyMembersQuery } from "@/features/family/hooks";
import { createTask } from "@/features/tasks/api";
import { mapTaskError } from "@/features/tasks/errors";
import { useInvalidateTasks, useTasksQuery } from "@/features/tasks/hooks";
import {
  countOpenAssignments,
  pickRotationAssignee,
} from "@/features/tasks/rotation";
import {
  DUE_PRESETS,
  RECURRENCES,
  TASK_PRIORITIES,
  duePresetDays,
  taskSchema,
  type DuePreset,
  type TaskPriority,
  type TaskRecurrence,
} from "@/features/tasks/schemas";
import { t, type StringKey } from "@/shared/i18n";
import { theme } from "@/shared/theme";
import { useAppTheme } from "@/shared/useAppTheme";
import { Button } from "@/shared/ui/Button";
import { Input } from "@/shared/ui/Input";
import { Screen } from "@/shared/ui/Screen";
import { AppText } from "@/shared/ui/Text";
import { addDaysIso } from "@/shared/utils/time";
import { todayInTimeZone } from "@/shared/utils/timezone";

export default function NewTaskScreen() {
  const { colors } = useAppTheme();
  const router = useRouter();
  const { session } = useSession();
  const {
    family,
    isPending: familyPending,
    isError: familyError,
    refetch: retryFamily,
  } = useMyFamily();
  const familyId = family?.family.id;
  const uid = session?.user.id;
  const membersQuery = useFamilyMembersQuery(familyId);
  const tasksQuery = useTasksQuery(familyId);
  const members = membersQuery.data ?? [];
  const tasks = tasksQuery.data ?? [];
  const isLoadingData =
    familyPending || membersQuery.isPending || tasksQuery.isPending;
  const hasLoadError =
    familyError || membersQuery.isError || tasksQuery.isError;

  async function retryData() {
    const retries: Promise<unknown>[] = [];
    if (familyError) retries.push(retryFamily());
    if (membersQuery.isError) retries.push(membersQuery.refetch());
    if (tasksQuery.isError) retries.push(tasksQuery.refetch());
    await Promise.all(retries);
  }
  const invalidateTasks = useInvalidateTasks();

  // Helpers carry the load; the elder (parent role) is being cared for.
  const helpers = members.filter((m) => m.role !== "parent");
  const canRotate = !!family?.family.rotation_enabled && helpers.length > 1;

  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [priority, setPriority] = useState<TaskPriority>("medium");
  const [duePreset, setDuePreset] = useState<DuePreset>("today");
  const [recurrence, setRecurrence] = useState<TaskRecurrence | null>(null);
  const [assignees, setAssignees] = useState<string[]>([]);
  const [rotate, setRotate] = useState(false);
  const [errorKey, setErrorKey] = useState<StringKey | null>(null);
  const [busy, setBusy] = useState(false);

  function toggleAssignee(userId: string) {
    setRotate(false);
    setAssignees((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId],
    );
  }

  async function submit() {
    if (!familyId || !uid) return;
    setErrorKey(null);
    const dueDate =
      duePresetDays[duePreset] == null
        ? null
        : addDaysIso(todayInTimeZone(family?.family.timezone ?? "UTC"), duePresetDays[duePreset] as number);
    const parsed = taskSchema.safeParse({ title, notes, priority, dueDate, recurrence });
    if (!parsed.success) {
      setErrorKey((parsed.error.issues[0]?.message ?? "common.error") as StringKey);
      return;
    }
    let assigneeIds: string[] = assignees;
    if (rotate) {
      const pick = pickRotationAssignee(
        helpers.map((m) => ({ userId: m.user_id, rotationOrder: m.rotation_order })),
        countOpenAssignments(tasks),
      );
      assigneeIds = pick ? [pick] : [];
    }
    if (assigneeIds.length === 0 && !rotate && assignees.length === 0) {
      // Leaving it unassigned is allowed — someone can claim it later.
    }
    setBusy(true);
    try {
      await createTask({
        familyId,
        userId: uid,
        title: parsed.data.title,
        notes: parsed.data.notes,
        priority: parsed.data.priority,
        dueDate: parsed.data.dueDate,
        recurrence: parsed.data.recurrence,
        assigneeIds,
      });
      invalidateTasks();
      router.back();
    } catch (error) {
      setErrorKey(mapTaskError(error));
      setBusy(false);
    }
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <AppText variant="display" tKey="tasks.newTitle" />
          <AppText variant="body" color="textSecondary" tKey="tasks.subtitle" />
        </View>

        {isLoadingData ? (
          <AppText variant="body" color="textSecondary" tKey="common.loading" />
        ) : null}
        {hasLoadError ? (
          <View style={[styles.loadError, { borderColor: colors.border }]}>
            <AppText variant="body" color="danger" tKey="tasks.loadError" />
            <Button title={t("tasks.retry")} onPress={() => void retryData()} />
          </View>
        ) : null}

        <Input
          label={t("tasks.titlePlaceholder")}
          placeholder={t("tasks.titlePlaceholder")}
          value={title}
          onChangeText={setTitle}
        />
        <Input
          label={t("tasks.notes")}
          placeholder={t("tasks.notesPlaceholder")}
          value={notes}
          onChangeText={setNotes}
          multiline
        />

        <ChipGroup label={t("tasks.priority")}>
          {TASK_PRIORITIES.map((p) => (
            <Chip
              key={p}
              label={t(`tasks.priority.${p}`)}
              selected={priority === p}
              onPress={() => setPriority(p)}
            />
          ))}
        </ChipGroup>

        <ChipGroup label={t("tasks.dueWhen")}>
          {DUE_PRESETS.map((p) => (
            <Chip
              key={p}
              label={t(`tasks.duePreset.${p}`)}
              selected={duePreset === p}
              onPress={() => setDuePreset(p)}
            />
          ))}
        </ChipGroup>

        <ChipGroup label={t("tasks.recurrence")}>
          <Chip
            label={t("tasks.recurrence.none")}
            selected={recurrence === null}
            onPress={() => setRecurrence(null)}
          />
          {RECURRENCES.map((r) => (
            <Chip
              key={r}
              label={t(`tasks.recurrence.${r}`)}
              selected={recurrence === r}
              onPress={() => setRecurrence(r)}
            />
          ))}
        </ChipGroup>

        <ChipGroup label={t("tasks.assignTo")}>
          {helpers.map((m) => (
            <Chip
              key={m.user_id}
              label={m.display_name || m.profile?.full_name || t("roles.member")}
              selected={rotate || assignees.includes(m.user_id)}
              onPress={() => toggleAssignee(m.user_id)}
            />
          ))}
          {helpers.length === 0 ? (
            <AppText variant="body" color="textSecondary" tKey="tasks.unassigned" />
          ) : null}
        </ChipGroup>

        {canRotate ? (
          <View style={[styles.rotateCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: rotate }}
              onPress={() => {
                setRotate(!rotate);
                if (!rotate) setAssignees([]);
              }}
              style={styles.rotateRow}
            >
              <AppText variant="heading" color={rotate ? "forest" : "text"}>
                {rotate ? "☑" : "☐"} {t("tasks.rotate")}
              </AppText>
            </Pressable>
            <AppText variant="caption" color="textSecondary" tKey="tasks.rotateHint" />
          </View>
        ) : null}

        {errorKey ? (
          <AppText variant="body" color="danger" accessibilityLiveRegion="polite">
            {t(errorKey)}
          </AppText>
        ) : null}

        <Button
          title={t("tasks.create")}
          loading={busy}
          disabled={busy || isLoadingData || hasLoadError || !familyId || !uid}
          onPress={() => void submit()}
        />
      </ScrollView>
    </Screen>
  );
}

function ChipGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={styles.group}>
      <AppText variant="bodyStrong">{label}</AppText>
      <View style={styles.chipRow}>{children}</View>
    </View>
  );
}

function Chip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  const { colors } = useAppTheme();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.chip, selected ? styles.chipActive : null, { backgroundColor: selected ? colors.sageSoft : colors.background, borderColor: selected ? colors.primary : colors.border }]}
    >
      <AppText variant="bodyStrong" color={selected ? "forest" : "textSecondary"}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: theme.spacing.m,
    paddingBottom: theme.spacing.xxl,
  },
  header: { gap: theme.spacing.s, marginTop: theme.spacing.l },
  group: { gap: theme.spacing.s },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: theme.spacing.s },
  chip: {
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.background,
    paddingHorizontal: theme.spacing.m,
    minHeight: theme.touchTarget.standard,
    justifyContent: "center",
  },
  chipActive: {
    borderColor: theme.colors.forest,
    backgroundColor: theme.colors.sageSoft,
  },
  loadError: {
    gap: theme.spacing.s,
    padding: theme.spacing.m,
    borderRadius: theme.radius.m,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  rotateCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.l,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing.m,
    gap: theme.spacing.s,
  },
  rotateRow: { minHeight: theme.touchTarget.standard, justifyContent: "center" },
});
