import { useMemo, useState } from "react";
import { Alert, ScrollView, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { useMyFamily } from "@/features/family/hooks";
import { useSession } from "@/features/auth/hooks";
import { useAppointments } from "@/features/appointments/hooks";
import { deleteFamilyEvent } from "@/features/memories/api";
import { useFamilyEvents, useInvalidateFamilySpace } from "@/features/memories/hooks";
import { t } from "@/shared/i18n";
import { theme } from "@/shared/theme";
import { Button } from "@/shared/ui/Button";
import { Screen } from "@/shared/ui/Screen";
import { Skeleton } from "@/shared/ui/Skeleton";
import { AppText } from "@/shared/ui/Text";
import { dateInTimeZone, formatDateTimeInTimeZone, todayInTimeZone } from "@/shared/utils/timezone";
import { yearlyOccurrences } from "@/shared/utils/time";
import { filterCalendarItems, type CalendarRange } from "@/shared/utils/calendar";

export default function FamilyCalendarScreen() {
  const router = useRouter();
  const { family } = useMyFamily();
  const { session } = useSession();
  const invalidate = useInvalidateFamilySpace();
  const [busyEventId, setBusyEventId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState(false);
  const [range, setRange] = useState<CalendarRange>("all");
  const familyId = family?.family.id;
  const timezone = family?.family.timezone ?? "UTC";
  const appointments = useAppointments(familyId);
  const events = useFamilyEvents(familyId);
  const today = todayInTimeZone(timezone);

  const items = useMemo(() => [
    ...(appointments.data ?? []).filter(x => x.status !== "cancelled").map(x => ({
      id: x.id, title: x.title, date: dateInTimeZone(x.appointmentAt, timezone), timestamp: x.appointmentAt, type: "appointment" as const,
      detail: x.location, recurring: false,
    })),
    ...(events.data ?? []).flatMap(x => yearlyOccurrences(x.eventDate, x.recurrence, today).map(date => ({
      id: `${x.id}:${date}`, eventId: x.id, createdBy: x.createdBy,
      title: x.title, date, type: "event" as const,
      detail: x.notes, recurring: x.recurrence === "yearly",
    }))),
  ].sort((a, b) => a.date.localeCompare(b.date)), [appointments.data, events.data, today, timezone]);

  const visibleItems = useMemo(() => filterCalendarItems(items, range, today), [items, range, today]);

  async function removeEvent(id: string) {
    setBusyEventId(id);
    setDeleteError(false);
    try {
      await deleteFamilyEvent(id);
      invalidate();
    } catch {
      setDeleteError(true);
    } finally {
      setBusyEventId(null);
    }
  }

  return <Screen><ScrollView contentContainerStyle={styles.content}>
    <Button title={t("common.back")} variant="ghost" onPress={() => router.back()} />
    <AppText variant="display" tKey="calendar.title" />
    <AppText color="textSecondary" tKey="calendar.subtitle" />
    <View style={styles.actions}>
      <Button title={t("calendar.newEvent")} onPress={() => router.push("/calendar-new")} />
      <Button title={t("calendar.appointments")} variant="secondary" onPress={() => router.push("/appointments")} />
    </View>
    <View style={styles.filters} accessibilityRole="tablist">
      {(["all", "today", "week", "month"] as const).map(value => (
        <Button key={value} size="md" variant={range === value ? "primary" : "secondary"}
          title={t(`calendar.filter.${value}`)} onPress={() => setRange(value)} />
      ))}
    </View>
    {deleteError ? <AppText color="danger" tKey="common.error" /> : null}
    {appointments.isError || events.isError ? (
      <View style={styles.empty}>
        <AppText color="danger" tKey="calendar.loadError" />
        <Button
          title={t("common.retry")}
          variant="secondary"
          onPress={() => void Promise.all([
            appointments.isError ? appointments.refetch() : Promise.resolve(),
            events.isError ? events.refetch() : Promise.resolve(),
          ])}
          loading={appointments.isFetching || events.isFetching}
        />
      </View>
    ) : null}
    {appointments.isPending || events.isPending ? <><Skeleton height={100} /><Skeleton height={100} /></> :
      !visibleItems.length && !appointments.isError && !events.isError ? <View style={styles.empty}><AppText color="textSecondary">{items.length ? t("calendar.emptyRange") : t("calendar.empty")}</AppText></View> :
      visibleItems.map(item => <View key={item.type + item.id} style={styles.card}>
        <AppText variant="caption" color="textSecondary">{item.type === "appointment" ? t("calendar.appointment") : t("calendar.familyEvent")}{item.type === "event" && item.recurring ? ` · ${t("calendar.yearlyBadge")}` : ""}</AppText>
        <AppText variant="heading">{item.title}</AppText>
        <AppText variant="bodyStrong">{item.type === "appointment" ? formatDateTimeInTimeZone(item.timestamp, timezone) : item.date}</AppText>
        {item.detail ? <AppText color="textSecondary">{item.detail}</AppText> : null}
        {item.date.slice(0, 10) === today ? <AppText color="success" tKey="calendar.today" /> : null}
        {item.type === "event" && (session?.user.id === item.createdBy || family?.role === "owner" || family?.role === "admin") ? (
          <Button title={t("calendar.deleteEvent")} size="md" variant="ghost" loading={busyEventId === item.eventId}
            onPress={() => Alert.alert(t("calendar.deleteTitle"), t("calendar.deleteConfirm"), [
              { text: t("common.cancel"), style: "cancel" },
              { text: t("calendar.deleteEvent"), style: "destructive", onPress: () => void removeEvent(item.eventId) },
            ])} />
        ) : null}
      </View>)}
  </ScrollView></Screen>;
}

const styles = StyleSheet.create({
  content: { gap: theme.spacing.m, paddingBottom: theme.spacing.xxl },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: theme.spacing.s },
  filters: { flexDirection: "row", flexWrap: "wrap", gap: theme.spacing.xs },
  empty: { backgroundColor: theme.colors.surface, borderRadius: theme.radius.l, padding: theme.spacing.l, alignItems: "center" },
  card: { backgroundColor: theme.colors.surface, borderRadius: theme.radius.l, borderWidth: 1, borderColor: theme.colors.border, padding: theme.spacing.m, gap: theme.spacing.s },
});
