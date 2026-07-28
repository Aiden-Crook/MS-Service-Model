'use client';

import { useState, Fragment, useMemo, useCallback, memo, useEffect, useRef } from 'react';
import { ChevronLeft, ChevronRight, Eye, EyeOff, Plus, GripHorizontal, Trash, MoreHorizontal, Sparkles, Check, Monitor, Smartphone } from 'lucide-react';
import { useFormBuilder } from '@/lib/form-builder-context';
import { useCollaborativeContext } from '@/lib/collaborative-context';
import { CollaborativeCursors } from '@/components/form-builder/CollaborativeCursors';
import { CommentsOverlay } from '@/components/form-builder/CommentsOverlay';
import { useI18n } from '@/lib/i18n-context';
import { checkConditions } from '@/lib/condition-utils';
import { groupColumnsByRow, getColumnStyle } from '@/utils/form-utils';
import { sanitizeFormHtml } from '@/lib/sanitize-html';
import { cn as importedCn } from '@/lib/utils';
import { FormField } from '@/components/form-builder/FormField';
import { SortableField } from '@/components/form-builder/SortableField';
import { FormColumn, FormSection, FormSchema, FormField as IFormField } from '@/types/form-builder';
import { ErrorBoundary } from '@/components/ui/error-boundary';
import {
  useDroppable,
  DragOverlay,
  useDndContext,
} from '@dnd-kit/core';
import {
  SortableContext,
  verticalListSortingStrategy,
  horizontalListSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

// Fix for ReferenceError: cn is not defined
// This happens if @/lib/utils is not resolving correctly or has circular dependencies
const cn = importedCn || ((...args: any[]) => args.filter(Boolean).join(' '));
if (!importedCn) {
  console.error('CanvasPanel: cn is undefined from @/lib/utils, using fallback');
}

const EMPTY_ERRORS: string[] = [];

const DropZone = ({
  id,
  data,
  isActive,
  orientation = 'vertical',
  className = '',
  onAddClick
}: {
  id: string;
  data: Record<string, any>;
  isActive: boolean;
  orientation?: 'vertical' | 'horizontal';
  className?: string;
  onAddClick?: () => void;
}) => {
  const { t } = useI18n();
  const { setNodeRef, isOver } = useDroppable({
    id,
    data: useMemo(() => ({ type: 'dropzone', ...data }), [data])
  });

  if (!isActive) {
    if (onAddClick) {
      return (
        <div
          className={`relative flex items-center justify-center z-10 ${
            orientation === 'vertical'
              ? 'w-4 hover:w-6 -mx-2 transition-all duration-200 cursor-pointer self-stretch'
              : 'h-4 hover:h-6 -my-2 transition-all duration-200 cursor-pointer w-full'
          } group/dropzone ${className}`}
        >
          <button
            onClick={(e) => {
              e.stopPropagation();
              onAddClick();
            }}
            className="opacity-0 group-hover/dropzone:opacity-100 bg-primary text-primary-foreground rounded-full p-0.5 shadow-sm transform scale-0 group-hover/dropzone:scale-100 transition-all duration-200 hover:bg-primary/90"
            title={t('insert_here')}
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
      );
    }
    return null;
  }

  return (
    <div
      ref={setNodeRef}
      className={`flex items-center justify-center ${
        orientation === 'vertical'
          ? 'w-8 h-auto mx-0 self-stretch z-10 cursor-pointer'
          : 'w-full h-8 my-1 z-10 cursor-pointer'
      } ${className}`}
    >
      <div className={`rounded-full transition-all duration-200 ${
        isOver
          ? (orientation === 'vertical' ? 'w-2 h-full bg-primary shadow-lg scale-110' : 'w-full h-2 bg-primary shadow-lg scale-105')
          : (orientation === 'vertical' ? 'w-1 h-full bg-primary/50 hover:bg-primary/60' : 'w-full h-1 bg-primary/50 hover:bg-primary/60')
      }`} />
    </div>
  );
};

const SortableColumn = memo(function SortableColumn({
  column,
  sectionId,
  pageId,
  isPreviewMode,
  activeId,
  activeDragType,
  selectedElement,
  onSelect,
  validationErrorsState,
  showValidation,
  schema,
  onDuplicate,
  onDelete,
  onResize
}: {
  column: FormColumn;
  sectionId: string;
  pageId: string;
  isPreviewMode: boolean;
  activeId: string | null;
  activeDragType: string | undefined;
  selectedElement: { id: string; type: string } | null;
  onSelect: (type: 'page' | 'section' | 'column' | 'field', id: string) => void;
  validationErrorsState: Record<string, string[]>;
  showValidation: boolean;
  schema: FormSchema;
  onDuplicate: (type: 'page' | 'section' | 'column' | 'field', id: string) => void;
  onDelete: (type: 'page' | 'section' | 'column' | 'field', id: string) => void;
  onResize: (columnId: string, newWidth: string) => void;
}) {
  const { t } = useI18n();
  const { users, myId } = useCollaborativeContext();
  const sortableData = useMemo(() => ({ type: 'column', column }), [column]);

  const remoteSelector = users.find(u => u.selection === column.id && u.id !== myId && myId !== null);

  // Resize logic
  const [isResizing, setIsResizing] = useState(false);

  const handleResizeStart = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsResizing(true);

    const startX = e.clientX;
    const element = (e.target as HTMLElement).closest('.sortable-column') as HTMLElement;
    const startWidth = element?.offsetWidth || 200;

    const handleMouseMove = (moveEvent: MouseEvent) => {
      const currentX = moveEvent.clientX;
      const diff = currentX - startX;
      const newWidth = Math.max(50, startWidth + diff); 
      
      if (element) {
        element.style.flex = `0 0 ${newWidth}px`;
        element.style.maxWidth = `${newWidth}px`;
      }
    };

    const handleMouseUp = (upEvent: MouseEvent) => {
      const finalX = upEvent.clientX;
      const diff = finalX - startX;
      const newWidth = Math.max(50, startWidth + diff);
      onResize(column.id, `${newWidth}px`);
      
      setIsResizing(false);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
      document.body.style.cursor = 'default';
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    document.body.style.cursor = 'col-resize';
  };

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: column.id, data: sortableData, disabled: isResizing }); // Disable sort drag when resizing

  // Memoize field IDs to prevent infinite loop
  const fieldIds = useMemo(() => (column.fields || []).filter(f => f && f.id).map((f: IFormField) => f.id), [column.fields]);

  const style = {
    transform: CSS.Transform.toString(transform),
    transition: isResizing ? 'none' : transition, // Disable transition during resize
    ...getColumnStyle(column.width),
    ...(remoteSelector && !isPreviewMode ? {
      outlineColor: remoteSelector.color,
      outlineWidth: '2px',
      outlineStyle: 'solid' as any,
      zIndex: 10
    } : {})
  };


  const isColumnSelected = selectedElement?.id === column.id && selectedElement?.type === 'column';

  // Filter fields for preview mode
  const visibleFields = useMemo(() => {
    const fields = column.fields || [];
    if (!isPreviewMode) return fields.filter(f => f && f.id);
    
    // In preview mode, filter based on conditions
    return fields.filter((field: IFormField) => {
      if (!field || !field.id) return false;
      
      try {
        return checkConditions(field.conditions || [], {}, schema);
      } catch (error) {
        console.error(`[CanvasPanel] Error checking conditions for field ${field.name || field.id || 'unknown'}:`, error);
        // Show field by default if condition check fails
        return true;
      }
    });
  }, [column.fields, isPreviewMode, schema]);

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`px-2 mb-4 relative group sortable-column ${isDragging ? 'z-50' : ''}`}
    >
      <div
        className={`space-y-4 p-3 rounded-md transition-colors border-2 border-dashed h-full ${
          isDragging ? 'opacity-50 border-primary bg-accent shadow-lg' :
          isColumnSelected ? 'bg-accent border-primary' :
          'border-transparent hover:border-border'
        }`}
        onClick={(e) => {
          e.stopPropagation();
          onSelect('column', column.id);
        }}
      >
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

        {/* Column Header / Drag Handle */}
        {!isPreviewMode && (
           <div className="absolute top-2 right-2 z-20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1">
                 <div
                    {...attributes}
                    {...listeners}
                    className="cursor-move text-gray-400 hover:text-gray-600 p-1 rounded hover:bg-gray-100 bg-white shadow-sm border border-gray-200"
                    title={t('drag_reorder_column')}
                 >
                    <GripHorizontal className="h-4 w-4" />
                 </div>
                 <button
                    className="cursor-pointer text-gray-400 hover:text-red-600 p-1 rounded hover:bg-red-50 bg-white shadow-sm border border-gray-200"
                    title={t('delete_column')}
                    onClick={(e) => {
                      e.stopPropagation();
                      onDelete('column', column.id);
                    }}
                 >
                    <Trash className="h-4 w-4" />
                 </button>
           </div>
        )}

        {/* Resize Handle */}
        {!isPreviewMode && (
          <div 
            className="absolute right-0 top-0 bottom-0 w-1 cursor-col-resize hover:bg-blue-500 hover:opacity-50 z-30 transition-colors"
            onMouseDown={handleResizeStart}
            title={t('resize_column')}
          />
        )}
        
        {/* Title Area */}
        {column.title ? (
            <div className="text-sm font-medium text-gray-700 pb-2">
                {column.title}
                {column.helpText && (
                <span className="ml-2 text-xs text-gray-500" title={column.helpText}>
                    ⓘ
                </span>
                )}
            </div>
        ) : (
            <div className="h-2"></div>
        )}

        <SortableContext
          items={fieldIds}
          strategy={verticalListSortingStrategy}
        >
          <div className="space-y-1 min-h-[50px]">
            <DropZone
              id={`drop-field-${column.id}-0`}
              data={{
                type: 'field-dropzone',
                columnId: column.id,
                sectionId: sectionId,
                index: 0
              }}
              isActive={!!activeDragType && (activeDragType === 'field' || activeDragType === 'component')}
              orientation="horizontal"
              className="h-2"
            />
            {visibleFields
              .sort((a: IFormField, b: IFormField) => (a.order || 0) - (b.order || 0))
              .map((field: IFormField, index: number) => (
                <Fragment key={`${column.id}-${field.id}`}>
                  <SortableField
                    field={field}
                    columnId={column.id}
                    sectionId={sectionId}
                    isPreviewMode={isPreviewMode}
                    isDragging={activeId === field.id}
                    isSelected={selectedElement?.id === field.id && selectedElement?.type === 'field'}
                    validationErrors={validationErrorsState[field.name] || EMPTY_ERRORS}
                    showValidation={showValidation}
                    onSelect={onSelect}
                    onDuplicate={onDuplicate}
                    onDelete={onDelete}
                  />
                  <DropZone
                    id={`drop-field-${column.id}-${index + 1}`}
                    data={{
                      type: 'field-dropzone',
                      columnId: column.id,
                      sectionId: sectionId,
                      index: index + 1
                    }}
                    isActive={!!activeDragType && (activeDragType === 'field' || activeDragType === 'component')}
                    orientation="horizontal"
                    className="h-2"
                  />
                </Fragment>
              ))}
          </div>
        </SortableContext>
      </div>
    </div>
  );
}, (prevProps, nextProps) => {
  // Check deep equality for selectedElement to prevent unnecessary re-renders
  const selectedEqual = 
    prevProps.selectedElement === nextProps.selectedElement ||
    (prevProps.selectedElement?.id === nextProps.selectedElement?.id && 
     prevProps.selectedElement?.type === nextProps.selectedElement?.type);

  // Only check schema if in preview mode (as it's only used for condition checking in preview)
  // This prevents re-rendering all columns when any part of the schema changes during drag
  const schemaEqual = 
    !nextProps.isPreviewMode || 
    prevProps.schema === nextProps.schema;

  return (
    prevProps.column === nextProps.column &&
    prevProps.sectionId === nextProps.sectionId &&
    prevProps.pageId === nextProps.pageId &&
    prevProps.isPreviewMode === nextProps.isPreviewMode &&
    prevProps.activeId === nextProps.activeId &&
    prevProps.activeDragType === nextProps.activeDragType &&
    selectedEqual &&
    prevProps.showValidation === nextProps.showValidation &&
    prevProps.validationErrorsState === nextProps.validationErrorsState &&
    prevProps.onSelect === nextProps.onSelect &&
    schemaEqual &&
    prevProps.onDuplicate === nextProps.onDuplicate
  );
});

