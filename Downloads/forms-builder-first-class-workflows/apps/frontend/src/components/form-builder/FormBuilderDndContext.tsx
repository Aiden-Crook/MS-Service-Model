'use client';

import { useState, useRef, useMemo } from 'react';
import {
  DndContext,
  DragOverlay,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragStartEvent,
  DragOverEvent,
  DragEndEvent,
  defaultDropAnimationSideEffects,
  DropAnimation,
  MeasuringStrategy,
} from '@dnd-kit/core';
import {
  arrayMove,
  sortableKeyboardCoordinates,
} from '@dnd-kit/sortable';
import { useFormBuilder } from '@/lib/form-builder-context';
import { FormSection, FormColumn, FormField } from '@/types/form-builder';
import { createPortal } from 'react-dom';
import { Type, List, CheckSquare, Hash, Calendar, Upload, Image, MapPin } from 'lucide-react';

const dropAnimation: DropAnimation = {
  sideEffects: defaultDropAnimationSideEffects({
    styles: {
      active: {
        opacity: '0.5',
      },
    },
  }),
};

// Helper to get icon for field type
const getFieldIcon = (type: string) => {
  switch (type) {
    case 'text':
    case 'textarea':
      return <Type className="h-4 w-4 text-blue-600" />;
    case 'select':
    case 'multiselect':
      return <List className="h-4 w-4 text-purple-600" />;
    case 'radio':
    case 'checkbox':
      return <CheckSquare className="h-4 w-4 text-pink-600" />;
    case 'numeric':
      return <Hash className="h-4 w-4 text-green-600" />;
    case 'date':
      return <Calendar className="h-4 w-4 text-teal-600" />;
    case 'file':
      return <Upload className="h-4 w-4 text-cyan-600" />;
    case 'image':
      return <Image className="h-4 w-4 text-cyan-600" />;
    case 'rich_text':
      return <Type className="h-4 w-4 text-blue-800" />;
    case 'address':
      return <MapPin className="h-4 w-4 text-red-600" />;
    default:
      return <Type className="h-4 w-4 text-gray-600" />;
  }
};

