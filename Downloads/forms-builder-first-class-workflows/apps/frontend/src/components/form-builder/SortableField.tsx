'use client';

import { memo, useMemo, CSSProperties } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical, Copy, Trash } from 'lucide-react';
import { FormField } from '@/components/form-builder/FormField';
import { ConditionIndicator } from '@/components/form-builder/ConditionIndicator';
import { ErrorBoundary } from '@/components/ui/error-boundary';
import { useCollaborativeContext } from '@/lib/collaborative-context';

interface SortableFieldProps {
  field: any;
  columnId?: string;
  sectionId?: string;
  isPreviewMode: boolean;
  isDragging?: boolean;
  isSelected: boolean;
  validationErrors: string[];
  showValidation: boolean;
  onSelect: (type: 'page' | 'section' | 'field', id: string) => void;
  onDuplicate?: (type: 'field', id: string) => void;
  onDelete?: (type: 'field', id: string) => void;
  submission?: Record<string, any>;
}

export const SortableField = memo(function SortableField({ 
  field, 
  columnId, 
  sectionId, 
  isPreviewMode, 
  isDragging: externalIsDragging,
  isSelected,
  validationErrors,
  showValidation,
  onSelect,
  onDuplicate,
  onDelete,
  submission
}: SortableFieldProps) {
  const sortableData = useMemo(() => ({
    type: 'field',
    field,
    columnId,
    sectionId,
    index: field.order
  }), [field, columnId, sectionId]);

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging: internalIsDragging,
  } = useSortable({ 
    id: field.id,
    data: sortableData
  });

  const { users, myId } = useCollaborativeContext();
  // Only lock if someone else selected it AND we have our own ID (to prevent self-lock during init)
  const remoteSelector = users.find(u => u.selection === field.id && u.id !== myId && myId !== null);

  const isLocked = !!remoteSelector;
  const isDragging = externalIsDragging || internalIsDragging;

  const style: CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition: isDragging ? 'none' : transition,
    ...(remoteSelector && !isPreviewMode ? {
        outlineColor: remoteSelector.color,
        outlineWidth: '2px',
        outlineStyle: 'solid',
        zIndex: 10,
        cursor: 'not-allowed'
    } : {})
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`${isDragging ? 'opacity-50 shadow-lg scale-105 z-50' : ''} transition-all duration-200 relative`}
      onClick={(e) => {
        e.stopPropagation();
        if (!isLocked) {
          onSelect('field', field.id);
        }
      }}
    >
      {/* Locking Overlay */}
      {isLocked && !isPreviewMode && (
        <div className="absolute inset-0 bg-gray-100/20 z-30 pointer-events-none" />
      )}

      <div className="relative group cursor-pointer">
        {/* Remote User Name Tag */}
        {!isPreviewMode && remoteSelector && (
          <div 
              className="absolute right-0 top-[-24px] px-2 py-0.5 text-xs text-white rounded-t-md z-20 shadow-sm font-medium flex items-center gap-1"
              style={{ backgroundColor: remoteSelector.color }}
          >
              <span className="w-2 h-2 bg-white rounded-full animate-pulse" />
              {remoteSelector.name} (Editing)
          </div>
        )}

        {/* Drag Handle and Actions */}
        {!isPreviewMode && !isLocked && (
          <div className="absolute right-2 top-2 opacity-0 group-hover:opacity-100 transition-opacity flex items-center z-20 bg-white shadow-sm border border-gray-200 rounded-md p-0.5">
            {field.conditions && field.conditions.length > 0 && (
                <ConditionIndicator conditions={field.conditions} />
            )}
            <div
              {...attributes}
              {...listeners}
              className="cursor-move text-gray-400 hover:text-gray-600 p-1 rounded hover:bg-gray-100 border-r border-gray-100 mr-1"
              title="Drag to move"
            >
              <GripVertical className="h-4 w-4" />
            </div>
             <button
              type="button"
              className="cursor-pointer text-gray-400 hover:text-blue-600 p-1 rounded hover:bg-blue-50 mr-1"
              title="Duplicate field"
              onClick={(e) => {
                e.stopPropagation();
                onDuplicate?.('field', field.id);
              }}
            >
              <Copy className="h-4 w-4" />
            </button>
            <button
              type="button"
              className="cursor-pointer text-gray-400 hover:text-red-600 p-1 rounded hover:bg-red-50"
              title="Delete field"
              onClick={(e) => {
                e.stopPropagation();
                onDelete?.('field', field.id);
              }}
            >
              <Trash className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Field Content - right padding reserves space for the absolutely-positioned
            drag/duplicate/delete toolbar above, so wide content (e.g. a horizontal radio
            group) wraps instead of rendering underneath those icons. */}
        <div className={!isPreviewMode ? 'pr-24' : ''}>
          <ErrorBoundary
            fallback={
              <div className="bg-yellow-50 border border-yellow-300 rounded p-3 text-sm">
                <p className="text-yellow-900 font-medium">⚠️ Field Error: {field.label || field.name}</p>
                <p className="text-yellow-700 text-xs mt-1">Type: {field.type}</p>
                <p className="text-yellow-600 text-xs mt-1">This field has an error and cannot render properly.</p>
                {!isPreviewMode && (
                  <div className="mt-2 flex gap-2">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        // Convert to a safe label field
                        const safeField = {
                          ...field,
                          type: 'label',
                          label: `⚠️ Converted from broken ${field.type}: ${field.label || field.name}`,
                          properties: {
                            ...field.properties,
                            originalType: field.type
                          }
                        };
                        // Trigger update through parent
                        window.dispatchEvent(new CustomEvent('convertBrokenField', { 
                          detail: { fieldId: field.id, safeField } 
                        }));
                      }}
                      className="px-2 py-1 bg-blue-600 text-white text-xs rounded hover:bg-blue-700"
                    >
                      Convert to Label
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        if (confirm(`Delete broken field "${field.label || field.name}"?`)) {
                          onDelete?.('field', field.id);
                        }
                      }}
                      className="px-2 py-1 bg-red-600 text-white text-xs rounded hover:bg-red-700"
                    >
                      Delete
                    </button>
                  </div>
                )}
              </div>
            }
          >
            <FormField
              field={field}
              isSelected={isSelected}
              isPreview={isPreviewMode}
              validationErrors={validationErrors}
              showValidation={showValidation}
              submission={submission}
              onSelect={onSelect}
              fieldId={field.id}
            />
          </ErrorBoundary>
        </div>
      </div>
    </div>
  );
}, (prevProps, nextProps) => {
  // Custom comparison function for better performance
  return (
    prevProps.field === nextProps.field &&
    prevProps.isPreviewMode === nextProps.isPreviewMode &&
    prevProps.isDragging === nextProps.isDragging &&
    prevProps.isSelected === nextProps.isSelected &&
    prevProps.showValidation === nextProps.showValidation &&
    prevProps.validationErrors === nextProps.validationErrors &&
    prevProps.submission === nextProps.submission &&
    // Only re-render if the handlers change (which shouldn't happen often if useCallback is used)
    prevProps.onSelect === nextProps.onSelect &&
    prevProps.onDuplicate === nextProps.onDuplicate &&
    prevProps.onDelete === nextProps.onDelete
  );
});
