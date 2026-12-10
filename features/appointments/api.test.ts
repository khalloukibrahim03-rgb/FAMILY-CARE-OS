jest.mock("@/services/supabase/client", () => ({
  supabase: {
    from: jest.fn(),
  },
}));

import { supabase } from "@/services/supabase/client";
import { createAppointment, fetchAppointments, setAppointmentStatus } from "./api";

const fromMock = supabase.from as jest.Mock;

function queryMock(result: unknown) {
  const query: Record<string, jest.Mock | ((resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) => Promise<unknown>)> = {};
  for (const method of ["select", "eq", "order", "insert", "update"]) {
    query[method] = jest.fn(() => query);
  }
  query.maybeSingle = jest.fn().mockResolvedValue(result);
  query.then = (resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) => Promise.resolve(result).then(resolve, reject);
  return query;
}

describe("appointments API", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("maps appointment rows and resolves the assigned member display name", async () => {
    const appointments = queryMock({
      data: [{
        id: "a1",
        family_id: "family-1",
        title: "Clinic",
        category: "medical",
        location: null,
        appointment_at: "2026-12-11T09:00:00.000Z",
        duration_minutes: 30,
        transport_assigned_to: "member-1",
        notes: null,
        status: "scheduled",
        created_by: "owner-1",
      }],
      error: null,
    });
    const members = queryMock({
      data: [{ user_id: "member-1", display_name: "Sam" }],
      error: null,
    });
    fromMock.mockReturnValueOnce(appointments).mockReturnValueOnce(members);

    await expect(fetchAppointments("family-1")).resolves.toEqual([{
      id: "a1",
      familyId: "family-1",
      title: "Clinic",
      category: "medical",
      location: "",
      appointmentAt: "2026-12-11T09:00:00.000Z",
      durationMinutes: 30,
      transportAssignedTo: "member-1",
      transportName: "Sam",
      notes: "",
      status: "scheduled",
      createdBy: "owner-1",
    }]);
    expect(appointments.eq).toHaveBeenCalledWith("family_id", "family-1");
    expect(members.eq).toHaveBeenCalledWith("family_id", "family-1");
  });

  it("surfaces errors from either appointments or family-member lookup", async () => {
    const appointments = queryMock({ data: null, error: { message: "appointments denied" } });
    const members = queryMock({ data: [], error: null });
    fromMock.mockReturnValueOnce(appointments).mockReturnValueOnce(members);
    await expect(fetchAppointments("family-1")).rejects.toMatchObject({ message: "appointments denied" });

    jest.clearAllMocks();
    fromMock
      .mockReturnValueOnce(queryMock({ data: [], error: null }))
      .mockReturnValueOnce(queryMock({ data: null, error: { message: "members denied" } }));
    await expect(fetchAppointments("family-1")).rejects.toMatchObject({ message: "members denied" });
  });

  it("writes the supplied family, creator, and appointment fields", async () => {
    const query = queryMock({ error: null });
    fromMock.mockReturnValue(query);

    await expect(createAppointment({
      familyId: "family-1",
      userId: "user-1",
      title: "Dentist",
      category: "medical",
      location: "Clinic",
      appointmentAt: "2026-12-11T09:00:00.000Z",
      durationMinutes: 45,
      transportAssignedTo: "member-1",
      notes: "Bring documents",
    })).resolves.toBeUndefined();

    expect(query.insert).toHaveBeenCalledWith({
      family_id: "family-1",
      created_by: "user-1",
      title: "Dentist",
      category: "medical",
      location: "Clinic",
      appointment_at: "2026-12-11T09:00:00.000Z",
      duration_minutes: 45,
      transport_assigned_to: "member-1",
      notes: "Bring documents",
    });
  });

  it("rejects status updates when RLS returns no updated row", async () => {
    const query = queryMock({ data: null, error: null });
    fromMock.mockReturnValue(query);

    await expect(setAppointmentStatus("appointment-1", "completed"))
      .rejects.toThrow("not_allowed");
    expect(query.update).toHaveBeenCalledWith({ status: "completed" });
  });

  it("surfaces database errors from status updates", async () => {
    const query = queryMock({ data: null, error: { message: "transition rejected" } });
    fromMock.mockReturnValue(query);

    await expect(setAppointmentStatus("appointment-1", "completed"))
      .rejects.toMatchObject({ message: "transition rejected" });
  });
});
