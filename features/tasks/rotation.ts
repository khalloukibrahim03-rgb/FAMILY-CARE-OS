// The coordination engine's fairness rules — pure, testable logic.
// The schema (0006) documents that rotation assignment lives in the app.
import type { TaskStatus } from "./schemas";

export type RotationCandidate = { userId: string; rotationOrder: number | null };

// Fair share: fewest open assignments first, then the family's configured
// rotation_order, then a stable lexical tie-break so repeats are rare.
export function pickRotationAssignee(
  candidates: RotationCandidate[],
  openAssignmentCounts: Record<string, number>,
): string | null {
  if (candidates.length === 0) return null;
  return [...candidates].sort((a, b) => {
    const ca = openAssignmentCounts[a.userId] ?? 0;
    const cb = openAssignmentCounts[b.userId] ?? 0;
    if (ca !== cb) return ca - cb;
    const ra = a.rotationOrder ?? Number.MAX_SAFE_INTEGER;
    const rb = b.rotationOrder ?? Number.MAX_SAFE_INTEGER;
    if (ra !== rb) return ra - rb;
    return a.userId < b.userId ? -1 : 1;
  })[0].userId;
}

// Count uncompleted assignments per user across the family's live tasks.
export function countOpenAssignments(
  tasks: { status: string; assignments: { userId: string }[] }[],
): Record<string, number> {
  const counts: Record<string, number> = {};
  const live: TaskStatus[] = ["open", "in_progress"];
  for (const task of tasks) {
    if (!live.includes(task.status as TaskStatus)) continue;
    for (const a of task.assignments) {
      counts[a.userId] = (counts[a.userId] ?? 0) + 1;
    }
  }
  return counts;
}
