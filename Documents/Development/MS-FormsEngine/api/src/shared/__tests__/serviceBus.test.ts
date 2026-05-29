import { describe, it, expect, vi, beforeEach } from "vitest";
import type { WorkflowTriggerMessage } from "../types";

const mockSendMessages = vi.fn().mockResolvedValue(undefined);
const mockSenderClose = vi.fn().mockResolvedValue(undefined);
const mockClientClose = vi.fn().mockResolvedValue(undefined);
const mockCreateSender = vi.fn().mockReturnValue({
  sendMessages: mockSendMessages,
  close: mockSenderClose,
});

vi.mock("@azure/service-bus", () => ({
  ServiceBusClient: vi.fn().mockImplementation(function () {
    return {
      createSender: mockCreateSender,
      close: mockClientClose,
    };
  }),
}));

process.env.SERVICE_BUS_CONNECTION = "Endpoint=sb://test.servicebus.windows.net/;SharedAccessKeyName=test;SharedAccessKey=key=";
process.env.SERVICE_BUS_QUEUE = "workflow-triggers";

const { enqueueWorkflowTrigger, isServiceBusConfigured } = await import("../serviceBus");

beforeEach(() => {
  mockSendMessages.mockClear();
  mockSenderClose.mockClear();
  mockClientClose.mockClear();
});

describe("isServiceBusConfigured", () => {
  it("returns true when env vars are set", () => {
    expect(isServiceBusConfigured()).toBe(true);
  });
});

describe("enqueueWorkflowTrigger", () => {
  it("sends a message with the correct body and closes the sender", async () => {
    const msg: WorkflowTriggerMessage = {
      tenantId: "tenant-123",
      formDefinitionId: "form-abc",
      formSubmissionId: "sub-xyz",
      submittedBy: "user@example.com",
      submittedAt: "2026-05-29T00:00:00Z",
      valuesJson: "{}",
    };

    await enqueueWorkflowTrigger(msg);

    expect(mockSendMessages).toHaveBeenCalledWith({
      body: msg,
      contentType: "application/json",
      subject: "form.submitted",
    });
    expect(mockSenderClose).toHaveBeenCalled();
  });
});
