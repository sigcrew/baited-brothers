import { setPendingInvite, takePendingInvite } from "@/src/lib/pendingInvite";

describe("pendingInvite", () => {
  it("hands the invite back once and then forgets it", () => {
    setPendingInvite({ pathname: "/friends", code: "TMGHGJ" });
    expect(takePendingInvite()).toEqual({ pathname: "/friends", code: "TMGHGJ" });
    expect(takePendingInvite()).toBeNull();
  });

  it("keeps only the latest invite", () => {
    setPendingInvite({ pathname: "/friends", code: "AAAAAA" });
    setPendingInvite({ pathname: "/duels", code: "BBBBBB" });
    expect(takePendingInvite()).toEqual({ pathname: "/duels", code: "BBBBBB" });
  });
});
