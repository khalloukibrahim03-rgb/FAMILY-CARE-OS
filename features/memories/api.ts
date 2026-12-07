import { supabase } from "@/services/supabase/client";

export type FamilyMemory = {
  id: string;
  familyId: string;
  title: string;
  description: string;
  memoryDate: string;
  createdBy: string;
  createdAt: string;
};

export type FamilyEvent = {
  id: string;
  familyId: string;
  title: string;
  eventType: string;
  eventDate: string;
  recurrence: "none" | "yearly";
  notes: string;
  createdBy: string;
};

type MemoryRecord = {
  id: string; family_id: string; title: string; description: string | null;
  memory_date: string; created_by: string; created_at: string;
};

type EventRecord = {
  id: string; family_id: string; title: string; event_type: string;
  event_date: string; recurrence: "none" | "yearly"; notes: string | null;
  created_by: string;
};

export async function fetchMemories(familyId: string): Promise<FamilyMemory[]> {
  const { data, error } = await supabase
    .from("family_memories")
    .select("id,family_id,title,description,memory_date,created_by,created_at")
    .eq("family_id", familyId)
    .eq("media_type", "note")
    .order("memory_date", { ascending: false })
    .limit(200);
  if (error) throw error;
  return ((data ?? []) as unknown as MemoryRecord[]).map((row) => ({
    id: row.id, familyId: row.family_id, title: row.title,
    description: row.description ?? "", memoryDate: row.memory_date,
    createdBy: row.created_by, createdAt: row.created_at,
  }));
}

export async function createMemory(input: {
  familyId: string; userId: string; title: string; description: string; memoryDate: string;
}): Promise<void> {
  const { error } = await supabase.from("family_memories").insert({
    family_id: input.familyId, created_by: input.userId, media_type: "note",
    title: input.title.trim(), description: input.description.trim(),
    memory_date: input.memoryDate, storage_path: null, album_id: null,
  });
  if (error) throw error;
}

export async function deleteMemory(id: string): Promise<void> {
  const { data, error } = await supabase.from("family_memories")
    .delete().eq("id", id).select("id").maybeSingle();
  if (error) throw error;
  if (!data) throw new Error("not_allowed");
}

export async function fetchFamilyEvents(familyId: string): Promise<FamilyEvent[]> {
  const { data, error } = await supabase.from("family_events")
    .select("id,family_id,title,event_type,event_date,recurrence,notes,created_by")
    .eq("family_id", familyId).order("event_date").limit(300);
  if (error) throw error;
  return ((data ?? []) as unknown as EventRecord[]).map((row) => ({
    id: row.id, familyId: row.family_id, title: row.title,
    eventType: row.event_type, eventDate: row.event_date,
    recurrence: row.recurrence, notes: row.notes ?? "", createdBy: row.created_by,
  }));
}

export async function createFamilyEvent(input: {
  familyId: string; userId: string; title: string; eventType: string;
  eventDate: string; recurrence: "none" | "yearly"; notes: string;
}): Promise<void> {
  const { error } = await supabase.from("family_events").insert({
    family_id: input.familyId, created_by: input.userId, title: input.title.trim(),
    event_type: input.eventType, event_date: input.eventDate,
    recurrence: input.recurrence, notes: input.notes.trim(),
  });
  if (error) throw error;
}

export async function deleteFamilyEvent(id: string): Promise<void> {
  const { data, error } = await supabase.from("family_events")
    .delete().eq("id", id).select("id").maybeSingle();
  if (error) throw error;
  if (!data) throw new Error("not_allowed");
}
