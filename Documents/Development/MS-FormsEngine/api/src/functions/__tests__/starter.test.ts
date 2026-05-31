import { describe, it, expect, vi, beforeEach } from "vitest";
import type { InvocationContext } from "@azure/functions";
import type { WorkflowTriggerMessage } from "../../shared/types";

const mockStartNew = vi.fn().mockResolvedValue("instance-123");
const mockGetClient = vi.fn().mockReturnValue({ startNew: mockStartNew });

vi.mock("durable-functions", () => ({
  getClient: mockGetClient,
  input: { durableClient: vi.fn().mockReturnValue({}) },
  app: { serviceBusQueue: vi.fn() },
}));

vi.mock("../../shared/dataverse", () => ({
  isConfigured: vi.fn().mockReturnValue(false),
  queryRecords: vi.fn(),
  createRecord: vi.fn().mockResolvedValue("wf-instance-999"),
}));

vi.mock("../../shared/workflowStore", () => ({
  getWorkflowTemplate: vi.fn(),
}));

const { workflowStarterHandler } = await import("../starter");
const { getWorkflowTemplate } = await import("../../shared/workflowStore");
const { isConfigured, createRecord, queryRecords } = await import("../../shared/dataverse");

const mockMessage: WorkflowTriggerMessage = {
  tenantId: "tenant-1",
  formDefinitionId: "form-1",
  formSubmissionId: "sub-1",
  submittedBy: "user@test.com",
  submittedAt: "2026-05-29T00:00:00Z",
  valuesJson: "{}",
};

const mockCtx = { log: vi.fn(), error: vi.fn() } as unknown as InvocationContext;

beforeEach(() => {
  mockStartNew.mockClear();
  vi.mocked(mockCtx.log).mockClear();
  vi.mocked(getWorkflowTemplate).mockReset();
});

describe("workflowStarterHandler", () => {
  it("logs and skips when template not found", async () => {
    vi.mocked(getWorkflowTemplate).mockResolvedValue(null);
    await workflowStarterHandler(mockMessage, mockCtx);
    expect(mockCtx.log).toHaveBeenCalledWith(
      expect.stringContaining("not found")
    );
    expect(mockStartNew).not.toHaveBeenCalled();
  });

  it("starts orchestration with correct instanceId and input when template found", async () => {
    vi.mocked(getWorkflowTemplate).mockResolvedValue({
      id: "form-1",
      name: "Test Workflow",
      graph: { startNodeId: "n1", nodes: {} },
    });

    await workflowStarterHandler(mockMessage, mockCtx);

    expect(mockStartNew).toHaveBeenCalledWith("WorkflowOrchestrator", {
      instanceId: "sub-1",
      input: expect.objectContaining({
        message: mockMessage,
        graph: expect.objectContaining({ startNodeId: "n1" }),
      }),
    });
    expect(mockCtx.log).toHaveBeenCalledWith(
      expect.stringContaining("instance-123")
    );
  });

  it("creates fp_workflowinstance and passes workflowInstanceId when Dataverse configured", async () => {
    vi.mocked(isConfigured).mockReturnValue(true);
    vi.mocked(queryRecords).mockResolvedValue([{ fp_workflowtemplateid: "form-1" }]);
    vi.mocked(createRecord as ReturnType<typeof vi.fn>).mockResolvedValue("wf-instance-999");
    vi.mocked(getWorkflowTemplate).mockResolvedValue({
      id: "form-1",
      name: "Test Workflow",
      graph: { startNodeId: "n1", nodes: {} },
    });

    await workflowStarterHandler(mockMessage, mockCtx);

    expect(createRecord).toHaveBeenCalledWith(
      "fp_workflowinstances",
      expect.objectContaining({ fp_workflowtemplateid: "form-1", fp_status: 1 })
    );
    expect(mockStartNew).toHaveBeenCalledWith("WorkflowOrchestrator", expect.objectContaining({
      input: expect.objectContaining({ workflowInstanceId: "wf-instance-999" }),
    }));
  });
});