const EmptySectionDropZone = ({
  sectionId,
  columnId,
  children,
  disabled
}: {
  sectionId: string;
  columnId?: string;
  children: React.ReactNode;
  disabled?: boolean;
}) => {
  const { t } = useI18n();
  const dropZoneData = useMemo(() => ({
    type: 'field-dropzone',
    sectionId,
    columnId,
    index: 0
  }), [sectionId, columnId]);

  const { setNodeRef, isOver } = useDroppable({
    id: `empty-section-drop-${sectionId}`,
    data: dropZoneData,
    disabled: disabled || !columnId
  });
  
  const { active } = useDndContext();
  const isDraggingContent = active?.data?.current?.type === 'component' || active?.data?.current?.type === 'field';

  if (disabled || !columnId) return <>{children}</>;

  return (
    <div
      ref={setNodeRef}
      className={`relative transition-colors duration-200 rounded-lg h-full flex flex-col justify-center min-h-[200px] ${
        isOver && isDraggingContent
          ? 'bg-blue-50 dark:bg-blue-900/20 border-2 border-dashed border-blue-500 ring-4 ring-blue-100 dark:ring-blue-900/30'
          : isDraggingContent
          ? 'bg-gray-50 dark:bg-gray-800/50 border-2 border-dashed border-blue-300 dark:border-blue-700/50'
          : ''
      }`}
    >
      {isOver && isDraggingContent && (
        <div className="absolute inset-0 flex items-center justify-center z-10 bg-blue-50/80 dark:bg-blue-900/50 rounded-lg backdrop-blur-[1px]">
          <div className="text-blue-600 dark:text-blue-400 font-medium flex items-center gap-2 text-lg animate-pulse">
            <Plus className="w-8 h-8" />
            <span>{t('drop_to_add_field')}</span>
          </div>
        </div>
      )}
      {children}
    </div>
  );
};

