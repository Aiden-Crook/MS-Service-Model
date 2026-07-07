import type { Node, Edge } from "@xyflow/react";
import type { WorkflowGraph, WorkflowNode } from "../../api/src/shared/types";

export interface WFNodeData extends Record<string, unknown> {
  nodeType: WorkflowNode["type"];
  label: string;
  isStart?: boolean;
  to?: string;
  subject?: string;
  body?: string;
  teamId?: string;
  channelId?: string;
  message?: string;
  expression?: string;
  durationSeconds?: number;
  title?: string;
  description?: string;
  timeoutSeconds?: number;
}

export type RFPositions = Record<string, { x: number; y: number }>;

function nodeToData(node: WorkflowNode, isStart: boolean): WFNodeData {
  const base: WFNodeData = {
    nodeType: node.type,
    label: node.id,
    isStart: isStart || undefined,
  };

  switch (node.type) {
    case "sendEmail":
      return {
        ...base,
        to: node.config.to,
        subject: node.config.subject,
        body: node.config.body,
      };
    case "sendTeamsMessage":
      return {
        ...base,
        teamId: node.config.teamId,
        channelId: node.config.channelId,
        message: node.config.message,
      };
    case "condition":
      return {
        ...base,
        expression: node.config.expression,
      };
    case "delay":
      return {
        ...base,
        durationSeconds: node.config.durationSeconds,
      };
    case "approval":
      return {
        ...base,
        teamId: node.config.teamId,
        channelId: node.config.channelId,
        title: node.config.title,
        description: node.config.description,
        timeoutSeconds: node.config.timeoutSeconds,
      };
  }
}

function edgesForNode(node: WorkflowNode): Array<{ handle: string; target: string }> {
  const result: Array<{ handle: string; target: string }> = [];

  switch (node.type) {
    case "condition":
      result.push({ handle: "true", target: node.branches.true });
      result.push({ handle: "false", target: node.branches.false });
      break;
    case "approval":
      result.push({ handle: "approved", target: node.branches.approved });
      result.push({ handle: "rejected", target: node.branches.rejected });
      result.push({ handle: "timedOut", target: node.branches.timedOut });
      break;
    default:
      if (node.next !== undefined) {
        result.push({ handle: "next", target: node.next });
      }
      break;
  }

  return result;
}

export function graphToFlow(
  graph: WorkflowGraph,
  positions?: RFPositions,
): { nodes: Node<WFNodeData>[]; edges: Edge[] } {
  const nodeEntries = Object.entries(graph.nodes);

  const nodes: Node<WFNodeData>[] = nodeEntries.map(([id, wfNode], idx) => {
    const pos = positions?.[id] ?? { x: 50 + idx * 250, y: 150 };
    const isStart = id === graph.startNodeId;
    return {
      id,
      type: wfNode.type,
      position: pos,
      data: nodeToData(wfNode, isStart),
    };
  });

  const edges: Edge[] = [];
  for (const [id, wfNode] of nodeEntries) {
    for (const { handle, target } of edgesForNode(wfNode)) {
      edges.push({
        id: `${id}-${handle}`,
        source: id,
        sourceHandle: handle,
        target,
        targetHandle: "in",
      });
    }
  }

  return { nodes, edges };
}

export function flowToGraph(
  nodes: Node<WFNodeData>[],
  edges: Edge[],
  startNodeId: string,
): WorkflowGraph {
  const wfNodes: Record<string, WorkflowNode> = {};

  for (const node of nodes) {
    const d = node.data;
    const id = node.id;

    // Collect outgoing edges for this node
    const outEdges = edges.filter((e) => e.source === id);
    const nextEdge = outEdges.find((e) => e.sourceHandle === "next");

    switch (d.nodeType) {
      case "sendEmail":
        wfNodes[id] = {
          id,
          type: "sendEmail",
          next: nextEdge?.target,
          config: {
            to: (d.to as string) ?? "",
            subject: (d.subject as string) ?? "",
            body: (d.body as string) ?? "",
          },
        };
        break;
      case "sendTeamsMessage":
        wfNodes[id] = {
          id,
          type: "sendTeamsMessage",
          next: nextEdge?.target,
          config: {
            teamId: (d.teamId as string) ?? "",
            channelId: (d.channelId as string) ?? "",
            message: (d.message as string) ?? "",
          },
        };
        break;
      case "condition": {
        const trueEdge = outEdges.find((e) => e.sourceHandle === "true");
        const falseEdge = outEdges.find((e) => e.sourceHandle === "false");
        wfNodes[id] = {
          id,
          type: "condition",
          config: { expression: (d.expression as string) ?? "" },
          branches: {
            true: trueEdge?.target ?? "",
            false: falseEdge?.target ?? "",
          },
        };
        break;
      }
      case "delay":
        wfNodes[id] = {
          id,
          type: "delay",
          next: nextEdge?.target,
          config: { durationSeconds: (d.durationSeconds as number) ?? 0 },
        };
        break;
      case "approval": {
        const approvedEdge = outEdges.find((e) => e.sourceHandle === "approved");
        const rejectedEdge = outEdges.find((e) => e.sourceHandle === "rejected");
        const timedOutEdge = outEdges.find((e) => e.sourceHandle === "timedOut");
        wfNodes[id] = {
          id,
          type: "approval",
          config: {
            teamId: (d.teamId as string) ?? "",
            channelId: (d.channelId as string) ?? "",
            title: (d.title as string) ?? "",
            description: (d.description as string) ?? "",
            timeoutSeconds: (d.timeoutSeconds as number) ?? 0,
          },
          branches: {
            approved: approvedEdge?.target ?? "",
            rejected: rejectedEdge?.target ?? "",
            timedOut: timedOutEdge?.target ?? "",
          },
        };
        break;
      }
      default:
        throw new Error(`flowToGraph: unhandled nodeType "${(d as WFNodeData).nodeType}" on node "${id}"`);
    }
  }

  return { startNodeId, nodes: wfNodes };
}

export function extractPositions(nodes: Node<WFNodeData>[]): RFPositions {
  const result: RFPositions = {};
  for (const node of nodes) {
    result[node.id] = { x: node.position.x, y: node.position.y };
  }
  return result;
}
