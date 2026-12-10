jest.mock("@/services/supabase/client", () => ({
  supabase: {
    from: jest.fn(),
  },
}));

import { supabase } from "@/services/supabase/client";
import { recordMedicationDose } from "./api";

const fromMock = supabase.from as jest.Mock;

describe("recordMedicationDose", () => {
  let insertMock: jest.Mock;

  beforeEach(() => {
    jest.clearAllMocks();
    insertMock = jest.fn().mockResolvedValue({ error: null });
    fromMock.mockReturnValue({ insert: insertMock });
  });

  it("treats a repeated scheduled confirmation as an idempotent success", async () => {
    insertMock.mockResolvedValue({
      error: {
        code: "23505",
        message: 'duplicate key value violates unique constraint "medication_logs_scheduled_occurrence_key"',
      },
    });

    await expect(recordMedicationDose({
      medicationId: "medication-1",
      scheduleId: "schedule-1",
      familyId: "family-1",
      userId: "user-1",
      scheduledFor: "2026-12-10T08:00:00.000Z",
    })).resolves.toBeUndefined();
  });

  it("rejects a scheduled confirmation without its occurrence timestamp", async () => {
    await expect(recordMedicationDose({
      medicationId: "medication-1",
      scheduleId: "schedule-1",
      familyId: "family-1",
      userId: "user-1",
      scheduledFor: null,
    })).rejects.toThrow("scheduled_occurrence_required");
    expect(insertMock).not.toHaveBeenCalled();
  });

  it("does not hide unrelated database errors", async () => {
    insertMock.mockResolvedValue({
      error: { code: "42501", message: "permission denied" },
    });

    await expect(recordMedicationDose({
      medicationId: "medication-1",
      scheduleId: null,
      familyId: "family-1",
      userId: "user-1",
      scheduledFor: null,
    })).rejects.toMatchObject({ code: "42501" });
  });
});
