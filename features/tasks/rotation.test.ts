// Coordination engine fairness rules: rotation pick + open-assignment counts.
import { countOpenAssignments, pickRotationAssignee } from "./rotation";

describe("pickRotationAssignee", () => {
  const helpers = [
    { userId: "u1", rotationOrder: 2 },
    { userId: "u2", rotationOrder: 1 },
    { userId: "u3", rotationOrder: 3 },
  ];

  it("picks the helper with the fewest open assignments", () => {
    expect(pickRotationAssignee(helpers, { u1: 2, u2: 1, u3: 0 })).toBe("u3");
  });

  it("breaks ties by the family's rotation_order", () => {
    expect(pickRotationAssignee(helpers, { u1: 1, u2: 1, u3: 1 })).toBe("u2");
  });

  it("treats a missing rotation_order as last resort", () => {
    const candidates = [
      { userId: "a", rotationOrder: null },
      { userId: "b", rotationOrder: 5 },
    ];
    expect(pickRotationAssignee(candidates, {})).toBe("b");
  });

  it("falls back to a stable lexical tie-break", () => {
    const candidates = [
      { userId: "b", rotationOrder: null },
      { userId: "a", rotationOrder: null },
    ];
    expect(pickRotationAssignee(candidates, {})).toBe("a");
  });

  it("returns null when there are no helpers", () => {
    expect(pickRotationAssignee([], {})).toBeNull();
  });
});

describe("countOpenAssignments", () => {
  it("counts only live tasks and skips done/cancelled", () => {
    const tasks = [
      {
        status: "open",
        assignments: [{ userId: "u1" }, { userId: "u2" }],
      },
      {
        status: "in_progress",
        assignments: [{ userId: "u1" }],
      },
      { status: "done", assignments: [{ userId: "u3" }] },
      { status: "cancelled", assignments: [{ userId: "u1" }] },
    ];
    expect(countOpenAssignments(tasks)).toEqual({ u1: 2, u2: 1 });
  });

  it("returns an empty record with no tasks", () => {
    expect(countOpenAssignments([])).toEqual({});
  });
});
