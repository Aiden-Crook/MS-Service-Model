import React, { useCallback, useEffect, useMemo, useState } from 'react';
import ReactFlow, {
  addEdge,
  ConnectionLineType,
  Panel,
  useNodesState,
  useEdgesState,
  Controls,
  Background,
  MiniMap,
  Node,
  Edge,
  MarkerType,
  Connection,
  useReactFlow,
  ReactFlowProvider,
  Position,
} from 'reactflow';
import 'reactflow/dist/style.css';
import dagre from 'dagre';
import { WorkflowAction, WorkflowActionType } from '@/types/form-builder';
import { CustomNode } from './workflow-canvas/CustomNode';
import { CustomEdge, CustomEdgeData } from './workflow-canvas/CustomEdge';
import { Button } from '@/components/ui/button';
import { Plus, Layout, ArrowDown, ArrowRight } from 'lucide-react';
import { UserAwareness } from '@/hooks/useRealtimeCollaboration';
import { usePlugins } from '@/lib/plugin-context';
import { Plugin } from '@/lib/plugin-service';

export interface WorkflowAddContext {
  parentId: string | null;
  index: number;
  branch?: 'true' | 'false';
}

interface WorkflowCanvasProps {
  actions: WorkflowAction[];
  onActionSelect: (actionId: string) => void;
  onActionDelete?: (actionId: string) => void;
  onActionUpdate?: (action: WorkflowAction) => void;
  onAddAction: (type: WorkflowActionType, context?: WorkflowAddContext) => void;
  onMoveAction?: (actionId: string, context: WorkflowAddContext) => void;
  users?: UserAwareness[];
  myId?: number | null;
}

const nodeTypes = {
  custom: CustomNode,
};

const edgeTypes = {
  'custom-edge': CustomEdge,
};

const customNodeWidth = 250;
const customNodeHeight = 80;
const terminalNodeWidth = 100;
const terminalNodeHeight = 40;

const getLayoutedElements = (nodes: Node[], edges: Edge[], direction = 'TB') => {
  const dagreGraph = new dagre.graphlib.Graph();
  dagreGraph.setDefaultEdgeLabel(() => ({}));
  
  const isHorizontal = direction === 'LR';
  dagreGraph.setGraph({ 
    rankdir: direction,
    // Increase separation for cleaner layout
    nodesep: isHorizontal ? 60 : 200,
    ranksep: isHorizontal ? 100 : 100,
  });

  nodes.forEach((node) => {
    const isTerminalNode = node.id === 'start' || node.id === 'end';
    const width = isTerminalNode ? terminalNodeWidth : customNodeWidth;
    const height = isTerminalNode ? terminalNodeHeight : customNodeHeight;
    dagreGraph.setNode(node.id, { width, height });
  });

  edges.forEach((edge) => {
    // Weight logic: prioritize 'true' path and main flow (undefined handle) to keep them straight
    // 'false' branch gets lower weight so it moves to the side
    const weight = edge.sourceHandle === 'false' ? 1 : 3;
    dagreGraph.setEdge(edge.source, edge.target, { weight });
  });

  dagre.layout(dagreGraph);

  const layoutedNodes = nodes.map((node) => {
    const nodeWithPosition = dagreGraph.node(node.id);
    node.targetPosition = isHorizontal ? Position.Left : Position.Top;
    node.sourcePosition = isHorizontal ? Position.Right : Position.Bottom;

    const isTerminalNode = node.id === 'start' || node.id === 'end';
    const width = isTerminalNode ? terminalNodeWidth : customNodeWidth;
    const height = isTerminalNode ? terminalNodeHeight : customNodeHeight;

    node.position = {
      x: nodeWithPosition.x - width / 2,
      y: nodeWithPosition.y - height / 2,
    };

    return node;
  });

  return { nodes: layoutedNodes, edges };
};

// Helper to create edge data
const createEdgeData = (parentId: string | null, index: number, branch?: 'true' | 'false'): Omit<CustomEdgeData, 'onAddAction' | 'onMoveAction'> => ({
  parentId,
  index,
  branch
});