export function FormBuilderDndContext({ children }: { children: React.ReactNode }) {
  const { state, dispatch, addField, addColumn } = useFormBuilder();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [activeItem, setActiveItem] = useState<any>(null);
  const lastDragState = useRef<string>('');

  const measuring = useMemo(() => ({
    droppable: {
      strategy: MeasuringStrategy.Always,
    },
  }), []);

  const collisionDetectionAlgorithm = useMemo(() => closestCenter, []);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleDragStart = (event: DragStartEvent) => {
    const { active } = event;
    setActiveId(active.id as string);
    setActiveItem(active.data.current);

    // If dragging from sidebar, set dragged element in global state
    if (active.data.current?.type === 'component') {
      dispatch({
        type: 'SET_DRAGGED_ELEMENT',
        payload: {
          type: 'field',
          data: { fieldType: active.data.current.fieldType }
        }
      });
    }
  };

  const handleDragOver = (event: DragOverEvent) => {
    const { active, over } = event;

    if (!over || active.id === over.id) {
      return;
    }

    // Ensure currentPage is valid
    const validPageIndex = Math.min(state?.currentPage || 0, Math.max(0, state?.schema?.pages?.length || 1) - 1);
    const currentPage = state?.schema?.pages?.[validPageIndex];
    if (!currentPage) return;

    // Check if we're dragging a component (field type from palette)
    if (active.data.current?.type === 'component') {
      // For palette drags, we don't add fields in dragOver - that's handled in the drop event
      return;
    }

    // Handle Column Reordering
    if (active.data.current?.type === 'column') {
      const activeColumnId = active.id as string;
      const overColumnId = over.id as string;

      // Find sections
      const activeSection = currentPage.sections.find((s: FormSection) => s.columns?.some((c: FormColumn) => c.id === activeColumnId));
      const overSection = currentPage.sections.find((s: FormSection) => s.columns?.some((c: FormColumn) => c.id === overColumnId));

      if (activeSection && overSection && activeSection.id === overSection.id) {
        const activeColumn = activeSection.columns.find((c: FormColumn) => c.id === activeColumnId);
        const overColumn = overSection.columns.find((c: FormColumn) => c.id === overColumnId);

        if (activeColumn && overColumn) {
          // Handle moving between rows
          const activeRowId = activeColumn.rowId || 'row-default';
          const overRowId = overColumn.rowId || 'row-default';

          if (activeRowId !== overRowId) {
            // Create a signature for this operation
            const signature = `move-row-${activeColumnId}-${overRowId}`;
            if (lastDragState.current === signature) return;
            lastDragState.current = signature;

            // Move column to new row
            const newColumns = activeSection.columns.map((c: FormColumn) => {
              if (c.id === activeColumnId) {
                return { ...c, rowId: overRowId, width: '1fr' };
              }
              // Reset width for all columns in the target row (and source row) to ensure fluid layout
              if (c.rowId === overRowId || c.rowId === activeRowId) {
                return { ...c, width: '1fr' };
              }
              return c;
            });
            dispatch({
              type: 'UPDATE_SECTION',
              payload: {
                pageId: currentPage.id,
                sectionId: activeSection.id,
                section: { ...activeSection, columns: newColumns }
              }
            });
            return;
          }

          // Handle reordering within same row
          const oldIndex = activeSection.columns.findIndex((c: FormColumn) => c.id === activeColumnId);
          const newIndex = overSection.columns.findIndex((c: FormColumn) => c.id === overColumnId);

          if (oldIndex !== newIndex) {
            // Signature for reorder
            const signature = `reorder-col-${activeColumnId}-${newIndex}`;
            if (lastDragState.current === signature) return;
            lastDragState.current = signature;

            const newColumns = (arrayMove(activeSection.columns, oldIndex, newIndex) as FormColumn[]).map((col: FormColumn, idx: number) => ({ ...col, order: idx }));
            dispatch({
              type: 'UPDATE_SECTION',
              payload: {
                pageId: currentPage.id,
                sectionId: activeSection.id,
                section: { ...activeSection, columns: newColumns }
              }
            });
          }
        }
      }
      return;
    }

    // Handle reordering existing fields
    // Find the column and section containing the active element
    let activeColumn = null;
    let activeSection = null;
    for (let sectionIndex = 0; sectionIndex < currentPage.sections.length; sectionIndex++) {
      const section = currentPage.sections[sectionIndex];
      if (section.columns) {
            for (let columnIndex = 0; columnIndex < section.columns.length; columnIndex++) {
              const column = section.columns[columnIndex];
              if (column && column.fields?.some((f: FormField) => f.id === active.id)) {
                activeColumn = column;
                activeSection = section;
                break;
              }
            }
          }
      if (activeColumn) break;
    }

    // Find the column and section containing the over element
    let overColumn = null;
    let overSection = null;

    if (over.data.current?.type === 'field-dropzone') {
       const { sectionId, columnId } = over.data.current;
       overSection = currentPage.sections?.find((s: FormSection) => s.id === sectionId);
       if (overSection) {
         overColumn = overSection.columns?.find((c: FormColumn) => c.id === columnId);
       }
    } else {
        for (let sectionIndex = 0; sectionIndex < currentPage.sections.length; sectionIndex++) {
          const section = currentPage.sections[sectionIndex];
          if (section.columns) {
            for (let columnIndex = 0; columnIndex < section.columns.length; columnIndex++) {
              const column = section.columns[columnIndex];
              if (column.id === over.id || column.fields?.some((f: FormField) => f.id === over.id)) {
                overColumn = column;
                overSection = section;
                break;
              }
            }
          }
          if (overColumn) break;
        }
    }

    // Only allow reordering if we found valid columns
    if (!activeSection || !overSection || !activeColumn || !overColumn) {
      return;
    }

    const activeIndex = activeColumn.fields?.findIndex((f: FormField) => f.id === active.id) ?? -1;
    let overIndex = overColumn.fields?.findIndex((f: FormField) => f.id === over.id) ?? -1;

    // If dropped on the column container itself, append to end
    if (overIndex === -1 && over.id === overColumn.id) {
      overIndex = overColumn.fields?.length || 0;
    }

    if (activeIndex === -1 || overIndex === -1) return;

    // If moving between different columns, handle the move
    if (activeColumn.id !== overColumn.id) {
      // Signature for cross-column move
      const signature = `move-field-${active.id}-${overColumn.id}-${overIndex}`;
      if (lastDragState.current === signature) return;
      lastDragState.current = signature;

      // Move field between columns
      const fieldToMove = activeColumn.fields?.[activeIndex];
      if (!fieldToMove) return;

      const updatedActiveColumn = {
        ...activeColumn,
        fields: (activeColumn.fields || []).filter((f: FormField) => f.id !== active.id)
      };
      const updatedOverColumn = {
        ...overColumn,
        fields: [
          ...(overColumn.fields || []).slice(0, overIndex),
          fieldToMove,
          ...(overColumn.fields || []).slice(overIndex)
        ].map((field: FormField, index: number) => ({ ...field, order: index }))
      };

      dispatch({
        type: 'UPDATE_COLUMN',
        payload: {
          pageId: currentPage.id,
          sectionId: activeSection.id,
          columnId: activeColumn.id,
          column: updatedActiveColumn,
        },
      });
      dispatch({
        type: 'UPDATE_COLUMN',
        payload: {
          pageId: currentPage.id,
          sectionId: overSection.id,
          columnId: overColumn.id,
          column: updatedOverColumn,
        },
      });
    } else {
      // Reorder within the same column
      if (activeIndex === overIndex) {
        return;
      }

      // Signature for same-column reorder
      const signature = `reorder-field-${active.id}-${overIndex}`;
      if (lastDragState.current === signature) return;
      lastDragState.current = signature;

      const reorderedFields = arrayMove(activeColumn.fields || [], activeIndex, overIndex);
      const updatedFields = reorderedFields.map((field, index) => ({
        ...field,
        order: index,
      }));

      dispatch({
        type: 'UPDATE_COLUMN',
        payload: {
          pageId: currentPage.id,
          sectionId: activeSection.id,
          columnId: activeColumn.id,
          column: {
            ...activeColumn,
            fields: updatedFields,
          },
        },
      });
    }
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveId(null);
    setActiveItem(null);
    dispatch({ type: 'SET_DRAGGED_ELEMENT', payload: null });

    if (!over) return;

    // Ensure currentPage is valid
    const validPageIndex = Math.min(state?.currentPage || 0, Math.max(0, state?.schema?.pages?.length || 1) - 1);
    const currentPage = state?.schema?.pages?.[validPageIndex];
    if (!currentPage) return;

    // Handle drops on Field DropZones (inserting/moving fields)
    if (over.data.current?.type === 'field-dropzone') {
      const { sectionId, columnId, index } = over.data.current;
      const fieldType = active.data.current?.fieldType;

      // 1. New field from sidebar
      if (active.data.current?.type === 'component' && fieldType && fieldType !== 'column') {
        addField(currentPage.id, sectionId, columnId, fieldType, index);
        return;
      }

      // 2. Existing field reordering
      if (active.data.current?.type === 'field') {
        const activeFieldId = active.id;
        
        // Find active column/section
        let activeColumn = null;
        let activeSection = null;
        for (let sectionIndex = 0; sectionIndex < currentPage.sections.length; sectionIndex++) {
          const section = currentPage.sections[sectionIndex];
            if (section.columns) {
              for (let columnIndex = 0; columnIndex < section.columns.length; columnIndex++) {
                const column = section.columns[columnIndex];
                  if (column.fields?.some(f => f.id === activeFieldId)) {
                    activeColumn = column;
                    activeSection = section;
                    break;
                  }
              }
            }
            if (activeColumn) break;
        }

        if (activeColumn && activeSection) {
            const activeIndex = activeColumn.fields?.findIndex(f => f.id === activeFieldId) ?? -1;

            // Check if same column
            if (activeColumn.id === columnId) {
              // Same column reorder
              let newIndex = index;
              if (index > activeIndex) {
                  newIndex = index - 1;
              }

              if (newIndex !== activeIndex) {
                  const reorderedFields = arrayMove(activeColumn.fields || [], activeIndex, newIndex);
                  const updatedFields = reorderedFields.map((field, idx) => ({ ...field, order: idx }));

                  dispatch({
                    type: 'UPDATE_COLUMN',
                    payload: {
                        pageId: currentPage.id,
                        sectionId: activeSection.id,
                        columnId: activeColumn.id,
                        column: { ...activeColumn, fields: updatedFields }
                    }
                  });
              }
            } else {
              // Move to different column
              const targetSection = currentPage.sections.find(s => s.id === sectionId);
              const targetColumn = targetSection?.columns.find(c => c.id === columnId);

              if (targetSection && targetColumn) {
                  const fieldToMove = activeColumn.fields?.[activeIndex];
                  if (!fieldToMove) return;

                  // Remove from old
                  const updatedActiveFields = (activeColumn.fields || []).filter(f => f.id !== activeFieldId)
                    .map((f, i) => ({ ...f, order: i }));

                  // Add to new
                  const updatedTargetFields = [
                    ...(targetColumn.fields || []).slice(0, index),
                    fieldToMove,
                    ...(targetColumn.fields || []).slice(index)
                  ].map((f, i) => ({ ...f, order: i }));

                  dispatch({
                    type: 'UPDATE_COLUMN',
                    payload: {
                        pageId: currentPage.id,
                        sectionId: activeSection.id,
                        columnId: activeColumn.id,
                        column: { ...activeColumn, fields: updatedActiveFields }
                    }
                  });

                  dispatch({
                    type: 'UPDATE_COLUMN',
                    payload: {
                        pageId: currentPage.id,
                        sectionId: targetSection.id,
                        columnId: targetColumn.id,
                        column: { ...targetColumn, fields: updatedTargetFields }
                    }
                  });
              }
            }
        }
        return;
      }
    }

    // Handle drops on DropZones (adding new items)
    if (over.data.current?.type === 'dropzone') {
       const { sectionId, index, width, rowId } = over.data.current;
       const fieldType = active.data.current?.fieldType;

       // Strictly allow only 'column' type to be dropped on dropzones
       if (fieldType === 'column') {
          const newColumnId = `column-${Date.now()}`;
          
          // Add column
          addColumn(currentPage.id, sectionId, index, width, newColumnId, rowId);
       }
    }

    // Handle drops of component onto existing column (adding field to column)
    if (active.data.current?.type === 'component' && over.data.current?.type === 'column') {
      const fieldType = active.data.current.fieldType;
      const column = over.data.current.column;
      
      if (fieldType && fieldType !== 'column') {
        const section = currentPage.sections.find(s => s.columns?.some(c => c.id === column.id));
        if (section) {
          addField(currentPage.id, section.id, column.id, fieldType);
        }
      }
    }

    // Handle drops of component onto existing field (inserting field before target field)
    if (active.data.current?.type === 'component' && over.data.current?.type === 'field') {
      const fieldType = active.data.current.fieldType;
      const { columnId, sectionId, index } = over.data.current;

      if (fieldType && fieldType !== 'column' && columnId && sectionId) {
        addField(currentPage.id, sectionId, columnId, fieldType, index);
      }
    }
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collisionDetectionAlgorithm}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
      measuring={measuring}
      // autoScroll removed to use default behavior which handles layout shifts better
    >
      {children}
      {typeof document !== 'undefined' && createPortal(
        <DragOverlay dropAnimation={dropAnimation} className="cursor-grabbing z-50">
           {activeItem?.type === 'component' ? (
             <div className="p-2 border border-blue-400 bg-blue-50 rounded-md shadow-lg flex items-center space-x-2 w-48 opacity-90 cursor-grabbing">
                {getFieldIcon(activeItem.fieldType)}
                <span className="text-sm font-medium text-gray-900 capitalize">{activeItem.fieldType}</span>
             </div>
           ) : activeItem?.type === 'column' ? (
             <div className="p-4 border-2 border-dashed border-blue-400 bg-blue-50 rounded-md opacity-50 w-64 h-32 cursor-grabbing">
               {/* Simplified column preview */}
             </div>
           ) : activeItem?.type === 'field' ? (
             <div className="p-2 bg-white border border-gray-200 rounded shadow-md opacity-80 w-full cursor-grabbing">
                {/* Simplified field preview */}
                <div className="h-4 w-3/4 bg-gray-200 rounded mb-2"></div>
                <div className="h-8 w-full bg-gray-100 rounded"></div>
             </div>
           ) : null}
        </DragOverlay>,
        document.body
      )}
    </DndContext>
  );
}
