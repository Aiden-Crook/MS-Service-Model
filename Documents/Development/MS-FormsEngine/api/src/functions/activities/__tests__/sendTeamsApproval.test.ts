import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("durable-functions", () => ({
  app: { activity: vi.fn() },
}));

// Three levels up from src/functions/activities/__tests__/ to reach src/shared/
vi.mock("../../../shared/graph", () => ({
  isGraphConfigured: vi.fn(),
  graphFetch: vi.fn(),
}));

vi.mock("../../../shared/dataverse", () => ({
  isConfigured: vi.fn(),
  createRecord: vi.fn(),
}));

const { sendTeamsApprovalHandler } = await import("../sendTeamsApproval");
const { isGraphConfigured, graphFetch } = await import("../../../shared/graph");
const { isConfigured, createRecord } = await import("../../../shared/dataverse");

const mockInput = {
  instanceId: "instance-abc",
  formSubmissionId: "sub-1",
  teamId: "team-123",
  channelId: "channel-456",
  title: "Approval Required",
  description: "Please review the submitted form.",
  timeoutSeconds: 3600,
  context: { submittedBy: "user@test.com", submittedAt: "2026-05-29T00:00:00Z" },
};

beforeEach(() => {
  vi.resetAllMocks();
});

describe("sendTeamsApprovalHandler", () => {
  it("mock-logs and returns placeholder when Graph and Dataverse not configured", async () => {
    vi.mocked(isGraphConfigured).mockReturnValue(false);
    vi.mocked(isConfigured).mockReturnValue(false);
    const consoleSpy = vi.spyOn(console, "log").mockImplementation(() => {});

    const result = await sendTeamsApprovalHandler(mockInput);

    expect(consoleSpy).toHaveBeenCalledWith(
      expect.stringContaining("[SendTeamsApprovalActivity] mock")
    );
    expect(result).toEqual({ approvalRequestId: "mock-approval-request-id" });
    consoleSpy.mockRestore();
  });

  it("posts Adaptive Card and creates approval request when configured", async () => {
    vi.mocked(isGraphConfigured).mockReturnValue(true);
    vi.mocked(isConfigured).mockReturnValue(true);
    vi.mocked(graphFetch).mockResolvedValue({ ok: true } as Response);
    vi.mocked(createRecord).mockResolvedValue({ fp_approvalrequestid: "req-999" });

    const result = await sendTeamsApprovalHandler(mockInput);

    expect(graphFetch).toHaveBeenCalledWith(
      `/teams/${mockInput.teamId}/channels/${mockInput.channelId}/messages`,
      expect.objectContaining({
        method: "POST",
        body: expect.stringContaining(mockInput.instanceId),
      })
    );

    const callArgs = vi.mocked(graphFetch).mock.calls[0];
    const bodyObj = JSON.parse(callArgs[1]!.body as string);
    const cardJson = JSON.stringify(bodyObj);
    expect(cardJson).toContain(mockInput.title);
    expect(cardJson).toContain(mockInput.description);
    expect(cardJson).toContain("approved");
    expect(cardJson).toContain("rejected");

    expect(createRecord).toHaveBeenCalledWith(
      "fp_approvalrequests",
      expect.objectContaining({
        fp_workflowinstanceid: mockInput.instanceId,
        fp_formsubmissionid: mockInput.formSubmissionId,
        fp_status: 1,
      })
    );

    expect(result).toEqual({ approvalRequestId: "req-999" });
  });

  it("throws when graphFetch returns non-ok response", async () => {
    vi.mocked(isGraphConfigured).mockReturnValue(true);
    vi.mocked(isConfigured).mockReturnValue(true);
    vi.mocked(graphFetch).mockResolvedValue({ ok: false, status: 403 } as Response);

    await expect(sendTeamsApprovalHandler(mockInput)).rejects.toThrow("403");
  });
});
