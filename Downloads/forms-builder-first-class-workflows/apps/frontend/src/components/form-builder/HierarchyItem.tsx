'use client';

import { useMemo } from 'react';
import { FileText, Layout, Database, Type, Plus, Minus, Lock, MessageSquare } from 'lucide-react';
import { useDraggable, useDroppable } from '@dnd-kit/core';
import { TreeNode } from '@/types/form-builder';
import { cn as importedCn } from '@/lib/utils';
const cn = importedCn || ((...args: any[]) => args.filter(Boolean).join(' '));

interface HierarchyItemProps {
  node: TreeNode;
  level: number;
  expandedNodes: Set<string>;
  toggleExpanded: (id: string) => void;
  selectElement: (type: 'page' | 'section' | 'column' | 'field' | 'answer', id: string) => void;
  selectedElement?: { type: string; id: string };
  lockedBy?: { name: string; color: string };
  isLocked?: boolean;
}

export function HierarchyItem({
  node,
  level,
  expandedNodes,
  toggleExpanded,
  selectElement,
  selectedElement,
  lockedBy,
  isLocked
}: HierarchyItemProps) {
  const isExpanded = expandedNodes.has(node.id);
  const isSelected = selectedElement?.id === node.id;
  const hasChildren = node.children && node.children.length > 0;

  const draggableData = useMemo(() => ({
    type: node.type,
    originalId: node.id,
    fieldType: node.type === 'field' ? (node.data as Record<string, unknown>)?.type as string : undefined,
  }), [node.id, node.type, node.data]);

  const droppableData = useMemo(() => ({
    type: node.type,
    originalId: node.id,
    sectionId: node.type === 'section' ? node.id : undefined,
    columnId: node.type === 'column' ? node.id : undefined,
  }), [node.id, node.type]);

  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: `hierarchy-drag-${node.id}`,
    data: draggableData,
    disabled: isLocked || node.type === 'answer',
  });

  const { setNodeRef: setDroppableNodeRef, isOver } = useDroppable({
    id: `hierarchy-drop-${node.id}`,
    data: droppableData,
    disabled: isLocked || node.type === 'answer',
  });

  const style = transform ? {
    transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`,
  } : undefined;

  const getIcon = () => {
    switch (node.type) {
      case 'page':
        return <FileText className="h-4 w-4 mr-2 text-blue-600" />;
      case 'section':
        return <Layout className="h-4 w-4 mr-2 text-green-600" />;
      case 'column':
        return <Database className="h-4 w-4 mr-2 text-orange-600" />;
      case 'field':
        return <Type className="h-4 w-4 mr-2 text-purple-600" />;
      case 'answer':
        return <MessageSquare className="h-4 w-4 mr-2 text-emerald-500" />;
      default:
        return null;
    }
  };

  return (
    <div>
      <div
        ref={setDroppableNodeRef}
        className={cn(
          "relative",
          isOver && !isLocked && "bg-blue-50 ring-2 ring-blue-400 ring-inset rounded-sm"
        )}
      >
        <div
          ref={setNodeRef}
          {...listeners}
          {...attributes}
          role="treeitem"
          aria-expanded={hasChildren ? isExpanded : undefined}
          aria-selected={isSelected}
          tabIndex={0}
          className={cn(
            "flex items-center py-1 px-2 transition-colors relative group",
            isLocked ? "cursor-not-allowed opacity-70" : "hover:bg-gray-100 cursor-pointer",
            isSelected && "bg-blue-100 text-blue-900",
            !isSelected && "text-gray-700",
            isDragging && "opacity-50",
            isLocked && "bg-gray-50"
          )}
          style={{ 
            paddingLeft: `${level * 16 + 8}px`,
            ...style,
            ...(lockedBy ? { borderColor: lockedBy.color, borderWidth: '1px', borderStyle: 'dashed' } : {})
          }}
          onClick={() => {
            if (!isLocked) {
              selectElement(node.type, node.id);
            }
          }}
          onKeyDown={(e) => {
            if (!isLocked && (e.key === 'Enter' || e.key === ' ')) {
              e.preventDefault();
              selectElement(node.type, node.id);
            }
          }}
        >
          {lockedBy && (
            <div 
              className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center pointer-events-none"
              title={`Locked by ${lockedBy.name}`}
            >
              <Lock className="h-3 w-3 mr-1" style={{ color: lockedBy.color }} />
              <span className="text-[10px] font-medium" style={{ color: lockedBy.color }}>
                {lockedBy.name}
              </span>
            </div>
          )}

          {hasChildren ? (
            <button
              onClick={(e) => {
                e.stopPropagation();
                toggleExpanded(node.id);
              }}
              aria-label={isExpanded ? 'Collapse' : 'Expand'}
              className="mr-1 p-0.5 hover:bg-gray-200 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {isExpanded ? (
                <Minus className="h-3 w-3 text-gray-500" />
              ) : (
                <Plus className="h-3 w-3 text-gray-500" />
              )}
            </button>
          ) : (
            <div className="w-4 mr-1" />
          )}

          {getIcon()}
          <span className="text-sm truncate max-w-[120px]" title={node.name}>{node.name}</span>
        </div>
      </div>

      {isExpanded && node.children && (
        <div role="group">
          {node.children.map(child => (
            <HierarchyItem
              key={child.id}
              node={child}
              level={level + 1}
              expandedNodes={expandedNodes}
              toggleExpanded={toggleExpanded}
              selectElement={selectElement}
              selectedElement={selectedElement}
              lockedBy={undefined}
              isLocked={isLocked}
            />
          ))}
        </div>
      )}
    </div>
  );
}
