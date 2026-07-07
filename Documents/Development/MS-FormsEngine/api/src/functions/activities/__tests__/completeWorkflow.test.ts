import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("durable-functions", () => ({
  app: { activity: vi.fn() },
}));

vi.mock("../../../shared/dataverse", () => ({
  isConfigured: vi.fn(),
  updateRecord: vi.fn(),
}));

const { completeWorkflowHandler } = await import("../completeWorkflow");
const { isConfigured, updateRecord } = await import("../../../shared/dataverse");

beforeEach(() => {
  vi.resetAllMocks();
});

describe("completeWorkflowHandler", () => {
  it("mock-logs when Dataverse not configured", async () => {
    vi.mocked(isConfigured).mockReturnValue(false);
    const spy = vi.spyOn(console, "log").mockImplementation(() => {});
    await completeWorkflowHandler({ workflowInstanceId: "wf-1", status: 3 });
    expect(spy).toHaveBeenCalledWith(
      expect.stringContaining("[CompleteWorkflowActivity] mock")
    );
    expect(updateRecord).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  it("updates fp_workflowinstance with status=3 and endedat when configured", async () => {
    vi.mocked(isConfigured).mockReturnValue(true);
    vi.mocked(updateRecord).mockResolvedValue(undefined);
    const before = Date.now();
    await completeWorkflowHandler({ workflowInstanceId: "wf-99", status: 3 });
    expect(updateRecord).toHaveBeenCalledWith(
      "fp_workflowinstances",
      "wf-99",
      expect.objectContaining({ fp_status: 3, fp_endedat: expect.any(String) })
    );
    const call = vi.mocked(updateRecord).mock.calls[0][2];
    expect(new Date(String(call.fp_endedat)).getTime()).toBeGreaterThanOrEqual(before);
  });

  it("marks status=4 (failed) when status=4 passed", async () => {
    vi.mocked(isConfigured).mockReturnValue(true);
    vi.mocked(updateRecord).mockResolvedValue(undefined);
    await completeWorkflowHandler({ workflowInstanceId: "wf-1", status: 4 });
    expect(updateRecord).toHaveBeenCalledWith(
      "fp_workflowinstances",
      "wf-1",
      expect.objectContaining({ fp_status: 4 })
    );
  });
});