const flattenWorkflow = (
  actions: WorkflowAction[],
  plugins: Plugin[] = [],
  parentId: string | null = null,
  nextSiblingId: string | null = null,
  branch?: 'true' | 'false'
): { nodes: Node[]; edges: Edge[] } => {
  let nodes: Node[] = [];
  let edges: Edge[] = [];

  actions.forEach((action, index) => {
    const isLast = index === actions.length - 1;
    const nextId = isLast ? nextSiblingId : actions[index + 1].id;

    // Resolve Label
    let label = action.config.title;
    if (!label) {
        const plugin = plugins.find(p => p.key === action.type);
        if (plugin) {
            label = plugin.name;
        } else {
            label = (action.type || 'action').replace(/_/g, ' ');
        }
    }

    // Create Node
    const node: Node = {
      id: action.id,
      type: 'custom',
      data: { 
        label,
        action: action,
        onEdit: () => {}, // Will be injected by wrapper
      },
      position: { x: 0, y: 0 }, // Layout will handle this
    };
    nodes.push(node);

    // Logic for connections
    
    // Case: Condition
    if (['condition', 'filter', 'compare'].includes(action.type)) {
      // Branch True
      const trueBranch = flattenWorkflow(action.children || [], plugins, action.id, nextId, 'true');
      nodes = [...nodes, ...trueBranch.nodes];
      edges = [...edges, ...trueBranch.edges];
      
      // Connect Condition -> First True Child
      if (action.children && action.children.length > 0) {
        edges.push({
          id: `${action.id}-true`,
          source: action.id,
          sourceHandle: 'true',
          target: action.children[0].id,
          label: 'Yes',
          type: 'custom-edge',
          data: createEdgeData(action.id, 0, 'true'),
          markerEnd: { type: MarkerType.ArrowClosed },
          style: { stroke: '#22c55e' },
        });
      } else if (nextId) {
         // Empty true branch -> goes directly to next
         edges.push({
            id: `${action.id}-true-empty`,
            source: action.id,
            sourceHandle: 'true',
            target: nextId,
            label: 'Yes',
            type: 'custom-edge',
            data: createEdgeData(action.id, 0, 'true'),
            style: { stroke: '#22c55e', strokeDasharray: '5 5' },
         });
      }

      // Branch False
      const falseBranch = flattenWorkflow(action.elseChildren || [], plugins, action.id, nextId, 'false');
      nodes = [...nodes, ...falseBranch.nodes];
      edges = [...edges, ...falseBranch.edges];

      // Connect Condition -> First False Child
      if (action.elseChildren && action.elseChildren.length > 0) {
        edges.push({
          id: `${action.id}-false`,
          source: action.id,
          sourceHandle: 'false',
          target: action.elseChildren[0].id,
          label: 'No',
          type: 'custom-edge',
          data: createEdgeData(action.id, 0, 'false'),
          markerEnd: { type: MarkerType.ArrowClosed },
          style: { stroke: '#ef4444' },
        });
      } else if (nextId) {
        // Empty false branch -> goes directly to next
        edges.push({
            id: `${action.id}-false-empty`,
            source: action.id,
            sourceHandle: 'false',
            target: nextId,
            label: 'No',
            type: 'custom-edge',
            data: createEdgeData(action.id, 0, 'false'),
            style: { stroke: '#ef4444', strokeDasharray: '5 5' },
         });
      }

    } else if (action.type === 'loop') {
       const loopBranch = flattenWorkflow(action.children || [], plugins, action.id, action.id, undefined); // Loop children are just children, no specific branch name usually, but let's say undefined or treat as direct children
       // Actually for loop, children are just "children".
       nodes = [...nodes, ...loopBranch.nodes];
       edges = [...edges, ...loopBranch.edges];

       if (action.children && action.children.length > 0) {
         edges.push({
            id: `${action.id}-loop-start`,
            source: action.id,
            target: action.children[0].id,
            type: 'custom-edge',
            data: createEdgeData(action.id, 0), // Parent is Loop
            markerEnd: { type: MarkerType.ArrowClosed },
         });
       } else {
           // Empty loop - add placeholder node to allow dropping
           const placeholderId = `${action.id}-placeholder`;
           nodes.push({
             id: placeholderId,
             type: 'input', // Using input as it's a simple node type
             data: { label: 'Drop Action Here', isPlaceholder: true, parentId: action.id, index: 0 },
             position: { x: 0, y: 0 },
             style: { 
               width: 150, 
               height: 40, 
               opacity: 0.7, 
               border: '2px dashed #94a3b8', 
               borderRadius: '8px',
               fontSize: 12, 
               display: 'flex', 
               justifyContent: 'center', 
               alignItems: 'center',
               background: '#f1f5f9',
               color: '#64748b'
             }
           });

           edges.push({
              id: `${action.id}-loop-start`,
              source: action.id,
              target: placeholderId,
              type: 'custom-edge',
              data: createEdgeData(action.id, 0),
              markerEnd: { type: MarkerType.ArrowClosed },
              style: { strokeDasharray: '5 5' }
           });
       }

       // Connection to next (when loop finishes)
       if (nextId) {
          edges.push({
             id: `${action.id}-loop-end`,
             source: action.id,
             sourceHandle: 'false', // Assuming custom node has a specific handle for "Done" or default bottom
             target: nextId,
             label: 'Done',
             type: 'custom-edge',
             data: createEdgeData(parentId, index + 1, branch), // This edge connects Loop to Next Sibling. It represents inserting AFTER the loop.
             style: { strokeDasharray: '5 5' },
          });
       }

    } else if (action.type === 'goto') {
      // Visual connection for the jump
      if (action.config.targetStepId) {
         edges.push({
            id: `${action.id}-goto`,
            source: action.id,
            target: action.config.targetStepId,
            type: 'smoothstep',
            style: { stroke: '#6366f1', strokeDasharray: '5 5' },
            markerEnd: { type: MarkerType.ArrowClosed },
            animated: true,
         });
      }

      // Structural connection to next
      if (nextId) {
        edges.push({
          id: `${action.id}-next`,
          source: action.id,
          target: nextId,
          type: 'custom-edge',
          data: createEdgeData(parentId, index + 1, branch),
          markerEnd: { type: MarkerType.ArrowClosed },
        });
      }

    } else {
      // Normal Node
      // Connect to Next
      if (nextId) {
        edges.push({
          id: `${action.id}-next`,
          source: action.id,
          target: nextId,
          type: 'custom-edge',
          data: createEdgeData(parentId, index + 1, branch),
          markerEnd: { type: MarkerType.ArrowClosed },
        });
      }
    }
  });

  return { nodes, edges };
};


