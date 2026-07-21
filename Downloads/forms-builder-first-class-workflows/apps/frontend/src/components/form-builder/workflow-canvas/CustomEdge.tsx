import React, { FC } from 'react';
import { BaseEdge, EdgeLabelRenderer, EdgeProps, getSmoothStepPath } from 'reactflow';
import { WorkflowActionType } from '@/types/form-builder';
import { cn } from '@/lib/utils';
import { Plus } from 'lucide-react';

export interface CustomEdgeData {
  parentId: string | null;
  index: number;
  branch?: 'true' | 'false';
  onAddAction: (type: WorkflowActionType, context: { parentId: string | null; index: number; branch?: 'true' | 'false' }) => void;
  onMoveAction?: (actionId: string, context: { parentId: string | null; index: number; branch?: 'true' | 'false' }) => void;
}

export const CustomEdge: FC<EdgeProps<CustomEdgeData>> = ({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  style = {},
  markerEnd,
  data,
}) => {
  const [edgePath, labelX, labelY] = getSmoothStepPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
  });

  const [isDragOver, setIsDragOver] = React.useState(false);

  const onDragOver = (event: React.DragEvent) => {
    event.preventDefault();
    event.stopPropagation();
    event.dataTransfer.dropEffect = 'move';
    setIsDragOver(true);
  };

  const onDragLeave = () => {
    setIsDragOver(false);
  };

  const onDrop = (event: React.DragEvent) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragOver(false);

    const type = event.dataTransfer.getData('application/reactflow') as WorkflowActionType;
    if (type) {
      if (data?.onAddAction) {
        data.onAddAction(type, {
          parentId: data.parentId,
          index: data.index,
          branch: data.branch
        });
      } else {
        console.error('CustomEdge: onAddAction is missing in data', data);
      }
      return;
    }

    const moveId = event.dataTransfer.getData('application/reactflow-move');
    if (moveId) {
      if (data?.onMoveAction) {
        data.onMoveAction(moveId, {
          parentId: data.parentId,
          index: data.index,
          branch: data.branch
        });
      } else {
        console.error('CustomEdge: onMoveAction is missing in data', data);
      }
    }
  };

  return (
    <>
      <BaseEdge path={edgePath} markerEnd={markerEnd} style={style} />
      <EdgeLabelRenderer>
        <div
          style={{
            position: 'absolute',
            transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
            pointerEvents: 'all',
          }}
          className="nodrag nopan"
        >
          <div
            onDragOver={onDragOver}
            onDragLeave={onDragLeave}
            onDrop={onDrop}
            className={cn(
              "rounded-full flex items-center justify-center transition-all duration-200 border cursor-pointer",
              isDragOver 
                ? "bg-blue-500 border-blue-600 w-10 h-10 shadow-lg scale-110 z-50" 
                : "bg-white border-gray-300 w-6 h-6 hover:w-8 hover:h-8 hover:border-blue-400 hover:shadow-md z-10"
            )}
          >
             <Plus className={cn(
               "transition-all duration-200",
               isDragOver ? "text-white w-6 h-6" : "text-gray-400 w-4 h-4 group-hover:text-blue-500"
             )} />
          </div>
        </div>
      </EdgeLabelRenderer>
    </>
  );
};
