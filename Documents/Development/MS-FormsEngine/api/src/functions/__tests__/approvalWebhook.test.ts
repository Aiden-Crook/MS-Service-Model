import { describe, it, expect, vi, beforeEach } from "vitest";
import type { HttpRequest, InvocationContext } from "@azure/functions";

const mockRaiseEvent = vi.fn().mockResolvedValue(undefined);
const mockGetClient = vi.fn().mockReturnValue({ raiseEvent: mockRaiseEvent });

vi.mock("durable-functions", () => ({
  getClient: mockGetClient,
  input: { durableClient: vi.fn().mockReturnValue({}) },
  app: { http: vi.fn() },
}));

// Two levels up from src/functions/__tests__/ to reach src/shared/
vi.mock("../../shared/dataverse", () => ({
  isConfigured: vi.fn().mockReturnValue(false),
  updateRecord: vi.fn(),
}));

const { approvalWebhookHandler } = await import("../approvalWebhook");
const { isConfigured, updateRecord } = await import("../../shared/dataverse");

function makeRequest(body: unknown): HttpRequest {
  return { json: vi.fn().mockResolvedValue(body) } as unknown as HttpRequest;
}

const mockCtx = {
  extraInputs: { get: vi.fn() },
  log: vi.fn(),
  error: vi.fn(),
} as unknown as InvocationContext;

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(isConfigured).mockReturnValue(false);
  mockGetClient.mockReturnValue({ raiseEvent: mockRaiseEvent });
});

describe("approvalWebhookHandler", () => {
  it("raises ApprovalResponse external event with outcome and comment", async () => {
    const req = makeRequest({
      instanceId: "instance-abc",
      outcome: "approved",
      comment: "Looks good",
      approvalRequestId: "req-999",
    });

    const res = await approvalWebhookHandler(req, mockCtx);

    expect(mockRaiseEvent).toHaveBeenCalledWith(
      "instance-abc",
      "ApprovalResponse",
      { outcome: "approved", comment: "Looks good" }
    );
    expect(res.status).toBe(200);
  });

  it("returns 400 when instanceId or outcome missing", async () => {
    const req = makeRequest({ outcome: "approved" });
    const res = await approvalWebhookHandler(req, mockCtx);
    expect(res.status).toBe(400);
    expect(mockRaiseEvent).not.toHaveBeenCalled();
  });

  it("updates fp_approvalrequest record when Dataverse configured", async () => {
    vi.mocked(isConfigured).mockReturnValue(true);
    vi.mocked(updateRecord).mockResolvedValue(undefined);
    mockGetClient.mockReturnValue({ raiseEvent: mockRaiseEvent });

    const req = makeRequest({
      instanceId: "instance-abc",
      outcome: "rejected",
      comment: "Needs revision",
      approvalRequestId: "req-999",
    });

    await approvalWebhookHandler(req, mockCtx);

    expect(updateRecord).toHaveBeenCalledWith(
      "fp_approvalrequests",
      "req-999",
      expect.objectContaining({
        fp_outcome: "rejected",
        fp_comment: "Needs revision",
        fp_status: 2,
      })
    );
  });

  it("skips Dataverse update when approvalRequestId not provided", async () => {
    vi.mocked(isConfigured).mockReturnValue(true);
    vi.mocked(updateRecord).mockResolvedValue(undefined);
    mockGetClient.mockReturnValue({ raiseEvent: mockRaiseEvent });

    const req = makeRequest({ instanceId: "instance-abc", outcome: "approved" });
    await approvalWebhookHandler(req, mockCtx);

    expect(updateRecord).not.toHaveBeenCalled();
  });
});
