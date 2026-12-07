import { supabase } from "@/services/supabase/client";

export type MedicationSchedule = {
  id: string;
  timeOfDay: string;
  daysOfWeek: string;
  dosage: string | null;
  isActive: boolean;
};

export type MedicationRow = {
  id: string;
  familyId: string;
  name: string;
  dosage: string;
  instructions: string;
  startDate: string;
  endDate: string | null;
  refillDueDate: string | null;
  responsibleMemberId: string | null;
  responsibleName: string;
  createdBy: string;
  isActive: boolean;
  schedules: MedicationSchedule[];
};

export type MedicationLogRow = {
  id: string;
  medicationId: string;
  scheduleId: string | null;
  loggedBy: string;
  loggedByName: string;
  scheduledFor: string | null;
  taken: boolean;
  note: string;
  loggedAt: string;
};

type RawMedication = {
  id: string;
  family_id: string;
  name: string;
  dosage: string;
  instructions: string;
  start_date: string;
  end_date: string | null;
  refill_due_date: string | null;
  responsible_member_id: string | null;
  created_by: string;
  is_active: boolean;
  schedules:
    | {
        id: string;
        time_of_day: string;
        days_of_week: string;
        dosage: string | null;
        is_active: boolean;
      }[]
    | null;
};

type RawMedicationLog = {
  id: string;
  medication_id: string;
  schedule_id: string | null;
  logged_by: string;
  scheduled_for: string | null;
  taken: boolean;
  note: string | null;
  logged_at: string;
};

export async function fetchMedications(
  familyId: string,
): Promise<MedicationRow[]> {
  const [{ data, error }, { data: members, error: membersError }] = await Promise.all([
    supabase
      .from("medications")
      .select(
        "id, family_id, name, dosage, instructions, start_date, end_date, refill_due_date, " +
          "responsible_member_id, created_by, is_active, " +
          "schedules:medication_schedules(id, time_of_day, days_of_week, dosage, is_active)",
      )
      .eq("family_id", familyId)
      .order("is_active", { ascending: false })
      .order("name"),
    supabase
      .from("family_members")
      .select("user_id, display_name")
      .eq("family_id", familyId),
  ]);

  if (error) throw error;
  if (membersError) throw membersError;

  const memberNames = new Map((members ?? []).map((member) => [member.user_id, member.display_name]));
  return ((data ?? []) as unknown as RawMedication[]).map((row) => ({
    id: row.id,
    familyId: row.family_id,
    name: row.name,
    dosage: row.dosage,
    instructions: row.instructions,
    startDate: row.start_date,
    endDate: row.end_date,
    refillDueDate: row.refill_due_date,
    responsibleMemberId: row.responsible_member_id,
    responsibleName: row.responsible_member_id ? memberNames.get(row.responsible_member_id) ?? "" : "",
    createdBy: row.created_by,
    isActive: row.is_active,
    schedules: (row.schedules ?? [])
      .filter((schedule) => schedule.is_active)
      .sort((a, b) => a.time_of_day.localeCompare(b.time_of_day))
      .map((schedule) => ({
        id: schedule.id,
        timeOfDay: schedule.time_of_day.slice(0, 5),
        daysOfWeek: schedule.days_of_week,
        dosage: schedule.dosage,
        isActive: schedule.is_active,
      })),
  }));
}

export async function fetchMedicationLogs(
  familyId: string,
): Promise<MedicationLogRow[]> {
  const [{ data, error }, { data: members, error: membersError }] = await Promise.all([
    supabase
      .from("medication_logs")
      .select("id, medication_id, schedule_id, logged_by, scheduled_for, taken, note, logged_at")
      .eq("family_id", familyId)
      // Today's family-local confirmations can span many medicines and helpers.
      // Fetch a generous recent window; the screen filters by the family's date.
      .gte("logged_at", new Date(Date.now() - 36 * 60 * 60 * 1000).toISOString())
      .order("logged_at", { ascending: false })
      .limit(1000),
    supabase
      .from("family_members")
      .select("user_id, display_name")
      .eq("family_id", familyId),
  ]);

  if (error) throw error;
  if (membersError) throw membersError;

  const memberNames = new Map((members ?? []).map((member) => [member.user_id, member.display_name]));
  return ((data ?? []) as unknown as RawMedicationLog[]).map((row) => ({
    id: row.id,
    medicationId: row.medication_id,
    scheduleId: row.schedule_id,
    loggedBy: row.logged_by,
    loggedByName: memberNames.get(row.logged_by) ?? "",
    scheduledFor: row.scheduled_for,
    taken: row.taken,
    note: row.note ?? "",
    loggedAt: row.logged_at,
  }));
}

export async function createMedication(input: {
  familyId: string;
  userId: string;
  name: string;
  dosage: string;
  instructions: string;
  startDate: string;
  endDate: string | null;
  responsibleMemberId: string | null;
  scheduleTimes: string[];
}): Promise<void> {
  const { data, error } = await supabase
    .from("medications")
    .insert({
      family_id: input.familyId,
      created_by: input.userId,
      name: input.name,
      dosage: input.dosage,
      instructions: input.instructions,
      start_date: input.startDate,
      end_date: input.endDate,
      responsible_member_id: input.responsibleMemberId,
    })
    .select("id")
    .single();

  if (error) throw error;
  if (input.scheduleTimes.length === 0) return;

  const { error: scheduleError } = await supabase
    .from("medication_schedules")
    .insert(
      input.scheduleTimes.map((time) => ({
        medication_id: data.id,
        family_id: input.familyId,
        time_of_day: time,
        days_of_week: "1,2,3,4,5,6,7",
        dosage: input.dosage || null,
      })),
    );

  if (scheduleError) {
    // Best-effort rollback: avoid leaving a medication with a failed schedule.
    await supabase.from("medications").delete().eq("id", data.id);
    throw scheduleError;
  }
}

export async function recordMedicationDose(input: {
  medicationId: string;
  scheduleId: string | null;
  familyId: string;
  userId: string;
  scheduledFor: string | null;
}): Promise<void> {
  const { error } = await supabase.from("medication_logs").insert({
    medication_id: input.medicationId,
    schedule_id: input.scheduleId,
    family_id: input.familyId,
    logged_by: input.userId,
    scheduled_for: input.scheduledFor,
    taken: true,
    note: "",
  });

  if (error) throw error;
}

export async function setMedicationActive(
  id: string,
  isActive: boolean,
): Promise<void> {
  const { data, error } = await supabase
    .from("medications")
    .update({ is_active: isActive })
    .eq("id", id)
    .select("id")
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new Error("not_allowed");
}
