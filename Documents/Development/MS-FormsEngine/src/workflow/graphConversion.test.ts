import { describe, it, expect } from "vitest";
import { graphToFlow, flowToGraph, extractPositions } from "./graphConversion";
import type { WorkflowGraph } from "../../api/src/shared/types";

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const linearGraph: WorkflowGraph = {
  startNodeId: "n1",
  nodes: {
    n1: {
      id: "n1",
      type: "delay",
      next: "n2",
      config: { durationSeconds: 60 },
    },
    n2: {
      id: "n2",
      type: "sendEmail",
      config: { to: "a@b.com", subject: "Hi", body: "Hello" },
    },
  },
};

const conditionGraph: WorkflowGraph = {
  startNodeId: "c1",
  nodes: {
    c1: {
      id: "c1",
      type: "condition",
      config: { expression: "value > 10" },
      branches: { true: "yes", false: "no" },
    },
    yes: {
      id: "yes",
      type: "delay",
      config: { durationSeconds: 5 },
    },
    no: {
      id: "no",
      type: "delay",
      config: { durationSeconds: 10 },
    },
  },
};

const approvalGraph: WorkflowGraph = {
  startNodeId: "a1",
  nodes: {
    a1: {
      id: "a1",
      type: "approval",
      config: {
        teamId: "t1",
        channelId: "ch1",
        title: "Review",
        description: "Please review",
        timeoutSeconds: 3600,
      },
      branches: { approved: "done", rejected: "fail", timedOut: "timeout" },
    },
    done: { id: "done", type: "delay", config: { durationSeconds: 1 } },
    fail: { id: "fail", type: "delay", config: { durationSeconds: 1 } },
    timeout: { id: "timeout", type: "delay", config: { durationSeconds: 1 } },
  },
};

// ---------------------------------------------------------------------------
// graphToFlow tests
// ---------------------------------------------------------------------------

describe("graphToFlow", () => {
  it("1. produces one node per graph node (linear graph with 2 nodes)", () => {
    const { nodes } = graphToFlow(linearGraph);
    expect(nodes).toHaveLength(2);
    const ids = nodes.map((n) => n.id);
    expect(ids).toContain("n1");
    expect(ids).toContain("n2");
  });

  it("2. marks start node with isStart=true", () => {
    const { nodes } = graphToFlow(linearGraph);
    const start = nodes.find((n) => n.id === "n1");
    expect(start?.data.isStart).toBe(true);
    const nonStart = nodes.find((n) => n.id === "n2");
    expect(nonStart?.data.isStart).toBeFalsy();
  });

  it("3. produces 'next' edge for linear node", () => {
    const { edges } = graphToFlow(linearGraph);
    const edge = edges.find((e) => e.source === "n1");
    expect(edge).toBeDefined();
    expect(edge?.sourceHandle).toBe("next");
    expect(edge?.target).toBe("n2");
    expect(edge?.targetHandle).toBe("in");
    expect(edge?.id).toBe("n1-next");
  });

  it("4. produces true/false edges for condition node", () => {
    const { edges } = graphToFlow(conditionGraph);
    const trueEdge = edges.find((e) => e.source === "c1" && e.sourceHandle === "true");
    const falseEdge = edges.find((e) => e.source === "c1" && e.sourceHandle === "false");
    expect(trueEdge?.target).toBe("yes");
    expect(trueEdge?.targetHandle).toBe("in");
    expect(trueEdge?.id).toBe("c1-true");
    expect(falseEdge?.target).toBe("no");
    expect(falseEdge?.id).toBe("c1-false");
  });

  it("5. produces approved/rejected/timedOut edges for approval node", () => {
    const { edges } = graphToFlow(approvalGraph);
    const approved = edges.find((e) => e.source === "a1" && e.sourceHandle === "approved");
    const rejected = edges.find((e) => e.source === "a1" && e.sourceHandle === "rejected");
    const timedOut = edges.find((e) => e.source === "a1" && e.sourceHandle === "timedOut");
    expect(approved?.target).toBe("done");
    expect(approved?.id).toBe("a1-approved");
    expect(rejected?.target).toBe("fail");
    expect(timedOut?.target).toBe("timeout");
    expect(approved?.targetHandle).toBe("in");
  });

  it("6. uses supplied positions", () => {
    const positions = { n1: { x: 100, y: 200 }, n2: { x: 400, y: 200 } };
    const { nodes } = graphToFlow(linearGraph, positions);
    const n1 = nodes.find((n) => n.id === "n1");
    const n2 = nodes.find((n) => n.id === "n2");
    expect(n1?.position).toEqual({ x: 100, y: 200 });
    expect(n2?.position).toEqual({ x: 400, y: 200 });
  });
});

// ---------------------------------------------------------------------------
// flowToGraph round-trip tests
// ---------------------------------------------------------------------------

describe("flowToGraph round-trip", () => {
  it("7. round-trips a linear graph (delay→sendEmail)", () => {
    const { nodes, edges } = graphToFlow(linearGraph);
    const result = flowToGraph(nodes, edges, linearGraph.startNodeId);
    expect(result.startNodeId).toBe("n1");
    expect(result.nodes["n1"].type).toBe("delay");
    expect((result.nodes["n1"] as { next?: string }).next).toBe("n2");
    expect(result.nodes["n2"].type).toBe("sendEmail");
    const n2 = result.nodes["n2"] as { config: { to: string; subject: string; body: string } };
    expect(n2.config.to).toBe("a@b.com");
    expect(n2.config.subject).toBe("Hi");
  });

  it("8. round-trips a condition graph", () => {
    const { nodes, edges } = graphToFlow(conditionGraph);
    const result = flowToGraph(nodes, edges, conditionGraph.startNodeId);
    expect(result.startNodeId).toBe("c1");
    expect(result.nodes["c1"].type).toBe("condition");
    const c1 = result.nodes["c1"] as {
      config: { expression: string };
      branches: { true: string; false: string };
    };
    expect(c1.config.expression).toBe("value > 10");
    expect(c1.branches.true).toBe("yes");
    expect(c1.branches.false).toBe("no");
  });

  it("round-trips an approval graph", () => {
    const { nodes, edges } = graphToFlow(approvalGraph);
    const result = flowToGraph(nodes, edges, "a1");
    const aNode = result.nodes["a1"] as any;
    expect(aNode.branches.approved).toBe("done");
    expect(aNode.branches.rejected).toBe("fail");
    expect(aNode.branches.timedOut).toBe("timeout");
  });
});

// ---------------------------------------------------------------------------
// extractPositions tests
// ---------------------------------------------------------------------------

describe("extractPositions", () => {
  it("9. returns map of node id to position", () => {
    const { nodes } = graphToFlow(linearGraph);
    const positions = extractPositions(nodes);
    expect(positions["n1"]).toEqual({ x: 50, y: 150 });
    expect(positions["n2"]).toEqual({ x: 300, y: 150 });
  });
});
