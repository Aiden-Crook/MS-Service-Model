import { useCallback, useRef, useState, useEffect } from "react";
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  addEdge,
  useNodesState,
  useEdgesState,
  type Node,
  type Edge,
  type Connection,
  type ReactFlowInstance,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { FluentProvider, makeStyles, tokens, Text, Input, Button } from "@fluentui/react-components";
import { navyTheme } from "../shell/theme";
import { nodeTypes } from "./nodes";
import { NodePalette } from "./NodePalette";
import { NodePropertyPanel } from "./NodePropertyPanel";
import {
  graphToFlow,
  flowToGraph,
  extractPositions,
  type WFNodeData,
  type RFPositions,
} from "./graphConversion";
import { getWorkflowTemplate, saveWorkflowTemplate } from "../api-client";
import type { WorkflowNode } from "../../api/src/shared/types";

// ─── default data per node type ───────────────────────────────────────────────

function defaultNodeData(type: WorkflowNode["type"]): WFNodeData {
  const base = { nodeType: type, label: type };
  switch (type) {
    case "sendEmail":
      return { ...base, to: "", subject: "", body: "" };
    case "sendTeamsMessage":
      return { ...base, teamId: "", channelId: "", message: "" };
    case "condition":
      return { ...base, expression: "" };
    case "delay":
      return { ...base, durationSeconds: 3600 };
    case "approval":
      return { ...base, teamId: "", channelId: "", title: "", description: "", timeoutSeconds: 3600 };
  }
}

// ─── styles ───────────────────────────────────────────────────────────────────

const useStyles = makeStyles({
  root: {
    display: "flex",
    flexDirection: "column",
    height: "100vh",
    fontFamily: tokens.fontFamilyBase,
  },
  toolbar: {
    display: "flex",
    alignItems: "center",
    gap: tokens.spacingHorizontalM,
    padding: `${tokens.spacingVerticalS} ${tokens.spacingHorizontalM}`,
    borderBottom: `1px solid ${tokens.colorNeutralStroke1}`,
    backgroundColor: tokens.colorNeutralBackground1,
    flexShrink: 0,
  },
  toolbarTitle: {
    fontWeight: tokens.fontWeightSemibold,
  },
  nameInput: {
    width: "280px",
  },
  saveStatus: {
    color: tokens.colorStatusSuccessForeground1,
    fontSize: tokens.fontSizeBase200,
  },
  body: {
    display: "flex",
    flex: 1,
    overflow: "hidden",
  },
  canvas: {
    flex: 1,
    position: "relative",
  },
  propertyPanel: {
    borderLeft: `1px solid ${tokens.colorNeutralStroke1}`,
    overflowY: "auto",
    backgroundColor: tokens.colorNeutralBackground2,
    flexShrink: 0,
  },
});

// ─── counter for unique node ids ──────────────────────────────────────────────

let nodeCounter = 0;

function nextNodeId(): string {
  nodeCounter += 1;
  return `node-${nodeCounter}`;
}

// ─── Inner component (uses ReactFlow hooks) ───────────────────────────────────

