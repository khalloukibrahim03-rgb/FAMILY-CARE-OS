// Care tasks: server error → i18n key mapping.
import type { StringKey } from "@/shared/i18n";

export function mapTaskError(error: unknown): StringKey {
  const err = error as { message?: string; code?: string } | null;
  const message = err?.message ?? "";
  if (/care_tasks_title_check/i.test(message)) return "tasks.error.titleLength";
  if (/care_tasks_notes_check/i.test(message)) return "tasks.error.notesLength";
  if (/task_assignments_validate|require_family_member/i.test(message)) {
    return "tasks.error.assigneeInvalid";
  }
  if (err?.code === "23505" || /unique|duplicate key/i.test(message)) {
    return "tasks.error.alreadyClaimed";
  }
  return "common.error";
}
