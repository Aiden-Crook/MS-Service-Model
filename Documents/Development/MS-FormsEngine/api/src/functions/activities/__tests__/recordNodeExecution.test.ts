import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("durable-functions", () => ({
  app: { activity: vi.fn() },
}));

vi.mock("../../../shared/dataverse", () => ({
  isConfigured: vi.fn(),
  createRecord: vi.fn(),
}));

const { recordNodeExecutionHandler } = await import("../recordNodeExecution");
const { isConfigured, createRecord } = await import("../../../shared/dataverse");

beforeEach(() => {
  vi.resetAllMocks();
});

describe("recordNodeExecutionHandler", () => {
  it("mock-logs and skips when Dataverse not configured", async () => {
    vi.mocked(isConfigured).mockReturnValue(false);
    const spy = vi.spyOn(console, "log").mockImplementation(() => {});
    await recordNodeExecutionHandler({
      workflowInstanceId: "wf-1",
      nodeId: "n1",
      nodeType: "sendEmail",
      status: 2,
      startedat: "2026-06-01T00:00:00Z",
      endedat: "2026-06-01T00:00:01Z",
    });
    expect(spy).toHaveBeenCalledWith(
      expect.stringContaining("[RecordNodeExecutionActivity] mock")
    );
    expect(createRecord).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  it("creates fp_nodeexecution record when Dataverse configured", async () => {
    vi.mocked(isConfigured).mockReturnValue(true);
    vi.mocked(createRecord).mockResolvedValue("exec-123");
    await recordNodeExecutionHandler({
      workflowInstanceId: "wf-1",
      nodeId: "n1",
      nodeType: "sendEmail",
      status: 2,
      startedat: "2026-06-01T00:00:00Z",
      endedat: "2026-06-01T00:00:01Z",
    });
    expect(createRecord).toHaveBeenCalledWith(
      "fp_nodeexecutions",
      expect.objectContaining({
        fp_workflowinstanceid: "wf-1",
        fp_nodeid: "n1",
        fp_nodetype: "sendEmail",
        fp_status: 2,
        fp_startedat: "2026-06-01T00:00:00Z",
        fp_endedat: "2026-06-01T00:00:01Z",
      })
    );
  });
});