export function WorkflowBuilderAppInner() {
  const styles = useStyles();

  const [nodes, setNodes, onNodesChange] = useNodesState<Node<WFNodeData>>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);

  const [templateId, setTemplateId] = useState("new-template");
  const [templateName, setTemplateName] = useState("New Workflow Template");
  const [startNodeId, setStartNodeId] = useState<string | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState("");

  const rfInstance = useRef<ReactFlowInstance<Node<WFNodeData>, Edge> | null>(null);

  // ── load on mount ────────────────────────────────────────────────────────────
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const id = params.get("id");
    if (!id) return;

    setTemplateId(id);

    getWorkflowTemplate(id)
      .then((raw) => {
        const tpl = raw as {
          id: string;
          name: string;
          graph: Parameters<typeof graphToFlow>[0];
          _rfPositions?: RFPositions;
        };
        setTemplateName(tpl.name ?? id);
        const { nodes: loadedNodes, edges: loadedEdges } = graphToFlow(
          tpl.graph,
          tpl._rfPositions,
        );
        setNodes(loadedNodes);
        setEdges(loadedEdges);
        setStartNodeId(tpl.graph.startNodeId ?? null);
      })
      .catch((err: unknown) => {
        console.error("Failed to load workflow template:", err);
      });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── drag-and-drop ────────────────────────────────────────────────────────────
  const onDragStart = useCallback((event: React.DragEvent, nodeType: WorkflowNode["type"]) => {
    event.dataTransfer.setData("application/rftype", nodeType);
    event.dataTransfer.effectAllowed = "move";
  }, []);

  const onDragOver = useCallback((event: React.DragEvent) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
  }, []);

  const onDrop = useCallback(
    (event: React.DragEvent) => {
      event.preventDefault();
      const type = event.dataTransfer.getData("application/rftype") as WorkflowNode["type"];
      if (!type || !rfInstance.current) return;

      const position = rfInstance.current.screenToFlowPosition({
        x: event.clientX,
        y: event.clientY,
      });

      const id = nextNodeId();
      const newNode: Node<WFNodeData> = {
        id,
        type,
        position,
        data: { ...defaultNodeData(type), label: id },
      };
      setNodes((nds) => [...nds, newNode]);
    },
    [setNodes],
  );

  // ── edge connection ──────────────────────────────────────────────────────────
  const onConnect = useCallback(
    (connection: Connection) => setEdges((eds) => addEdge(connection, eds)),
    [setEdges],
  );

  // ── node selection ───────────────────────────────────────────────────────────
  const onNodeClick = useCallback((_: React.MouseEvent, node: Node<WFNodeData>) => {
    setSelectedNodeId(node.id);
  }, []);

  const selectedNode = nodes.find((n) => n.id === selectedNodeId) ?? null;

  // ── property panel callbacks ─────────────────────────────────────────────────
  const onUpdate = useCallback(
    (patch: Partial<WFNodeData>) => {
      if (!selectedNodeId) return;
      setNodes((nds) =>
        nds.map((n) =>
          n.id === selectedNodeId ? { ...n, data: { ...n.data, ...patch } } : n,
        ),
      );
    },
    [selectedNodeId, setNodes],
  );

  const onMarkStart = useCallback(() => {
    if (!selectedNodeId) return;
    setStartNodeId(selectedNodeId);
    setNodes((nds) =>
      nds.map((n) => ({ ...n, data: { ...n.data, isStart: n.id === selectedNodeId } })),
    );
  }, [selectedNodeId, setNodes]);

  const onDelete = useCallback(() => {
    if (!selectedNodeId) return;
    setNodes((nds) => nds.filter((n) => n.id !== selectedNodeId));
    setEdges((eds) =>
      eds.filter((e) => e.source !== selectedNodeId && e.target !== selectedNodeId),
    );
    if (startNodeId === selectedNodeId) setStartNodeId(null);
    setSelectedNodeId(null);
  }, [selectedNodeId, startNodeId, setNodes, setEdges]);

  // ── save ─────────────────────────────────────────────────────────────────────
  const onSave = useCallback(async () => {
    try {
      const effectiveStart = startNodeId ?? (nodes[0]?.id ?? "");
      const graph = flowToGraph(nodes, edges, effectiveStart);
      const positions = extractPositions(nodes);
      await saveWorkflowTemplate(templateId, {
        id: templateId,
        name: templateName,
        graph,
        _rfPositions: positions,
      });
      setSaveStatus("Saved!");
      setTimeout(() => setSaveStatus(""), 3000);
    } catch (err: unknown) {
      console.error("Save failed:", err);
      setSaveStatus("Save failed.");
      setTimeout(() => setSaveStatus(""), 3000);
    }
  }, [nodes, edges, startNodeId, templateId, templateName]);

  return (
    <div className={styles.root}>
      {/* Toolbar */}
      <div className={styles.toolbar}>
        <Text className={styles.toolbarTitle} size={400}>
          Workflow Builder
        </Text>
        <Input
          className={styles.nameInput}
          value={templateName}
          onChange={(_, v) => setTemplateName(v.value)}
          placeholder="Template name"
        />
        <Button appearance="primary" onClick={onSave}>
          Save
        </Button>
        {saveStatus && <Text className={styles.saveStatus}>{saveStatus}</Text>}
      </div>

      {/* 3-column body */}
      <div className={styles.body}>
        {/* Left: node palette */}
        <NodePalette onDragStart={onDragStart} />

        {/* Centre: ReactFlow canvas */}
        <div className={styles.canvas}>
          <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onNodeClick={onNodeClick}
            onDrop={onDrop}
            onDragOver={onDragOver}
            onInit={(instance) => {
              rfInstance.current = instance as ReactFlowInstance<Node<WFNodeData>, Edge>;
            }}
            fitView
          >
            <Background />
            <Controls />
            <MiniMap />
          </ReactFlow>
        </div>

        {/* Right: property panel */}
        <div className={styles.propertyPanel}>
          <NodePropertyPanel
            node={selectedNode}
            isStart={selectedNodeId !== null && selectedNodeId === startNodeId}
            onUpdate={onUpdate}
            onMarkStart={onMarkStart}
            onDelete={onDelete}
          />
        </div>
      </div>
    </div>
  );
}

// ─── Public wrapper ───────────────────────────────────────────────────────────

export function WorkflowBuilderApp() {
  return (
    <FluentProvider theme={navyTheme}>
      <WorkflowBuilderAppInner />
    </FluentProvider>
  );
}
