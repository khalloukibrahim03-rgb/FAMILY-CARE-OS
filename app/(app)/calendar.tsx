import { useEffect, useMemo, useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { useMyFamily } from "@/features/family/hooks";
import { useSession } from "@/features/auth/hooks";
import { useAppointments } from "@/features/appointments/hooks";
import { deleteFamilyEvent } from "@/features/memories/api";
import { useFamilyEvents, useInvalidateFamilySpace } from "@/features/memories/hooks";
import { getLocale, t } from "@/shared/i18n";
import { theme } from "@/shared/theme";
import { useAppTheme } from "@/shared/useAppTheme";
import { Button } from "@/shared/ui/Button";
import { Screen } from "@/shared/ui/Screen";
import { Skeleton } from "@/shared/ui/Skeleton";
import { AppText } from "@/shared/ui/Text";
import { dateInTimeZone, formatDateTimeInTimeZone, todayInTimeZone } from "@/shared/utils/timezone";
import { yearlyOccurrences } from "@/shared/utils/time";
import { filterCalendarViewItems, getCalendarMonthGrid, getCalendarWeekRange, shiftCalendarDate, type CalendarView } from "@/shared/utils/calendar";

export default function FamilyCalendarScreen() {
  const { colors } = useAppTheme();
  const router = useRouter();
  const { family } = useMyFamily();
  const { session } = useSession();
  const invalidate = useInvalidateFamilySpace();
  const [busyEventId, setBusyEventId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState(false);
  const [view, setView] = useState<CalendarView>("month");
  const [selectedDate, setSelectedDate] = useState(todayInTimeZone(family?.family.timezone ?? "UTC"));
  const familyId = family?.family.id;
  const timezone = family?.family.timezone ?? "UTC";
  const appointments = useAppointments(familyId);
  const events = useFamilyEvents(familyId);
  const today = todayInTimeZone(timezone);
  const locale = getLocale();

  useEffect(() => {
    setSelectedDate(today);
  }, [timezone, today]);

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

  const visibleItems = useMemo(
    () => filterCalendarViewItems(items, view, selectedDate),
    [items, view, selectedDate],
  );
  const monthGrid = useMemo(() => getCalendarMonthGrid(selectedDate), [selectedDate]);
  const weekRange = useMemo(() => getCalendarWeekRange(selectedDate), [selectedDate]);
  const periodTitle = useMemo(() => {
    const format = (value: string, options: Intl.DateTimeFormatOptions) =>
      new Intl.DateTimeFormat(locale, { ...options, timeZone: "UTC" })
        .format(new Date(value + "T00:00:00.000Z"));
    if (view === "month") return format(selectedDate, { month: "long", year: "numeric" });
    if (view === "week") {
      return format(weekRange[0], { month: "short", day: "numeric" }) + " – " +
        format(weekRange[1], { month: "short", day: "numeric", year: "numeric" });
    }
    return format(selectedDate, { weekday: "long", month: "long", day: "numeric", year: "numeric" });
  }, [locale, selectedDate, view, weekRange]);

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
      {(["agenda", "day", "week", "month"] as const).map(value => (
        <Button key={value} size="md" variant={view === value ? "primary" : "secondary"}
          title={t(("calendar.view." + value) as Parameters<typeof t>[0])} onPress={() => setView(value)} />
      ))}
    </View>
    {view !== "agenda" ? (
      <View style={styles.periodNav}>
        <Button title={t("calendar.previous")} size="md" variant="ghost"
          accessibilityLabel={t("calendar.previous")}
          onPress={() => setSelectedDate(shiftCalendarDate(selectedDate, view, -1))} />
        <View style={styles.periodTitle}>
          <AppText variant="bodyStrong">{periodTitle}</AppText>
          <Button title={t("calendar.today")} size="md" variant="secondary" onPress={() => setSelectedDate(today)} />
        </View>
        <Button title={t("calendar.next")} size="md" variant="ghost"
          accessibilityLabel={t("calendar.next")}
          onPress={() => setSelectedDate(shiftCalendarDate(selectedDate, view, 1))} />
      </View>
    ) : null}
    {view === "month" ? (
      <View style={[styles.monthCalendar, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <View style={styles.weekdayRow}>
          {(["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const).map(day => (
            <View key={day} style={styles.weekdayCell}>
              <AppText variant="caption" color="textSecondary" tKey={("calendar.weekday." + day) as Parameters<typeof t>[0]} />
            </View>
          ))}
        </View>
        <View style={styles.monthGrid}>
          {monthGrid.map(day => {
            const hasItems = items.some(item => item.date.slice(0, 10) === day);
            const isSelected = selectedDate === day;
            const isToday = today === day;
            const isCurrentMonth = day.slice(0, 7) === selectedDate.slice(0, 7);
            const dayLabel = new Intl.DateTimeFormat(locale, {
              weekday: "long", month: "long", day: "numeric", year: "numeric", timeZone: "UTC",
            }).format(new Date(day + "T00:00:00.000Z"));
            return (
              <Pressable key={day} accessibilityRole="button"
                accessibilityState={{ selected: isSelected }} accessibilityLabel={dayLabel}
                onPress={() => setSelectedDate(day)}
                style={[styles.dayCell, isSelected && styles.dayCellSelected, isToday && styles.dayCellToday, !isCurrentMonth && styles.dayCellOutside, { backgroundColor: isSelected ? colors.sageSoft : "transparent", borderColor: isToday ? colors.primary : "transparent" }]}>
                <AppText variant="caption" color={isSelected ? "forest" : "text"}>{String(Number(day.slice(8, 10)))}</AppText>
                {hasItems ? <View style={[styles.dayMarker, { backgroundColor: colors.primary }]} /> : <View style={styles.dayMarkerPlaceholder} />}
              </Pressable>
            );
          })}
        </View>
      </View>
    ) : null}
    {deleteError ? <AppText color="danger" tKey="common.error" /> : null}
    {appointments.isError || events.isError ? (
      <View style={[styles.empty, { backgroundColor: colors.surface }]}>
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
      !visibleItems.length && !appointments.isError && !events.isError ? (
        <View style={[styles.empty, { backgroundColor: colors.surface }]}>
          <AppText color="textSecondary">
            {view === "agenda" ? (items.length ? t("calendar.emptyRange") : t("calendar.empty")) : t("calendar.dayEmpty")}
          </AppText>
        </View>
      ) :
      visibleItems.map(item => <View key={item.type + item.id} style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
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
  periodNav: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: theme.spacing.xs },
  periodTitle: { flex: 1, alignItems: "center", gap: theme.spacing.xs },
  monthCalendar: { backgroundColor: theme.colors.surface, borderRadius: theme.radius.l, borderWidth: 1, borderColor: theme.colors.border, padding: theme.spacing.s, gap: theme.spacing.xs },
  weekdayRow: { flexDirection: "row" },
  weekdayCell: { width: "14.2857%", alignItems: "center", paddingVertical: theme.spacing.xs },
  monthGrid: { flexDirection: "row", flexWrap: "wrap" },
  dayCell: { width: "14.2857%", aspectRatio: 1, alignItems: "center", justifyContent: "center", borderRadius: theme.radius.m, borderWidth: 1, borderColor: "transparent", gap: 2 },
  dayCellSelected: { backgroundColor: theme.colors.sageSoft },
  dayCellToday: { borderColor: theme.colors.forest },
  dayCellOutside: { opacity: 0.35 },
  dayMarker: { width: 5, height: 5, borderRadius: 3, backgroundColor: theme.colors.forest },
  dayMarkerPlaceholder: { width: 5, height: 5 },
  empty: { backgroundColor: theme.colors.surface, borderRadius: theme.radius.l, padding: theme.spacing.l, alignItems: "center" },
  card: { backgroundColor: theme.colors.surface, borderRadius: theme.radius.l, borderWidth: 1, borderColor: theme.colors.border, padding: theme.spacing.m, gap: theme.spacing.s },
});
