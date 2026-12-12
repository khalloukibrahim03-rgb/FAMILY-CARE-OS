import { invitationLink } from "./invitationLinks";

describe("invitationLink", () => {
  it("creates a deep link that opens the invite route with its token", () => {
    const token = "a".repeat(64);
    expect(invitationLink(token)).toBe(`familycareos://invite?token=${token}`);
  });

  it("URL-encodes token content instead of changing query structure", () => {
    expect(invitationLink("a+b/c")).toBe("familycareos://invite?token=a%2Bb%2Fc");
  });
});
