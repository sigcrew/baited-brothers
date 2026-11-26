import { chooseTripCompletion, makeTripCompletionPatch } from "@/src/lib/tripCompletion";

describe("trip completion", () => {
  const planned = { spot_name: "대천항", reported_no_catch: null };
  const notice = { confirm: jest.fn(), choose: jest.fn() };

  beforeEach(() => jest.clearAllMocks());

  it("stores no-catch only for the explicit second action", async () => {
    notice.choose.mockResolvedValueOnce("secondary").mockResolvedValueOnce("confirm").mockResolvedValueOnce("cancel");
    await expect(chooseTripCompletion(notice, planned, false)).resolves.toBe("no_catch");
    await expect(chooseTripCompletion(notice, planned, false)).resolves.toBe("done");
    await expect(chooseTripCompletion(notice, planned, false)).resolves.toBeNull();
    expect(notice.choose).toHaveBeenCalledWith(expect.objectContaining({ secondaryLabel: "조과 없음으로 완료" }));
  });

  it("keeps old servers and trips with linked catches on the ordinary completion flow", async () => {
    notice.confirm.mockResolvedValueOnce(true).mockResolvedValueOnce(true);
    await expect(chooseTripCompletion(notice, { spot_name: "대천항" }, false)).resolves.toBe("done");
    await expect(chooseTripCompletion(notice, planned, true)).resolves.toBe("done");
    expect(notice.choose).not.toHaveBeenCalled();
  });

  it("does not send the new column when completing normally", () => {
    const date = new Date("2026-11-25T23:00:00Z");
    const normal = makeTripCompletionPatch("done", date);
    expect(normal).toEqual({ status: "done", completed_at: date.toISOString() });
    expect(makeTripCompletionPatch("no_catch", date)).toEqual({ ...normal, reported_no_catch: true });
  });
});
