// Coordination engine (§7): care tasks, assignments, rotation, recurrence.
// All authorization is server-side (RLS on care_tasks / task_assignments);
// the schema (0006) keeps rotation + recurrence orchestration in the app.
import { supabase } from "@/services/supabase/client";
import type {
  AssignmentStatus,
  TaskPriority,
  TaskRecurrence,
  TaskStatus,
} from "./schemas";
import { nextDueDate } from "@/shared/utils/time";

export type TaskAssignmentRow = {
  id: string;
  userId: string;
  userName: string;
  status: AssignmentStatus;
  completedAt: string | null;
  isMine: boolean;
};

export type TaskRow = {
  id: string;
  familyId: string;
  title: string;
  notes: string;
  priority: TaskPriority;
  status: TaskStatus;
  dueDate: string | null;
  recurrence: TaskRecurrence | null;
  createdBy: string;
  createdAt: string;
  assignments: TaskAssignmentRow[];
};

type RawAssignmentRow = {
  id: string;
  user_id: string;
  status: string;
  completed_at: string | null;
  user: { full_name: string } | null;
};

type RawTaskRow = {
  id: string;
  family_id: string;
  title: string;
  notes: string | null;
  priority: string;
  status: string;
  due_date: string | null;
  recurrence: string | null;
  created_by: string;
  created_at: string;
  assignments: RawAssignmentRow[] | null;
};

// TODO: replace raw casts once types are generated from the live project.
function mapTask(row: RawTaskRow, myUserId: string): TaskRow {
  return {
    id: row.id,
    familyId: row.family_id,
    title: row.title,
    notes: row.notes ?? "",
    priority: row.priority as TaskPriority,
    status: row.status as TaskStatus,
    dueDate: row.due_date,
    recurrence: (row.recurrence as TaskRecurrence | null) ?? null,
    createdBy: row.created_by,
    createdAt: row.created_at,
    assignments: (row.assignments ?? []).map((a) => ({
      id: a.id,
      userId: a.user_id,
      userName: a.user?.full_name ?? "",
      status: a.status as AssignmentStatus,
      completedAt: a.completed_at,
      isMine: a.user_id === myUserId,
    })),
  };
}

export async function fetchTasks(
  familyId: string,
  myUserId: string,
): Promise<TaskRow[]> {
  const { data, error } = await supabase
    .from("care_tasks")
    .select(
      "id, family_id, title, notes, priority, status, due_date, recurrence, created_by, created_at, " +
        "assignments:task_assignments(id, user_id, status, completed_at, " +
        "user:profiles!task_assignments_user_id_fkey(full_name))",
    )
    .eq("family_id", familyId)
    .in("status", ["open", "in_progress", "done"])
    .order("due_date", { ascending: true, nullsFirst: false })
    .order("created_at", { ascending: false });
  if (error) throw error;
  return ((data ?? []) as unknown as RawTaskRow[]).map((row) =>
    mapTask(row, myUserId),
  );
}

export async function createTask(input: {
  familyId: string;
  userId: string;
  title: string;
  notes: string;
  priority: TaskPriority;
  dueDate: string | null;
  recurrence: TaskRecurrence | null;
  assigneeIds: string[];
}): Promise<string> {
  const { data, error } = await supabase.rpc("create_family_task", {
    p_family_id: input.familyId,
    p_created_by: input.userId,
    p_title: input.title,
    p_notes: input.notes,
    p_priority: input.priority,
    p_due_date: input.dueDate,
    p_recurrence: input.recurrence,
    p_assignee_ids: input.assigneeIds,
  });
  if (error) throw error;
  if (!data) throw new Error("Task creation returned no task id");
  return data;
}

// An unassigned/open task can be picked up by any member.
export async function claimTask(input: {
  taskId: string;
  familyId: string;
  userId: string;
}): Promise<void> {
  // Claiming is a one-time insert. An upsert could overwrite an existing
  // assignment (for example, revive a declined/completed assignment and replace
  // its original assigned_by value) when the same member taps claim again.
  const { error } = await supabase.from("task_assignments").insert({
    task_id: input.taskId,
    family_id: input.familyId,
    user_id: input.userId,
    assigned_by: input.userId,
    status: "accepted",
  });
  if (error) throw error;
}

export async function setTaskStatus(
  taskId: string,
  status: TaskStatus,
): Promise<void> {
  const { data, error } = await supabase
    .from("care_tasks")
    .update({ status })
    .eq("id", taskId)
    .select("id")
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error("not_allowed");
}

// Complete my assignment; when nobody is left active, close the task; and
// for recurring tasks spawn the next occurrence with the same assignees.
export async function completeMyTask(input: {
  task: Pick<TaskRow, "id">;
  assignmentId: string;
  userId: string;
}): Promise<void> {
  const { error } = await supabase.rpc("complete_family_task_assignment", {
    p_task_id: input.task.id,
    p_assignment_id: input.assignmentId,
  });
  if (error) throw error;
}
