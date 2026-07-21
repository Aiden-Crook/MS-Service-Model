'use client';

import { useCallback } from 'react';
import { DragEndEvent } from '@dnd-kit/core';
import { FormBuilderState, FormBuilderAction } from '@/lib/form-builder-context';
import { FormField, FormSection, FormColumn } from '@/types/form-builder';

interface UseHierarchyDragDropProps {
  state: FormBuilderState;
  dispatch: React.Dispatch<FormBuilderAction>;
}

export function useHierarchyDragDrop({ state, dispatch }: UseHierarchyDragDropProps) {
  const handleDragEnd = useCallback((event: DragEndEvent) => {
    const { active, over } = event;
    if (!over) return;

    const activeData = active.data.current;
    const overData = over.data.current;

    if (!activeData || !overData) return;

    if (activeData.type === 'field' && (overData.type === 'column' || overData.type === 'field' || overData.type === 'section')) {
      const sourceFieldId = activeData.originalId;
      let sourcePageId: string | undefined, sourceSectionId: string | undefined, sourceColumnId: string | undefined;
      let foundSource = false;
      let sourceField: FormField | undefined = undefined;

      state.schema.pages.forEach((p) => {
        if (foundSource) return;
        p.sections.forEach((s) => {
          if (foundSource) return;
          (s.columns || []).forEach((c: FormColumn) => {
            if (foundSource) return;
            const field = c.fields.find((f) => f.id === sourceFieldId);
            if (field) {
              sourcePageId = p.id;
              sourceSectionId = s.id;
              sourceColumnId = c.id;
              sourceField = field;
              foundSource = true;
            }
          });
        });
      });

      if (!foundSource || !sourcePageId || !sourceSectionId || !sourceColumnId) return;

      if (overData.type === 'section') {
        const targetSectionId = overData.originalId;
        const targetPage = state.schema.pages.find((p) => p.sections.some((s) => s.id === targetSectionId));
        const targetSection = targetPage?.sections.find((s) => s.id === targetSectionId);

        if (targetPage && targetSection) {
          if (targetSection.columns && targetSection.columns.length > 0) {
            const targetColumnId = targetSection.columns[0].id;
            dispatch({
              type: 'MOVE_FIELD',
              payload: {
                sourcePageId,
                sourceSectionId,
                sourceColumnId,
                targetPageId: targetPage.id,
                targetSectionId: targetSection.id,
                targetColumnId,
                fieldId: sourceFieldId,
                index: targetSection.columns[0].fields.length,
              },
            });
          } else {
            const newColumnId = `column-${Date.now()}`;
            const newColumn = {
              id: newColumnId,
              title: '',
              width: '1fr',
              rowId: `row-${Date.now()}`,
              fields: sourceField ? [sourceField] : [],
              order: 0,
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            };
            dispatch({
              type: 'ADD_COLUMN',
              payload: {
                pageId: targetPage.id,
                sectionId: targetSection.id,
                column: newColumn,
              },
            });
          }
        }
      } else if (overData.type === 'column') {
        const targetColumnId = overData.originalId;
        let targetSection: FormSection | undefined;
        const targetPage = state.schema.pages.find((p) => {
          targetSection = p.sections.find((s) => s.columns?.some((c: FormColumn) => c.id === targetColumnId));
          return !!targetSection;
        });

        if (targetPage && targetSection) {
          dispatch({
            type: 'MOVE_FIELD',
            payload: {
              sourcePageId,
              sourceSectionId,
              sourceColumnId,
              targetPageId: targetPage.id,
              targetSectionId: targetSection.id,
              targetColumnId,
              fieldId: sourceFieldId,
              index: targetSection.columns?.find((c: FormColumn) => c.id === targetColumnId)?.fields.length || 0,
            },
          });
        }
      } else if (overData.type === 'field') {
        const targetFieldId = overData.originalId;
        let targetPageId: string | undefined, targetSectionId: string | undefined, targetColumnId: string | undefined;
        let foundTarget = false;

        state.schema.pages.forEach((p) => {
          if (foundTarget) return;
          p.sections.forEach((s) => {
            if (foundTarget) return;
            (s.columns || []).forEach((c: FormColumn) => {
              if (foundTarget) return;
              const field = c.fields.find((f) => f.id === targetFieldId);
              if (field) {
                targetPageId = p.id;
                targetSectionId = s.id;
                targetColumnId = c.id;
                foundTarget = true;
              }
            });
          });
        });

        if (foundTarget && targetPageId && targetSectionId && targetColumnId) {
          dispatch({
            type: 'MOVE_FIELD',
            payload: {
              sourcePageId,
              sourceSectionId,
              sourceColumnId,
              targetPageId,
              targetSectionId,
              targetColumnId,
              fieldId: sourceFieldId,
              index: 0,
            },
          });
        }
      }
    }
  }, [state.schema.pages, dispatch]);

  return {
    handleDragEnd,
  };
}
