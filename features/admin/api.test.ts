jest.mock("@/services/supabase/client", () => ({
  supabase: {
    rpc: jest.fn(),
    from: jest.fn(),
  },
}));

import { supabase } from "@/services/supabase/client";
import {
  checkPlatformAdmin,
  fetchAdminOverview,
  saveBugReportAdminNote,
  setFeatureRequestStatus,
} from "./api";

const rpcMock = supabase.rpc as jest.Mock;
const fromMock = supabase.from as jest.Mock;

function queryMock(result: unknown) {
  const query: Record<string, jest.Mock | ((resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) => Promise<unknown>)> = {};
  for (const method of ["select", "order", "limit", "update", "eq", "insert"]) {
    query[method] = jest.fn(() => query);
  }
  query.maybeSingle = jest.fn().mockResolvedValue(result);
  query.then = (resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) => Promise.resolve(result).then(resolve, reject);
  return query;
}

describe("admin API", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("returns false when the platform-admin RPC says the user is not an admin", async () => {
    rpcMock.mockResolvedValue({ data: false, error: null });

    await expect(checkPlatformAdmin()).resolves.toBe(false);
    expect(rpcMock).toHaveBeenCalledWith("is_platform_admin");
  });

  it("does not query platform data for a non-admin", async () => {
    rpcMock.mockResolvedValue({ data: false, error: null });

    await expect(fetchAdminOverview()).resolves.toEqual({
      isAdmin: false,
      metrics: { total_users: 0, total_families: 0, active_subscriptions: 0, paid_subscriptions: 0 },
      feedback: [],
      featureRequests: [],
      bugReports: [],
      ratings: [],
    });
    expect(fromMock).not.toHaveBeenCalled();
    expect(rpcMock).toHaveBeenCalledTimes(1);
  });

  it("loads metrics and bounded feedback queues only after admin authorization", async () => {
    const tables: Record<string, unknown[]> = {
      feedback: [{ id: "f1", message: "Feedback", created_at: "2026-12-10", user_id: "u1" }],
      feature_requests: [{ id: "fr1", title: "Calendar", description: "Add calendar", status: "received", created_at: "2026-12-09", user_id: "u1", admin_notes: null }],
      bug_reports: [{ id: "b1", title: "Crash", description: "App crash", status: "received", created_at: "2026-12-08", user_id: "u2", admin_notes: null }],
      app_ratings: [{ id: "r1", rating: 5, comment: "Great", created_at: "2026-12-07" }],
    };
    const queries = new Map<string, ReturnType<typeof queryMock>>();
    fromMock.mockImplementation((table: string) => {
      const query = queryMock({ data: tables[table], error: null });
      queries.set(table, query);
      return query;
    });
    rpcMock
      .mockResolvedValueOnce({ data: true, error: null })
      .mockResolvedValueOnce({
        data: [{ total_users: 12, total_families: 4, active_subscriptions: 2, paid_subscriptions: 1 }],
        error: null,
      });

    const result = await fetchAdminOverview();

    expect(result.isAdmin).toBe(true);
    expect(result.metrics.total_users).toBe(12);
    expect(result.feedback[0]?.id).toBe("f1");
    expect(result.featureRequests[0]?.id).toBe("fr1");
    expect(result.bugReports[0]?.id).toBe("b1");
    expect(result.ratings[0]?.rating).toBe(5);
    expect(fromMock).toHaveBeenCalledTimes(4);
    for (const query of queries.values()) {
      expect(query.limit).toHaveBeenCalledWith(100);
    }
  });

  it("surfaces authorization RPC failures instead of querying admin tables", async () => {
    rpcMock.mockResolvedValue({ data: null, error: { message: "RPC unavailable" } });

    await expect(fetchAdminOverview()).rejects.toThrow("RPC unavailable");
    expect(fromMock).not.toHaveBeenCalled();
  });

  it("reports a missing update row as not_allowed", async () => {
    const query = queryMock({ data: null, error: null });
    fromMock.mockReturnValue(query);

    await expect(setFeatureRequestStatus({ id: "fr-missing", status: "completed" }))
      .rejects.toThrow("not_allowed");
    expect(query.update).toHaveBeenCalledWith({ status: "completed" });
  });

  it("trims admin notes and stores an empty note as null", async () => {
    const query = queryMock({ data: { id: "bug-1" }, error: null });
    fromMock.mockReturnValue(query);

    await expect(saveBugReportAdminNote({ id: "bug-1", note: "   " })).resolves.toBeUndefined();
    expect(query.update).toHaveBeenCalledWith({ admin_notes: null });
  });
});
