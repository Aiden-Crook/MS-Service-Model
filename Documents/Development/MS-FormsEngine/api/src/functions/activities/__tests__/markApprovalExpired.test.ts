import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("durable-functions", () => ({
  app: { activity: vi.fn() },
}));

vi.mock("../../../shared/dataverse", () => ({
  isConfigured: vi.fn(),
  updateRecord: vi.fn(),
}));

const { markApprovalExpiredHandler } = await import("../markApprovalExpired");
const { isConfigured, updateRecord } = await import("../../../shared/dataverse");

beforeEach(() => {
  vi.resetAllMocks();
});

describe("markApprovalExpiredHandler", () => {
  it("mock-logs and skips updateRecord when Dataverse not configured", async () => {
    vi.mocked(isConfigured).mockReturnValue(false);
    const spy = vi.spyOn(console, "log").mockImplementation(() => {});
    await markApprovalExpiredHandler({ approvalRequestId: "req-1" });
    expect(spy).toHaveBeenCalledWith(
      expect.stringContaining("[MarkApprovalExpiredActivity] mock")
    );
    expect(updateRecord).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  it("updates fp_approvalrequest fp_status=3 and fp_outcome=timedOut when configured", async () => {
    vi.mocked(isConfigured).mockReturnValue(true);
    vi.mocked(updateRecord).mockResolvedValue(undefined);
    await markApprovalExpiredHandler({ approvalRequestId: "req-42" });
    expect(updateRecord).toHaveBeenCalledWith("fp_approvalrequests", "req-42", {
      fp_status: 3,
      fp_outcome: "timedOut",
    });
  });
});
