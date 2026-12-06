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
  const { data, error } = await supabase
    .from("care_tasks")
    .insert({
      family_id: input.familyId,
      created_by: input.userId,
      title: input.title,
      notes: input.notes,
      priority: input.priority,
      due_date: input.dueDate,
      recurrence: input.recurrence,
    })
    .select("id")
    .single();
  if (error) throw error;
  const taskId = data.id;
  if (input.assigneeIds.length > 0) {
    const { error: assignError } = await supabase
      .from("task_assignments")
      .insert(
        input.assigneeIds.map((assignee) => ({
          task_id: taskId,
          family_id: input.familyId,
          user_id: assignee,
          assigned_by: input.userId,
        })),
      );
    if (assignError) throw assignError;
  }
  return taskId;
}

// An unassigned/open task can be picked up by any member.
export async function claimTask(input: {
  taskId: string;
  familyId: string;
  userId: string;
}): Promise<void> {
  const { error } = await supabase.from("task_assignments").upsert(
    {
      task_id: input.taskId,
      family_id: input.familyId,
      user_id: input.userId,
      assigned_by: input.userId,
      status: "accepted",
    },
    { onConflict: "task_id,user_id" },
  );
  if (error) throw error;
}

export async function setTaskStatus(
  taskId: string,
  status: TaskStatus,
): Promise<void> {
  const { error } = await supabase
    .from("care_tasks")
    .update({ status })
    .eq("id", taskId);
  if (error) throw error;
}

// Complete my assignment; when nobody is left active, close the task; and
// for recurring tasks spawn the next occurrence with the same assignees.
export async function completeMyTask(input: {
  task: Pick<TaskRow, "id" | "recurrence" | "dueDate" | "title" | "notes" | "priority" | "familyId" | "assignments">;
  assignmentId: string;
  userId: string;
}): Promise<void> {
  const { error: completeError } = await supabase
    .from("task_assignments")
    .update({ status: "completed", completed_at: new Date().toISOString() })
    .eq("id", input.assignmentId);
  if (completeError) throw completeError;

  const { count, error: countError } = await supabase
    .from("task_assignments")
    .select("*", { count: "exact", head: true })
    .eq("task_id", input.task.id)
    .in("status", ["assigned", "accepted"]);
  if (countError) throw countError;

  if (count === 0) {
    const { error: closeError } = await supabase
      .from("care_tasks")
      .update({ status: "done" })
      .eq("id", input.task.id);
    if (closeError) throw closeError;

    if (input.task.recurrence) {
      const assignees = input.task.assignments
        .filter((a) => a.status !== "declined")
        .map((a) => a.userId);
      await createTask({
        familyId: input.task.familyId,
        userId: input.userId,
        title: input.task.title,
        notes: input.task.notes,
        priority: input.task.priority,
        dueDate: nextDueDate(input.task.dueDate, input.task.recurrence),
        recurrence: input.task.recurrence,
        assigneeIds: assignees,
      });
    }
  }
}
