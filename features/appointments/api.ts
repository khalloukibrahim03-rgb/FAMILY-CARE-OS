import { supabase } from "@/services/supabase/client";

import type {
  AppointmentCategory,
  AppointmentStatus,
} from "./schemas";

export type AppointmentRow = {
  id: string;
  familyId: string;
  title: string;
  category: AppointmentCategory;
  location: string;
  appointmentAt: string;
  durationMinutes: number | null;
  transportAssignedTo: string | null;
  transportName: string;
  notes: string;
  status: AppointmentStatus;
  createdBy: string;
};

type RawAppointment = {
  id: string;
  family_id: string;
  title: string;
  category: AppointmentCategory;
  location: string | null;
  appointment_at: string;
  duration_minutes: number | null;
  transport_assigned_to: string | null;
  notes: string | null;
  status: AppointmentStatus;
  created_by: string;
};

export async function fetchAppointments(
  familyId: string,
): Promise<AppointmentRow[]> {
  const [{ data, error }, { data: members, error: membersError }] = await Promise.all([
    supabase
      .from("appointments")
      .select(
        "id, family_id, title, category, location, appointment_at, duration_minutes, " +
          "transport_assigned_to, notes, status, created_by",
      )
      .eq("family_id", familyId)
      .order("appointment_at"),
    supabase
      .from("family_members")
      .select("user_id, display_name")
      .eq("family_id", familyId),
  ]);

  if (error) throw error;
  if (membersError) throw membersError;

  const memberNames = new Map((members ?? []).map((member) => [member.user_id, member.display_name]));
  return ((data ?? []) as unknown as RawAppointment[]).map((row) => ({
    id: row.id,
    familyId: row.family_id,
    title: row.title,
    category: row.category,
    location: row.location ?? "",
    appointmentAt: row.appointment_at,
    durationMinutes: row.duration_minutes,
    transportAssignedTo: row.transport_assigned_to,
    transportName: row.transport_assigned_to ? memberNames.get(row.transport_assigned_to) ?? "" : "",
    notes: row.notes ?? "",
    status: row.status,
    createdBy: row.created_by,
  }));
}

export async function createAppointment(input: {
  familyId: string;
  userId: string;
  title: string;
  category: AppointmentCategory;
  location: string;
  appointmentAt: string;
  durationMinutes: number | null;
  transportAssignedTo: string | null;
  notes: string;
}): Promise<void> {
  const { error } = await supabase.from("appointments").insert({
    family_id: input.familyId,
    created_by: input.userId,
    title: input.title,
    category: input.category,
    location: input.location,
    appointment_at: input.appointmentAt,
    duration_minutes: input.durationMinutes,
    transport_assigned_to: input.transportAssignedTo,
    notes: input.notes,
  });

  if (error) throw error;
}

export async function setAppointmentStatus(
  id: string,
  status: AppointmentStatus,
): Promise<void> {
  const { data, error } = await supabase
    .from("appointments")
    .update({ status })
    .eq("id", id)
    .select("id")
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new Error("not_allowed");
}