function WorkflowCanvasContent({ actions, onActionSelect, onAddAction, onMoveAction, users, myId }: WorkflowCanvasProps) {
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [layoutDirection, setLayoutDirection] = useState<'TB' | 'LR'>('TB');
  const { fitView, screenToFlowPosition, getNodes } = useReactFlow();
  const { plugins } = usePlugins();

  const onDragOver = useCallback((event: React.DragEvent) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
  }, []);

  const onDrop = useCallback(
    (event: React.DragEvent) => {
      event.preventDefault();

      const type = event.dataTransfer.getData('application/reactflow') as WorkflowActionType;
      const moveId = event.dataTransfer.getData('application/reactflow-move');

      // check if the dropped element is valid
      if ((typeof type === 'undefined' || !type) && !moveId) {
        return;
      }

      const position = screenToFlowPosition({
        x: event.clientX,
        y: event.clientY,
      });

      // Check if dropped on a placeholder node
      const currentNodes = getNodes();
      const droppedOnPlaceholder = currentNodes.find(n => {
        if (n.data?.isPlaceholder) {
           const nWidth = 150;
           const nHeight = 40;
           return position.x >= n.position.x && position.x <= n.position.x + nWidth &&
                  position.y >= n.position.y && position.y <= n.position.y + nHeight;
        }
        return false;
      });

      if (droppedOnPlaceholder) {
         if (moveId && onMoveAction) {
            onMoveAction(moveId, { 
                parentId: droppedOnPlaceholder.data.parentId, 
                index: droppedOnPlaceholder.data.index 
            });
         } else if (type) {
             onAddAction(type, { 
                parentId: droppedOnPlaceholder.data.parentId, 
                index: droppedOnPlaceholder.data.index 
             });
         }
         return;
      }

      // If dropped on canvas (not on edge/placeholder), append to end of root
      if (moveId && onMoveAction) {
          onMoveAction(moveId, { parentId: null, index: actions.length });
      } else if (type) {
          onAddAction(type, { parentId: null, index: actions.length });
      }
    },
    [onAddAction, onMoveAction, actions.length, screenToFlowPosition, getNodes]
  );

  const onLayout = useCallback(
    (direction = 'TB') => {
      const { nodes: layoutedNodes, edges: layoutedEdges } = getLayoutedElements(
        nodes,
        edges,
        direction
      );

      setNodes([...layoutedNodes]);
      setEdges([...layoutedEdges]);
      
      window.requestAnimationFrame(() => {
        fitView();
      });
    },
    [nodes, edges, setNodes, setEdges, fitView]
  );

  // 1. Create Base Nodes/Edges from Actions (Structure)
  const { baseNodes, baseEdges } = useMemo(() => {
    const startNode: Node = {
      id: 'start',
      type: 'input',
      data: { label: 'Start' },
      position: { x: 0, y: 0 },
      // Base styles that don't depend on users
      style: { 
        width: 100,
        height: 40,
      },
    };

    const { nodes: flowNodes, edges: flowEdges } = flattenWorkflow(actions, plugins, null, 'end');
    
    // Inject handlers to edges
    const interactiveEdges = flowEdges.map(e => ({
      ...e,
      data: {
        ...e.data,
        onAddAction,
        onMoveAction
      }
    }));

    // Connect Start to first action
    let startEdges: Edge[] = [];
    if (actions.length > 0) {
      startEdges.push({
        id: 'start-first',
        source: 'start',
        target: actions[0].id,
        type: 'custom-edge',
        data: {
            parentId: null,
            index: 0,
            onAddAction,
            onMoveAction
        },
        markerEnd: { type: MarkerType.ArrowClosed },
      });
    } else {
        startEdges.push({
            id: 'start-end',
            source: 'start',
            target: 'end',
            type: 'custom-edge',
            data: {
                parentId: null,
                index: 0,
                onAddAction,
                onMoveAction
            },
            style: { strokeDasharray: '5 5' }
        });
    }

    const endNode: Node = {
        id: 'end',
        type: 'output',
        data: { label: 'End' },
        position: { x: 0, y: 0 },
        style: { width: 100, height: 40 }
    };

    return { 
        baseNodes: [startNode, ...flowNodes, endNode], 
        baseEdges: [...startEdges, ...interactiveEdges] 
    };
  }, [actions, plugins, onAddAction, onMoveAction]);

  // 2. Calculate Layout (positions) - Only when structure changes
  const { nodes: layoutedNodes, edges: layoutedEdges } = useMemo(() => {
      // Clone nodes to avoid mutating baseNodes in dagre layout
      const nodesToLayout = baseNodes.map(n => ({...n}));
      const edgesToLayout = baseEdges.map(e => ({...e}));
      return getLayoutedElements(nodesToLayout, edgesToLayout, layoutDirection);
  }, [baseNodes, baseEdges, layoutDirection]);

  // 3. Apply Dynamic Data (Presence, Selection)
  useEffect(() => {
    const triggerLockedBy = users?.find(u => u.selection === 'trigger' && u.id !== myId && myId !== null);
    
    const finalNodes = layoutedNodes.map(node => {
      if (node.id === 'start') {
        return {
          ...node,
          style: {
            ...node.style,
            background: triggerLockedBy ? '#94a3b8' : '#10b981', 
            color: 'white', 
            border: triggerLockedBy ? `2px solid ${triggerLockedBy.color}` : 'none', 
            borderRadius: '20px',
            fontSize: 12,
            fontWeight: 'bold',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            cursor: triggerLockedBy ? 'not-allowed' : 'pointer',
            boxShadow: triggerLockedBy ? `0 0 0 2px ${triggerLockedBy.color}40` : 'none'
          },
          draggable: !triggerLockedBy
        };
      }

      if (node.id === 'end') {
        return {
            ...node,
            style: {
              ...node.style,
              background: '#64748b', 
              color: 'white', 
              border: 'none', 
              borderRadius: '20px',
              fontSize: 12,
              fontWeight: 'bold',
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center'
            }
        };
      }

      // Custom Nodes
      const lockedBy = users?.find(u => u.selection === node.id && u.id !== myId && myId !== null);
      return {
        ...node,
        data: {
          ...node.data,
          onEdit: lockedBy ? () => {} : onActionSelect,
          lockedBy: lockedBy ? { name: lockedBy.name, color: lockedBy.color } : undefined
        }
      };
    });

    setNodes(finalNodes);
    setEdges(layoutedEdges);
  }, [layoutedNodes, layoutedEdges, users, myId, onActionSelect]);

  // Auto fit view on initial load
  useEffect(() => {
      if (nodes.length > 0) {
          window.requestAnimationFrame(() => fitView());
      }
  }, [nodes.length, fitView]);

  const onNodeClick = useCallback((event: React.MouseEvent, node: Node) => {
      if (node.id === 'start') {
          const triggerLockedBy = users?.find(u => u.selection === 'trigger' && u.id !== myId && myId !== null);
          if (!triggerLockedBy) {
             onActionSelect('trigger'); 
          }
      } else if (node.id !== 'end') {
          const lockedBy = users?.find(u => u.selection === node.id && u.id !== myId && myId !== null);
          if (!lockedBy) {
            onActionSelect(node.id);
          }
      }
  }, [onActionSelect, users, myId]);

  return (
    <div className="h-full w-full bg-slate-50">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        connectionLineType={ConnectionLineType.SmoothStep}
        fitView
        attributionPosition="bottom-right"
        minZoom={0.5}
        maxZoom={1.5}
        onDragOver={onDragOver}
        onDrop={onDrop}
        onNodeClick={onNodeClick}
        nodesDraggable={false}
        nodesConnectable={false}
        panOnScroll={false}
        zoomOnScroll={true}
        zoomOnDoubleClick={true}
        panOnDrag={true}
        selectionOnDrag={true}
      >
        <Controls />
        <MiniMap />
        <Background color="#cbd5e1" gap={16} />
        <Panel position="top-right" className="flex gap-2">
          <Button 
            onClick={() => setLayoutDirection('TB')} 
            size="sm" 
            variant={layoutDirection === 'TB' ? 'default' : 'outline'}
            className="gap-2"
            title="Vertical Layout"
          >
            <ArrowDown className="w-4 h-4" />
          </Button>
          <Button 
            onClick={() => setLayoutDirection('LR')} 
            size="sm" 
            variant={layoutDirection === 'LR' ? 'default' : 'outline'}
            className="gap-2"
            title="Horizontal Layout"
          >
            <ArrowRight className="w-4 h-4" />
          </Button>
          <Button onClick={() => onLayout(layoutDirection)} size="sm" variant="outline" className="gap-2">
            <Layout className="w-4 h-4" />
            Auto Layout
          </Button>
        </Panel>
      </ReactFlow>
    </div>
  );
}

export function WorkflowCanvas(props: WorkflowCanvasProps) {
  return (
    <ReactFlowProvider>
      <WorkflowCanvasContent {...props} />
    </ReactFlowProvider>
  );
}
