import { usePendingInvite } from "./pendingInvite";

describe("pendingInvite store", () => {
  afterEach(() => usePendingInvite.getState().setToken(null));

  it("starts empty", () => {
    expect(usePendingInvite.getState().token).toBeNull();
  });

  it("stores a token captured from a deep link", () => {
    usePendingInvite.getState().setToken("a".repeat(64));
    expect(usePendingInvite.getState().token).toBe("a".repeat(64));
  });

  it("clears the token after acceptance", () => {
    usePendingInvite.getState().setToken("b".repeat(64));
    usePendingInvite.getState().setToken(null);
    expect(usePendingInvite.getState().token).toBeNull();
  });
});
