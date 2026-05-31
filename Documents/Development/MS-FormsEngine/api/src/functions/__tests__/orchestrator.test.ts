import { describe, it, expect, vi } from "vitest";
import type { WorkflowGraph, WorkflowTriggerMessage } from "../../shared/types";
import type { OrchestratorInput } from "../orchestrator";

vi.mock("durable-functions", () => ({
  app: { orchestration: vi.fn() },
}));

const { workflowOrchestrator } = await import("../orchestrator");

const baseMessage: WorkflowTriggerMessage = {
  tenantId: "tenant-1",
  formDefinitionId: "form-1",
  formSubmissionId: "sub-1",
  submittedBy: "user@test.com",
  submittedAt: "2026-05-29T00:00:00Z",
  valuesJson: JSON.stringify({ status: "approved" }),
};

function makeDfContext(input: OrchestratorInput) {
  return {
    df: {
      getInput: () => input,
      callActivity: vi.fn(),
      createTimer: vi.fn(),
      currentUtcDateTime: new Date("2026-05-29T00:00:00Z"),
    },
  };
}

describe("workflowOrchestrator", () => {
  it("calls SendEmailActivity for a sendEmail node", () => {
    const graph: WorkflowGraph = {
      startNodeId: "n1",
      nodes: {
        n1: { id: "n1", type: "sendEmail", config: { to: "a@b.com", subject: "Hi", body: "Hello" } },
      },
    };
    const ctx = makeDfContext({ message: baseMessage, graph });
    const gen = workflowOrchestrator(ctx as never);

    gen.next();
    expect(ctx.df.callActivity).toHaveBeenCalledWith(
      "SendEmailActivity",
      expect.objectContaining({ to: "a@b.com", context: expect.any(Object) })
    );
    const { done } = gen.next(undefined);
    expect(done).toBe(true);
  });

  it("follows the 'true' branch when ConditionActivity returns 'true'", () => {
    const graph: WorkflowGraph = {
      startNodeId: "n1",
      nodes: {
        n1: {
          id: "n1",
          type: "condition",
          config: { expression: "{{status}} == 'approved'" },
          branches: { true: "n2", false: "n3" },
        },
        n2: { id: "n2", type: "sendEmail", config: { to: "a@b.com", subject: "Approved", body: "Ok" } },
        n3: { id: "n3", type: "sendTeamsMessage", config: { teamId: "t", channelId: "c", message: "Rejected" } },
      },
    };
    const ctx = makeDfContext({ message: baseMessage, graph });
    const gen = workflowOrchestrator(ctx as never);

    gen.next();
    expect(ctx.df.callActivity).toHaveBeenNthCalledWith(
      1, "ConditionActivity",
      expect.objectContaining({ expression: "{{status}} == 'approved'" })
    );
    gen.next("true");
    expect(ctx.df.callActivity).toHaveBeenNthCalledWith(
      2, "SendEmailActivity", expect.any(Object)
    );
    const { done } = gen.next(undefined);
    expect(done).toBe(true);
  });

  it("follows the 'false' branch when ConditionActivity returns 'false'", () => {
    const graph: WorkflowGraph = {
      startNodeId: "n1",
      nodes: {
        n1: {
          id: "n1",
          type: "condition",
          config: { expression: "{{status}} == 'approved'" },
          branches: { true: "n2", false: "n3" },
        },
        n2: { id: "n2", type: "sendEmail", config: { to: "a@b.com", subject: "Approved", body: "Ok" } },
        n3: { id: "n3", type: "sendTeamsMessage", config: { teamId: "t", channelId: "c", message: "Rejected" } },
      },
    };
    const msg = { ...baseMessage, valuesJson: '{"status":"rejected"}' };
    const ctx = makeDfContext({ message: msg, graph });
    const gen = workflowOrchestrator(ctx as never);

    gen.next();
    gen.next("false");
    expect(ctx.df.callActivity).toHaveBeenNthCalledWith(
      2, "SendTeamsMessageActivity", expect.any(Object)
    );
  });

  it("calls createTimer for a delay node", () => {
    const graph: WorkflowGraph = {
      startNodeId: "n1",
      nodes: {
        n1: { id: "n1", type: "delay", config: { durationSeconds: 3600 } },
      },
    };
    const ctx = makeDfContext({ message: baseMessage, graph });
    const gen = workflowOrchestrator(ctx as never);

    gen.next();
    expect(ctx.df.createTimer).toHaveBeenCalledWith(
      new Date("2026-05-29T01:00:00.000Z")
    );
    const { done } = gen.next(undefined);
    expect(done).toBe(true);
  });

  it("stops immediately when startNodeId is not in nodes", () => {
    const graph: WorkflowGraph = { startNodeId: "missing", nodes: {} };
    const ctx = makeDfContext({ message: baseMessage, graph });
    const gen = workflowOrchestrator(ctx as never);

    const { done } = gen.next();
    expect(done).toBe(true);
    expect(ctx.df.callActivity).not.toHaveBeenCalled();
  });
});

