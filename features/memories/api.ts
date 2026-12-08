import { supabase } from "@/services/supabase/client";
import { getMaxMemoryMediaBytes, resolveMemoryMediaExtension, type MemoryMediaType } from "./media";

export type FamilyMemory = {
  id: string;
  familyId: string;
  title: string;
  description: string;
  memoryDate: string;
  createdBy: string;
  createdAt: string;
  mediaType: "note" | MemoryMediaType;
  imageUrl: string | null;
  mediaUrl: string | null;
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
  media_type: string; storage_path: string | null;
};

type EventRecord = {
  id: string; family_id: string; title: string; event_type: string;
  event_date: string; recurrence: "none" | "yearly"; notes: string | null;
  created_by: string;
};

const MAX_MEMORY_PHOTO_BYTES = 10 * 1024 * 1024;
const MEMORY_PHOTO_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/heic": "heic",
};

export async function fetchMemories(familyId: string): Promise<FamilyMemory[]> {
  const { data, error } = await supabase
    .from("family_memories")
    .select("id,family_id,title,description,memory_date,created_by,created_at,media_type,storage_path")
    .eq("family_id", familyId)
    .order("memory_date", { ascending: false })
    .limit(200);
  if (error) throw error;

  const rows = (data ?? []) as unknown as MemoryRecord[];
  const paths = rows.flatMap((row) => row.media_type !== "note" && row.storage_path ? [row.storage_path] : []);
  const signedUrls: Record<string, string> = {};

  if (paths.length > 0) {
    const { data: signed, error: signedError } = await supabase.storage
      .from("family-media")
      .createSignedUrls(paths, 3600);
    if (signedError) {
      console.warn("Some private memory photos could not be signed", signedError);
    }
    for (const entry of signed ?? []) {
      if (entry.path && entry.signedUrl) signedUrls[entry.path] = entry.signedUrl;
    }
  }

  return rows.map((row) => ({
    id: row.id,
    familyId: row.family_id,
    title: row.title,
    description: row.description ?? "",
    memoryDate: row.memory_date,
    createdBy: row.created_by,
    createdAt: row.created_at,
    mediaType: row.media_type === "photo" || row.media_type === "video" || row.media_type === "audio"
      ? row.media_type
      : "note",
    imageUrl: row.media_type === "photo" && row.storage_path ? signedUrls[row.storage_path] ?? null : null,
    mediaUrl: row.media_type !== "note" && row.storage_path ? signedUrls[row.storage_path] ?? null : null,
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

export async function createMediaMemory(input: {
  familyId: string;
  userId: string;
  title: string;
  description: string;
  memoryDate: string;
  uri: string;
  mimeType: string;
  mediaType: MemoryMediaType;
}): Promise<void> {
  const extension = resolveMemoryMediaExtension(input.mediaType, input.mimeType);
  if (!extension) throw new Error("unsupported_memory_media_type");

  const response = await fetch(input.uri);
  if (!response.ok) throw new Error("memory_media_read_failed");
  const bytes = await response.arrayBuffer();
  if (bytes.byteLength === 0 || bytes.byteLength > getMaxMemoryMediaBytes(input.mediaType)) {
    throw new Error("memory_media_size_invalid");
  }

  const { data: memory, error: insertError } = await supabase
    .from("family_memories")
    .insert({
      family_id: input.familyId,
      created_by: input.userId,
      media_type: input.mediaType,
      title: input.title.trim(),
      description: input.description.trim(),
      memory_date: input.memoryDate,
      storage_path: null,
      album_id: null,
    })
    .select("id")
    .single();
  if (insertError) throw insertError;

  const path = `${input.familyId}/memories/${memory.id}.${extension}`;
  const { data: linkedMemory, error: pathError } = await supabase
    .from("family_memories")
    .update({ storage_path: path })
    .eq("id", memory.id)
    .eq("created_by", input.userId)
    .select("id")
    .maybeSingle();
  if (pathError || !linkedMemory) {
    await supabase.from("family_memories").delete().eq("id", memory.id);
    throw pathError ?? new Error("memory_storage_path_link_failed");
  }

  const { error: uploadError } = await supabase.storage
    .from("family-media")
    .upload(path, bytes, {
      contentType: input.mimeType,
      cacheControl: "3600",
      upsert: false,
    });

  if (uploadError) {
    const { error: cleanupError } = await supabase.storage.from("family-media").remove([path]);
    if (!cleanupError) {
      await supabase.from("family_memories").delete().eq("id", memory.id);
    } else {
      console.error("Memory media upload cleanup needs retry", cleanupError);
    }
    throw uploadError;
  }
}

export async function createPhotoMemory(input: {
  familyId: string;
  userId: string;
  title: string;
  description: string;
  memoryDate: string;
  uri: string;
  mimeType: string;
}): Promise<void> {
  return createMediaMemory({ ...input, mediaType: "photo" });
}

export async function deleteMemory(id: string): Promise<void> {
  const { data: memory, error: readError } = await supabase
    .from("family_memories")
    .select("id,storage_path")
    .eq("id", id)
    .maybeSingle();
  if (readError) throw readError;
  if (!memory) throw new Error("not_allowed");

  // The Storage delete policy is tied to the still-existing memory row.
  // Remove the private object first, then remove its metadata.
  if (memory.storage_path) {
    const { error: storageError } = await supabase.storage
      .from("family-media")
      .remove([memory.storage_path]);
    if (storageError) throw storageError;
  }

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