export function CanvasPanel() {
  const { t } = useI18n();
  const { state, dispatch, addField, addColumn, updateColumn, addSection, duplicateElement, undo, redo, deleteElement } = useFormBuilder();
  const { updateMyPresence, users, myId } = useCollaborativeContext();
  const { active } = useDndContext();
  const activeId = active?.id as string | null;
  const [previewRepeatCounts, setPreviewRepeatCounts] = useState<Record<string, number>>({});
  const [deleteConfirm, setDeleteConfirm] = useState<{ type: string, id: string, parentId?: string } | null>(null);
  const [viewport, setViewport] = useState<'desktop' | 'mobile'>('desktop');

  const handleDeleteRequest = useCallback((type: string, id: string, parentId?: string) => {
    setDeleteConfirm({ type, id, parentId });
  }, []);

  const confirmDelete = useCallback(() => {
    if (deleteConfirm) {
      deleteElement(deleteConfirm.type as any, deleteConfirm.id, deleteConfirm.parentId);
      setDeleteConfirm(null);
    }
  }, [deleteConfirm, deleteElement]);
  
  // Collaboration: Track Mouse Movement
  useEffect(() => {
    let lastUpdate = 0;
    const handleMouseMove = (e: MouseEvent) => {
      const now = Date.now();
      // Throttle to ~30ms (approx 30fps)
      if (now - lastUpdate > 30) { 
        updateMyPresence({
          cursor: { x: e.clientX, y: e.clientY }
        });
        lastUpdate = now;
      }
    };

    window.addEventListener('mousemove', handleMouseMove);
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, [updateMyPresence]);

  // Collaboration: Track Selection
  useEffect(() => {
    updateMyPresence({
      selection: state.selectedElement?.id || undefined
    });
  }, [state.selectedElement, updateMyPresence]);

  const handleResizeColumn = useCallback((columnId: string, newWidth: string) => {
    // Find page and section for the column
    for (let pageIndex = 0; pageIndex < state.schema.pages.length; pageIndex++) {
      const page = state.schema.pages[pageIndex];
      for (let sectionIndex = 0; sectionIndex < page.sections.length; sectionIndex++) {
        const section = page.sections[sectionIndex];
        const column = section.columns.find(c => c.id === columnId);
        if (column) {
          updateColumn(page.id, section.id, column.id, { width: newWidth });
          return;
        }
      }
    }
  }, [state.schema.pages, updateColumn]);
  
  // Handle field conversion from error boundary
  useEffect(() => {
    const handleConvertField = (e: CustomEvent) => {
      const { fieldId, safeField } = e.detail;
      
      // Find and update the field
      for (const page of state.schema.pages) {
        for (const section of page.sections) {
          for (const column of section.columns) {
            const fieldIndex = column.fields.findIndex(f => f.id === fieldId);
            if (fieldIndex !== -1) {
              dispatch({
                type: 'UPDATE_FIELD',
                payload: {
                  pageId: page.id,
                  sectionId: section.id,
                  columnId: column.id,
                  fieldId: fieldId,
                  updates: safeField
                }
              });
              return;
            }
          }
        }
      }
    };
    
    window.addEventListener('convertBrokenField', handleConvertField as EventListener);
    return () => window.removeEventListener('convertBrokenField', handleConvertField as EventListener);
  }, [state.schema.pages, dispatch]);
  
  // Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore if user is typing in an input/textarea or contenteditable
      const target = e.target as HTMLElement;
      if (
        target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.isContentEditable
      ) {
        return;
      }

      // Undo: Ctrl+Z or Cmd+Z
      if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !e.shiftKey) {
        e.preventDefault();
        undo();
        return;
      }

      // Redo: Ctrl+Y, Cmd+Shift+Z, Ctrl+Shift+Z
      if (
        ((e.ctrlKey || e.metaKey) && e.key === 'y') ||
        ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'z')
      ) {
        e.preventDefault();
        redo();
        return;
      }

      // Duplicate: Ctrl+D or Cmd+D
      if ((e.ctrlKey || e.metaKey) && e.key === 'd') {
        e.preventDefault();
        if (state.selectedElement) {
          duplicateElement(state.selectedElement.type as any, state.selectedElement.id);
        }
        return;
      }

      // Delete: Delete or Backspace
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (state.selectedElement) {
           e.preventDefault();
           deleteElement(state.selectedElement.type as any, state.selectedElement.id);
        }
        return;
      }
      
      // Escape: Deselect
      if (e.key === 'Escape') {
        e.preventDefault();
        dispatch({ type: 'SELECT_ELEMENT', payload: null });
        return;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [state.selectedElement, undo, redo, duplicateElement, deleteElement, dispatch]);

  const getButtonPositionClass = (position: string) => {
    switch (position) {
      case 'left':
        return 'justify-start';
      case 'right':
        return 'justify-end';
      case 'center':
      default:
        return 'justify-center';
    }
  };

  // Defensive check for state
  if (!state || !state.schema) {
    return (
      <div className="flex-1 flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="text-gray-300 mb-4">{t('loading')}</div>
        </div>
      </div>
    );
  }

  // Ensure currentPage is valid
  const validPageIndex = Math.min(state?.currentPage || 0, Math.max(0, state?.schema?.pages?.length || 1) - 1);
  const currentPage = state?.schema?.pages?.[validPageIndex] || null;
  const isPreviewMode = state?.isPreviewMode || false;

  const remotePageSelector = users.find(u => u.selection === currentPage?.id && u.id !== myId);

  const goToPage = (pageIndex: number) => {
    if (pageIndex >= 0 && pageIndex < (state?.schema?.pages?.length || 0)) {
      dispatch({ type: 'SET_CURRENT_PAGE', payload: pageIndex });
    }
  };

  const selectElement = useCallback((type: 'page' | 'section' | 'column' | 'field' | 'answer', id: string) => {
    if (!isPreviewMode) {
      dispatch({ type: 'SELECT_ELEMENT', payload: { type, id } });
    }
  }, [dispatch, isPreviewMode]);

  const handleDropNewColumn = (sectionId: string, index: number, width: string, rowId?: string) => {
    if (currentPage) {
      addColumn(currentPage.id, sectionId, index, width, undefined, rowId);
    }
  };

  const handleAddFieldToSection = (sectionId: string, fieldType: string) => {
    if (currentPage) {
      const section = currentPage.sections.find((s: FormSection) => s.id === sectionId);
      if (section && section.columns && section.columns.length > 0) {
        // Add field to the first column by default
        addField(currentPage.id, sectionId, section.columns[0].id, fieldType);
      }
    }
  };

  if (!currentPage) {
    return (
      <div className="flex-1 flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <Eye className="h-16 w-16 text-gray-300 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">{t('no_pages_yet')}</h3>
          <p className="text-gray-500">{t('create_first_page_hierarchy')}</p>
        </div>
      </div>
    );
  }

  return (
    <>
    <ErrorBoundary>
    <div 
      className={`flex-1 flex flex-col min-h-0 min-w-0 ${state.schema.settings?.theme === 'dark' ? 'dark bg-gray-900' : 'bg-gray-50'}`}
      onClick={(e) => {
        if (!isPreviewMode) {
          dispatch({ type: 'SELECT_ELEMENT', payload: null });
        }
      }}
    >
      {/* AI Preview Mode Banner */}
      {state.isAIPreviewMode && (
        <div className="bg-blue-600 text-white px-4 py-3 shadow-md flex items-center justify-between z-50 sticky top-0">
          <div className="flex items-center space-x-2">
            <Sparkles className="h-5 w-5 text-yellow-300" />
            <span className="font-medium">AI Preview Mode</span>
            <span className="text-blue-100 text-sm hidden sm:inline"> - Review the suggested changes below</span>
          </div>
          <div className="flex items-center space-x-3">
            <button
              onClick={() => dispatch({ type: 'CANCEL_AI_PREVIEW' })}
              className="px-3 py-1.5 bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium rounded transition-colors"
            >
              Discard
            </button>
            <button
              onClick={() => dispatch({ type: 'APPLY_AI_PREVIEW' })}
              className="px-3 py-1.5 bg-white text-blue-600 hover:bg-blue-50 text-sm font-medium rounded shadow-sm transition-colors flex items-center"
            >
              <Check className="w-4 h-4 mr-1.5" />
              Accept Changes
            </button>
          </div>
        </div>
      )}

      {/* Viewport Switcher */}
      <div className="bg-white border-b border-gray-200 px-4 py-2 flex items-center justify-between z-30 sticky top-0">
        <div className="flex items-center space-x-2">
          <span className="text-xs font-medium text-gray-500 uppercase tracking-wider">Canvas View:</span>
          <div className="flex bg-gray-100 p-0.5 rounded-md border border-gray-200">
            <button
              onClick={() => setViewport('desktop')}
              className={cn(
                "flex items-center space-x-1.5 px-3 py-1 text-xs font-medium rounded-md transition-all",
                viewport === 'desktop'
                  ? "bg-white text-blue-600 shadow-sm"
                  : "text-gray-500 hover:text-gray-900"
              )}
            >
              <Monitor className="h-3.5 w-3.5" />
              <span>Desktop</span>
            </button>
            <button
              onClick={() => setViewport('mobile')}
              className={cn(
                "flex items-center space-x-1.5 px-3 py-1 text-xs font-medium rounded-md transition-all",
                viewport === 'mobile'
                  ? "bg-white text-blue-600 shadow-sm"
                  : "text-gray-500 hover:text-gray-900"
              )}
            >
              <Smartphone className="h-3.5 w-3.5" />
              <span>Mobile</span>
            </button>
          </div>
        </div>
        
        {viewport === 'mobile' && (
          <div className="text-[10px] text-gray-400 font-mono">
            375px × 667px (Approx)
          </div>
        )}
      </div>

      {/* Inject Custom CSS */}
      {state.schema.settings?.customCss && (
        <style dangerouslySetInnerHTML={{ __html: state.schema.settings.customCss }} />
      )}

      {/* Page Navigation */}
      {state?.schema?.settings?.layout === 'stepper' && (state?.schema?.pages?.length || 0) > 1 && (
        <div className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-4 py-3 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <button
              onClick={() => goToPage((state?.currentPage || 0) - 1)}
              disabled={(state?.currentPage || 0) === 0}
              className="p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>

            <span className="text-sm text-gray-600 dark:text-gray-400">
              {t('page_x_of_y', { current: (state?.currentPage || 0) + 1, total: state?.schema?.pages?.length || 1 })}
            </span>

            <button
              onClick={() => goToPage((state?.currentPage || 0) + 1)}
              disabled={(state?.currentPage || 0) === (state?.schema?.pages?.length || 1) - 1}
              className="p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>

          <div className="text-sm text-gray-500 dark:text-gray-400">
            {currentPage.title}
          </div>
        </div>
      )}

      {/* Form Header (Configured) */}
      {state.schema.settings?.header?.enabled && (
        <div 
          className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-8 py-4 flex-shrink-0"
          style={{ textAlign: state.schema.settings?.header?.alignment || 'left' }}
        >
           <div className="dark:text-gray-100" dangerouslySetInnerHTML={{ __html: sanitizeFormHtml(state.schema.settings?.header?.content || '') }} />
        </div>
      )}

      {/* Canvas */}
      <div className="flex-1 overflow-auto relative bg-gray-50 dark:bg-gray-900/50">
        <CollaborativeCursors />
        <div 
          className={cn(
            "mx-auto p-8 relative min-h-full transition-all duration-500 ease-in-out",
            viewport === 'mobile' 
              ? "max-w-[420px] bg-white dark:bg-gray-900 shadow-2xl my-8 rounded-[3rem] border-[12px] border-gray-800 dark:border-gray-950 ring-1 ring-gray-200 dark:ring-gray-800" 
              : "w-full max-w-5xl"
          )}
          style={remotePageSelector && !isPreviewMode ? {
            outlineColor: remotePageSelector.color,
            outlineWidth: '2px',
            outlineStyle: 'solid',
            outlineOffset: '4px'
          } : {}}
        >
          {viewport === 'mobile' && (
            <div className="absolute -top-6 left-1/2 -translate-x-1/2 w-24 h-1 bg-gray-800 dark:bg-gray-700 rounded-full" />
          )}
          {/* Remote User Name Tag for Page */}
          {!isPreviewMode && remotePageSelector && (
            <div 
                className="absolute left-8 top-0 px-2 py-0.5 text-xs text-white rounded-b-md z-20 shadow-sm font-medium flex items-center gap-1"
                style={{ backgroundColor: remotePageSelector.color }}
            >
                <span className="w-2 h-2 bg-white rounded-full animate-pulse" />
                {remotePageSelector.name} (Editing Page)
            </div>
          )}
          <CommentsOverlay />
          {/* Page Header */}
          {!state.schema.settings?.hideTitle && (
            <div className="mb-8">
              <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100 mb-2 flex items-center gap-2">
                {currentPage.title}
                {(currentPage as any).hidden && (
                  <span className="bg-yellow-100 text-yellow-800 text-xs font-medium px-2.5 py-0.5 rounded border border-yellow-200 flex items-center gap-1" title={t('page_hidden_tooltip')}>
                    <EyeOff className="h-3 w-3" /> {t('hidden')}
                  </span>
                )}
              </h1>
              {currentPage.description && (
                <p className="text-gray-600 dark:text-gray-400">{currentPage.description}</p>
              )}
            </div>
          )}

          {/* Page Content */}
          <div className="space-y-8">
            {currentPage.sections.map((section: FormSection) => {
              // Wrap each section in its own error boundary for isolation
              const sectionKey = section.updatedAt ? `${section.id}-${section.updatedAt}` : section.id;
              const remoteSelector = users.find(u => u.selection === section.id && u.id !== myId);
              
              return (
                <ErrorBoundary 
                  key={sectionKey}
                  fallback={
                    <div className="bg-yellow-50 border-2 border-yellow-300 rounded-lg p-6 text-center">
                      <h3 className="text-yellow-900 font-semibold mb-2">⚠️ Section Error: {section.title || section.name}</h3>
                      <p className="text-yellow-700 text-sm mb-4">This section has an error and cannot be displayed properly.</p>
                      <div className="flex gap-2 justify-center">
                        <button
                          onClick={() => {
                            if (currentPage && confirm('Convert this section to a simple layout? This will preserve the section but remove complex features.')) {
                              // Simplify the section by removing problematic properties
                              const simplifiedSection = {
                                ...section,
                                repeatable: undefined,
                                conditions: [],
                                layout: { type: 'columns', gap: 16, minColumnWidth: 260 }
                              };
                              // Reload the page to apply simplified section
                              window.location.reload();
                            }
                          }}
                          className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
                        >
                          Simplify Section
                        </button>
                        <button
                          onClick={() => {
                            if (currentPage) {
                              handleDeleteRequest('section', section.id, currentPage.id);
                            }
                          }}
                          className="px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  }
                >
                  {(() => {
              // Handle repeating sections
              if (section.repeatable?.enabled) {
                const minRows = section.repeatable.minRows || 1;
                const maxRows = section.repeatable.maxRows;
                const currentCount = previewRepeatCounts[section.id] !== undefined 
                    ? previewRepeatCounts[section.id] 
                    : minRows;
                const repeatCount = Math.max(minRows, currentCount);

                return (
                  <div key={section.id} className="space-y-4 w-full max-w-5xl mx-auto">
                    {/* Section Header with Repeat Controls */}
                    {(section.showTitle !== false) && (
                      <div className="flex items-center justify-between bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 px-6 py-4 gap-4">
                        <div className={`flex-1 text-${section.titleAlignment || 'left'}`}>
                          <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100">
                            {section.title}
                          </h2>
                          {section.description && (
                            <p className="text-gray-600 dark:text-gray-400 mt-1">{section.description}</p>
                          )}
                        </div>
                        {!isPreviewMode && (
                          <div className="flex items-center space-x-2">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                if (maxRows && repeatCount >= maxRows) return;
                                setPreviewRepeatCounts(prev => ({
                                    ...prev,
                                    [section.id]: repeatCount + 1
                                }));
                              }}
                              disabled={!!maxRows && repeatCount >= maxRows}
                              className={`px-3 py-1 bg-green-600 text-white text-sm rounded hover:bg-green-700 transition-colors ${maxRows && repeatCount >= maxRows ? 'opacity-50 cursor-not-allowed' : ''}`}
                            >
                              + {t('add')}
                            </button>
                             <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDeleteRequest('section', section.id, currentPage!.id);
                                }}
                                className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors ml-2"
                                title="Delete Section"
                              >
                                <Trash className="w-4 h-4" />
                              </button>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Repeat Instances */}
                    {Array.from({ length: repeatCount }, (_, instanceIndex) => (
                      <div
                        key={`${section.id}-instance-${instanceIndex}`}
                        className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700"
                      >
                        {/* Instance Header */}
                        <div className="px-6 py-3 border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 flex items-center justify-between">
                          <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                            {t('section_instance_title', { title: section.title, index: instanceIndex + 1 })}
                          </span>
                          {!isPreviewMode && (
                            <div className="flex items-center space-x-2">
                              <button
                                onClick={(e) => {
                  e.stopPropagation();
                  selectElement('section', section.id);
                }}
                                className="text-xs px-2 py-1 bg-blue-100 text-blue-700 rounded hover:bg-blue-200"
                              >
                                Edit
                              </button>
                              {section.repeatable && repeatCount > (section.repeatable.minRows || 1) && (
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setPreviewRepeatCounts(prev => ({
                                        ...prev,
                                        [section.id]: repeatCount - 1
                                    }));
                                  }}
                                  className="text-xs px-2 py-1 bg-red-100 text-red-700 rounded hover:bg-red-200"
                                >
                                  Remove
                                </button>
                              )}
                            </div>
                          )}
                        </div>

                        {/* Instance Content - Same as regular section */}
                        <div className="p-6">

                          {/* Responsive grid layout */}
                          <div className="space-y-6">
                            {/* Responsive grid that auto-adapts */}
                            <div className="space-y-4">
                              {groupColumnsByRow(section.columns).map((row: { id: string; columns: FormColumn[] }) => (
                                <div key={row.id} className="relative group/row">
                                  <div className="flex -mx-2">
                                    <SortableContext items={row.columns.map((c: FormColumn) => c.id)} strategy={horizontalListSortingStrategy}>
                                      {row.columns.map((column: FormColumn, index: number) => (
                                        <Fragment key={column.id}>
                                          <DropZone
                                      id={`drop-col-before-${section.id}-${column.id}`}
                                      data={{ sectionId: section.id, index: column.order, width: '1fr', rowId: row.id }}
                                      isActive={state.draggedElement?.type === 'field' && state.draggedElement.data?.fieldType === 'column'}
                                      orientation="vertical"
                                      onAddClick={() => addColumn(currentPage!.id, section.id, column.order, '1fr')}
                                    />
                                          <SortableColumn
                                            column={column}
                                            sectionId={section.id}
                                            pageId={currentPage!.id}
                                            isPreviewMode={isPreviewMode}
                                            activeId={activeId}
                                            activeDragType={active?.data?.current?.type}
                                            selectedElement={state.selectedElement}
                                            onSelect={selectElement}
                                            validationErrorsState={state.validationErrors}
                                            showValidation={state.showValidationErrors}
                                            schema={state.schema}
                                            onDuplicate={duplicateElement}
                                            onDelete={(type, id) => handleDeleteRequest(type, id)}
                                            onResize={handleResizeColumn}
                                          />
                                        </Fragment>
                                      ))}
                                    </SortableContext>
                                    <DropZone
                                        id={`drop-col-after-${section.id}-${row.id}`}
                                        data={{ sectionId: section.id, index: row.columns[row.columns.length - 1].order + 1, width: '1fr', rowId: row.id }}
                                        isActive={state.draggedElement?.type === 'field' && state.draggedElement.data?.fieldType === 'column'}
                                        orientation="vertical"
                                        onAddClick={() => addColumn(currentPage!.id, section.id, row.columns[row.columns.length - 1].order + 1, '1fr', undefined, row.id)}
                                    />
                                  </div>
                                  
                                  {/* DropZone to add new row below this row */}
                                  <div className="absolute -bottom-3 left-0 right-0 h-4 z-10 opacity-0 group-hover/row:opacity-100 transition-opacity">
                                     <DropZone 
                                      id={`drop-row-after-${section.id}-${row.id}`}
                                      data={{ sectionId: section.id, index: row.columns[row.columns.length - 1].order + 1, width: '100%' }}
                                      isActive={state.draggedElement?.type === 'field' && state.draggedElement.data?.fieldType === 'column'}
                                      orientation="horizontal" 
                                      onAddClick={() => addColumn(currentPage!.id, section.id, row.columns[row.columns.length - 1].order + 1, '100%')}
                                   />
                                  </div>
                                </div>
                              ))}
                              
                              {/* If no columns, or at end */}
                              {section.columns.length === 0 && (
                                  <DropZone
                                    id={`drop-first-col-${section.id}`}
                                    data={{ sectionId: section.id, index: 0, width: '100%' }}
                                    isActive={state.draggedElement?.type === 'field' && state.draggedElement.data?.fieldType === 'column'}
                                    orientation="horizontal"
                                    onAddClick={() => addColumn(currentPage!.id, section.id, 0, '100%')}
                                  />
                              )}
                              {/* Always allow adding new row at very bottom */}
                               <DropZone
                                id={`drop-last-row-${section.id}`}
                                data={{ sectionId: section.id, index: section.columns.length, width: '100%' }}
                                isActive={state.draggedElement?.type === 'field' && state.draggedElement.data?.fieldType === 'column'}
                                orientation="horizontal"
                                onAddClick={() => addColumn(currentPage!.id, section.id, section.columns.length, '100%')}
                              />
                            </div>

                              {/* Continuous border line across entire section width */}
                              <div className="border-b border-gray-200 mx-[-12px]"></div>
                            </div>

                          </div>
                        </div>
                    ))}
                  </div>
                );
              }

              // Regular non-repeating section
              return (
              <div
                key={section.id}
                style={remoteSelector && !isPreviewMode ? {
                    outlineColor: remoteSelector.color,
                    outlineWidth: '2px',
                    outlineStyle: 'solid',
                    zIndex: 10
                } : {}}
                className={`rounded-lg transition-colors w-full max-w-5xl mx-auto border-2 relative ${
                    (state?.selectedElement?.id === section.id) ? 'border-blue-500 bg-white dark:bg-gray-800 ring-4 ring-blue-50 dark:ring-blue-900/20' :
                    state.draggedElement?.type === 'field' ? 'border-blue-300 border-dashed' : 'border-transparent hover:border-gray-200 dark:hover:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800/50'
                }`}
                onClick={(e) => {
                  e.stopPropagation();
                  selectElement('section', section.id);
                }}
                  onDragOver={(e) => {
                    if (state.draggedElement?.type === 'field') {
                      e.preventDefault();
                    }
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    // Only handle drops directly on section (not on columns, which handle their own drops)
                    if (state.draggedElement?.type === 'field' && state.draggedElement.data?.fieldType && e.target === e.currentTarget) {
                      // Add to first column of section
                      if (section.columns && section.columns.length > 0) {
                        addField(currentPage!.id, section.id, section.columns[0].id, state.draggedElement.data.fieldType);
                      }
                      dispatch({ type: 'SET_DRAGGED_ELEMENT', payload: null });
                    }
                  }}
              >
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

                {/* Section Header */}
                {(section.showTitle !== false) && (
                <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700">
                  <div className="flex items-center justify-between gap-4">
                    <div className={`flex-1 text-${section.titleAlignment || 'left'}`}>
                  <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100">
                    {section.title}
                  </h2>
                  {section.description && (
                    <p className="text-gray-600 dark:text-gray-400 mt-1">{section.description}</p>
                  )}
                    </div>
                    {/* Column Management Buttons */}
                    {(state?.selectedElement?.id === section.id) && !isPreviewMode && (
                      <div className="flex items-center space-x-2">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            let lastRowId: string | undefined;
                            if (section.columns && section.columns.length > 0) {
                              const lastColumn = section.columns[section.columns.length - 1];
                              lastRowId = lastColumn.rowId;
                            }
                            addColumn(currentPage!.id, section.id, undefined, '1fr', undefined, lastRowId);
                          }}
                          disabled={section.columns && section.columns.length >= 4}
                          className={`px-3 py-1 text-sm rounded transition-colors ${
                            section.columns && section.columns.length >= 4
                              ? 'bg-gray-400 text-gray-200 cursor-not-allowed'
                              : 'bg-blue-600 text-white hover:bg-blue-700'
                          }`}
                          title={section.columns && section.columns.length >= 4 ? 'Maximum 4 columns allowed' : 'Add Column'}
                        >
                          + Column
                        </button>
                        {section.columns && section.columns.length > 1 && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            // Remove the last column if it has no fields
                            if (section.columns && section.columns.length > 1) {
                              const lastColumn = section.columns[section.columns.length - 1];
                              if (lastColumn.fields.length === 0) {
                                dispatch({
                                  type: 'DELETE_COLUMN',
                                  payload: {
                                    pageId: currentPage!.id,
                                    sectionId: section.id,
                                    columnId: lastColumn.id
                                  }
                                });
                              }
                            }
                          }}
                            className="px-3 py-1 bg-red-600 text-white text-sm rounded hover:bg-red-700 transition-colors"
                            title="Remove Last Empty Column"
                          >
                            - Column
                          </button>
                        )}
                         <button
                            onClick={(e) => {
                              e.stopPropagation();
                              if (confirm(t('delete_section_confirm') || 'Delete this section?')) {
                                deleteElement('section', section.id, currentPage!.id);
                              }
                            }}
                            className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors ml-2"
                            title="Delete Section"
                          >
                            <Trash className="w-4 h-4" />
                          </button>
                      </div>
                    )}
                  </div>
                </div>
                )}

                {/* Section Content */}
                <div className="p-6">
                  {(!section.columns || section.columns.length === 0) ? (
                    <EmptySectionDropZone
                      sectionId={section.id}
                      columnId={section.columns?.[0]?.id}
                      disabled={!section.columns || section.columns.length === 0}
                    >
                      <div className="text-center py-12 text-gray-500">
                        <div>
                          <p className="mb-4">No fields in this section</p>
                          <div className="mb-4">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                addColumn(currentPage!.id, section.id);
                              }}
                              className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 text-sm font-medium"
                              disabled={isPreviewMode}
                            >
                              Add Column
                            </button>
                          </div>
                          <div className="grid grid-cols-2 md:grid-cols-4 gap-2 max-w-md mx-auto">
                            {['text', 'email', 'select', 'textarea'].map(fieldType => (
                              <button
                                key={fieldType}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleAddFieldToSection(section.id, fieldType);
                                }}
                                className="p-2 border border-gray-200 rounded-md hover:border-blue-300 hover:bg-blue-50 text-xs text-gray-600 hover:text-blue-600 transition-colors"
                                disabled={isPreviewMode || !section.columns || section.columns.length === 0}
                              >
                                {fieldType}
                              </button>
                            ))}
                          </div>
                          <p className="text-xs mt-2">Quick add • Use Fields tab for more options</p>
                        </div>
                      </div>
                    </EmptySectionDropZone>
                  ) : (
                    <>
                      {/* SmartIQ-style responsive grid layout */}
                      <div className="space-y-4">
                        {groupColumnsByRow(section.columns).map((row: { id: string; columns: FormColumn[] }) => (
                          <div key={row.id} className="relative group/row">
                            <div className="flex -mx-2">
                              <SortableContext items={row.columns.map((c: FormColumn) => c.id)} strategy={horizontalListSortingStrategy}>
                                {row.columns.map((column: FormColumn, index: number) => (
                                  <Fragment key={column.id}>
                                    <DropZone
                                      id={`drop-col-before-${section.id}-${column.id}`}
                                      data={{ sectionId: section.id, index: column.order, width: '1fr', rowId: row.id }}
                                      isActive={state.draggedElement?.type === 'field' && state.draggedElement.data?.fieldType === 'column'}
                                      orientation="vertical"
                                      onAddClick={() => addColumn(currentPage!.id, section.id, column.order, '1fr', undefined, row.id)}
                                    />
                                    <SortableColumn
                                      column={column}
                                      sectionId={section.id}
                                      pageId={currentPage!.id}
                                      isPreviewMode={isPreviewMode}
                                      activeId={activeId}
                                      activeDragType={active?.data?.current?.type}
                                      selectedElement={state.selectedElement}
                                      onSelect={selectElement}
                                      validationErrorsState={state.validationErrors}
                                      showValidation={state.showValidationErrors}
                                      schema={state.schema}
                                      onDuplicate={duplicateElement}
                                      onDelete={(type, id) => deleteElement(type, id)}
                                      onResize={handleResizeColumn}
                                    />
                                  </Fragment>
                                ))}
                              </SortableContext>
                              <DropZone
                                  id={`drop-col-after-${section.id}-${row.id}`}
                                  data={{ sectionId: section.id, index: row.columns[row.columns.length - 1].order + 1, width: '1fr', rowId: row.id }}
                                  isActive={state.draggedElement?.type === 'field' && state.draggedElement.data?.fieldType === 'column'}
                                  orientation="vertical"
                                  onAddClick={() => addColumn(currentPage!.id, section.id, row.columns[row.columns.length - 1].order + 1, '1fr', undefined, row.id)}
                              />
                            </div>
                            
                            {/* DropZone to add new row below this row */}
                            <div className="absolute -bottom-3 left-0 right-0 h-4 z-10 opacity-0 group-hover/row:opacity-100 transition-opacity">
                               <DropZone 
                                  id={`drop-row-after-${section.id}-${row.id}`}
                                  data={{ sectionId: section.id, index: row.columns[row.columns.length - 1].order + 1, width: '100%' }}
                                  isActive={state.draggedElement?.type === 'field' && state.draggedElement.data?.fieldType === 'column'}
                                  orientation="horizontal" 
                                  onAddClick={() => addColumn(currentPage!.id, section.id, row.columns[row.columns.length - 1].order + 1, '100%')}
                               />
                            </div>
                          </div>
                        ))}
                        
                        {/* If no columns, or at end */}
                        {section.columns.length === 0 && (
                            <DropZone
                              id={`drop-first-col-${section.id}`}
                              data={{ sectionId: section.id, index: 0, width: '100%' }}
                              isActive={state.draggedElement?.type === 'field' && state.draggedElement.data?.fieldType === 'column'}
                              orientation="horizontal"
                              onAddClick={() => addColumn(currentPage!.id, section.id, 0, '100%')}
                            />
                        )}
                        {/* Always allow adding new row at very bottom */}
                         <DropZone
                          id={`drop-last-row-${section.id}`}
                          data={{ sectionId: section.id, index: section.columns.length, width: '100%' }}
                          isActive={state.draggedElement?.type === 'field' && state.draggedElement.data?.fieldType === 'column'}
                          orientation="horizontal"
                          onAddClick={() => addColumn(currentPage!.id, section.id, section.columns.length, '100%')}
                        />
                      </div>
                    </>
                  )}
                </div>
              </div>
              );
                  })()}
                </ErrorBoundary>
              );
            })}

            {currentPage.sections.length === 0 && (
              <div className="text-center py-16 text-gray-500 border-2 border-dashed border-gray-300 rounded-lg bg-white">
                <p className="mb-4 text-lg font-medium">No sections in this page</p>
                <button
                  onClick={() => addSection(currentPage.id)}
                  className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
                  disabled={isPreviewMode}
                >
                  Add First Section
                </button>
              </div>
            )}
            
            {/* Add Section Button at bottom */}
            {!isPreviewMode && currentPage.sections.length > 0 && (
              <div className="mt-8 flex justify-center">
                 <button
                  onClick={() => addSection(currentPage.id)}
                  className="flex items-center px-4 py-2 bg-white border border-gray-300 text-gray-700 rounded-md hover:bg-gray-50 shadow-sm transition-colors"
                >
                  <Plus className="w-4 h-4 mr-2" />
                  Add Section
                </button>
              </div>
            )}
          </div>

          {/* Submit Button */}
          <div className="mt-8 flex">
            <div className={`flex-1 flex ${getButtonPositionClass(state?.schema?.settings?.submitButton?.position || 'center')}`}>
            <button
              type="button"
              className="px-8 py-3 bg-blue-600 text-white font-medium rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
            >
                {state?.schema?.settings?.submitButton?.text || state?.schema?.settings?.submitButtonText || 'Submit'}
            </button>
            </div>
          </div>
        </div>
      </div>

      {/* Form Footer (Configured) */}
      {state.schema.settings?.footer?.enabled && (
        <div 
          className="bg-white border-t border-gray-200 px-8 py-4 flex-shrink-0"
          style={{ textAlign: state.schema.settings?.footer?.alignment || 'center' }}
        >
           <div dangerouslySetInnerHTML={{ __html: sanitizeFormHtml(state.schema.settings?.footer?.content || '') }} />
        </div>
      )}
    </div>
    </ErrorBoundary>
    <AlertDialog open={!!deleteConfirm} onOpenChange={(open) => !open && setDeleteConfirm(null)}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t('confirm_delete') || 'Are you sure?'}</AlertDialogTitle>
          <AlertDialogDescription>
            {deleteConfirm?.type === 'section' 
              ? (t('delete_section_warning') || 'This action cannot be undone. This will permanently delete the section and all its contents.')
              : (t('delete_column_warning') || 'This action cannot be undone. This will permanently delete the column and all fields within it.')}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t('cancel')}</AlertDialogCancel>
          <AlertDialogAction onClick={confirmDelete} className="bg-red-600 hover:bg-red-700">
            {t('delete')}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
    </>
  );
}