function makeApprovalCtx(input: OrchestratorInput) {
  const callActivity = vi.fn();
  const createTimer = vi.fn();
  const waitForExternalEvent = vi.fn();
  const taskAny = vi.fn();
  return {
    df: {
      getInput: () => input,
      callActivity,
      createTimer,
      waitForExternalEvent,
      Task: { any: taskAny },
      currentUtcDateTime: new Date("2026-05-29T00:00:00Z"),
    },
  };
}

describe("workflowOrchestrator — approval node", () => {
  it("calls SendTeamsApprovalActivity then races timer; takes approved branch", () => {
    const approvalOutput = { approvalRequestId: "req-1" };
    const responseTask = { isCompleted: true, result: { outcome: "approved" } };
    const timerTask = { isCompleted: false };

    const input: OrchestratorInput = {
      message: baseMessage,
      graph: {
        startNodeId: "n1",
        nodes: {
          n1: {
            id: "n1",
            type: "approval",
            config: { teamId: "t1", channelId: "c1", title: "Approve", description: "desc", timeoutSeconds: 3600 },
            branches: { approved: "n2", rejected: "n3", timedOut: "n4" },
          },
          n2: { id: "n2", type: "sendEmail", config: { to: "a@b.com", subject: "ok", body: "done" } },
        },
      },
    };

    const ctx = makeApprovalCtx(input);
    ctx.df.callActivity.mockReturnValueOnce(approvalOutput);
    ctx.df.waitForExternalEvent.mockReturnValue(responseTask);
    ctx.df.createTimer.mockReturnValue(timerTask);
    ctx.df.Task.any.mockReturnValue({ result: responseTask });
    ctx.df.callActivity.mockReturnValueOnce(undefined);

    const gen = workflowOrchestrator(ctx as never);

    // yield 1: SendTeamsApprovalActivity
    gen.next();
    expect(ctx.df.callActivity).toHaveBeenCalledWith(
      "SendTeamsApprovalActivity",
      expect.objectContaining({ instanceId: "sub-1", teamId: "t1" })
    );

    // yield 2: Task.any race setup
    gen.next(approvalOutput);
    expect(ctx.df.waitForExternalEvent).toHaveBeenCalledWith("ApprovalResponse");
    expect(ctx.df.Task.any).toHaveBeenCalledWith([responseTask, timerTask]);

    // yield 3: resolve race — timer not completed → approved branch → n2
    gen.next({ result: responseTask });
    expect(ctx.df.callActivity).toHaveBeenLastCalledWith(
      "SendEmailActivity",
      expect.objectContaining({ to: "a@b.com" })
    );

    const final = gen.next(undefined);
    expect(final.done).toBe(true);
  });

  it("takes timedOut branch when timer fires first", () => {
    const approvalOutput = { approvalRequestId: "req-2" };
    const responseTask = { isCompleted: false };
    const timerTask = { isCompleted: true };

    const input: OrchestratorInput = {
      message: baseMessage,
      graph: {
        startNodeId: "n1",
        nodes: {
          n1: {
            id: "n1",
            type: "approval",
            config: { teamId: "t1", channelId: "c1", title: "Approve", description: "desc", timeoutSeconds: 60 },
            branches: { approved: "n2", rejected: "n3", timedOut: "n4" },
          },
          n4: { id: "n4", type: "sendEmail", config: { to: "x@y.com", subject: "Timed out", body: "expired" } },
        },
      },
    };

    const ctx = makeApprovalCtx(input);
    ctx.df.callActivity.mockReturnValueOnce(approvalOutput);
    ctx.df.waitForExternalEvent.mockReturnValue(responseTask);
    ctx.df.createTimer.mockReturnValue(timerTask);
    ctx.df.Task.any.mockReturnValue({ result: timerTask });
    ctx.df.callActivity.mockReturnValueOnce(undefined); // MarkApprovalExpiredActivity
    ctx.df.callActivity.mockReturnValueOnce(undefined); // SendEmailActivity (n4)

    const gen = workflowOrchestrator(ctx as never);
    gen.next();                       // yield 1: SendTeamsApprovalActivity
    gen.next(approvalOutput);         // yield 2: Task.any race
    gen.next({ result: timerTask });  // yield 3: MarkApprovalExpiredActivity

    expect(ctx.df.callActivity).toHaveBeenCalledWith(
      "MarkApprovalExpiredActivity",
      expect.objectContaining({ approvalRequestId: "req-2" })
    );

    gen.next(undefined);              // yield 4: SendEmailActivity (n4)

    expect(ctx.df.callActivity).toHaveBeenLastCalledWith(
      "SendEmailActivity",
      expect.objectContaining({ to: "x@y.com" })
    );
  });
});
