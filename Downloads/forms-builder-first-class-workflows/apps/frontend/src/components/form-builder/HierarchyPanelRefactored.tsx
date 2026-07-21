'use client';

import { useState, useMemo } from 'react';
import { Plus, FileText } from 'lucide-react';
import { useDndContext, useSensor, useSensors, PointerSensor, DragOverlay } from '@dnd-kit/core';
import { useFormBuilder } from '@/lib/form-builder-context';
import { useI18n } from '@/lib/i18n-context';
import { useCollaborativeContext } from '@/lib/collaborative-context';
import { TreeNode } from '@/types/form-builder';
import { cn } from '@/lib/utils';

import { HierarchyItem } from './HierarchyItem';
import { HierarchyControls } from './HierarchyControls';
import { useHierarchyTree } from '@/hooks/useHierarchyTree';
import { useHierarchyDragDrop } from '@/hooks/useHierarchyDragDrop';
import { useExpandedNodes } from '@/hooks/useExpandedNodes';

interface CollaborativeUser {
  id: number | null;
  selection?: string;
  name: string;
  color: string;
}

interface SelectedElement {
  type: 'page' | 'section' | 'column' | 'field' | 'answer';
  id: string;
}

export function HierarchyPanelRefactored() {
  const { state, addPage, addSection, addField, addColumn: addContextColumn, dispatch } = useFormBuilder();
  const { users = [], myId = null } = useCollaborativeContext() || { users: [], myId: null };
  const { t } = useI18n();

  const [searchQuery, setSearchQuery] = useState('');
  const { expandedNodes, toggleNode, expandAll, collapseAll } = useExpandedNodes();

  const { tree, filteredTree } = useHierarchyTree({
    schema: state.schema,
    searchQuery
  });

  const { handleDragEnd } = useHierarchyDragDrop({ state, dispatch });

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    })
  );

  const addColumn = (sectionId: string) => {
    const page = state.schema.pages.find(p => p.sections.some(s => s.id === sectionId));
    if (page) {
      const section = page.sections.find(s => s.id === sectionId);
      let lastRowId: string | undefined;
      if (section && section.columns && section.columns.length > 0) {
        const lastColumn = section.columns[section.columns.length - 1];
        lastRowId = lastColumn.rowId;
      }
      addContextColumn(page.id, sectionId, undefined, '1fr', undefined, lastRowId);
    }
  };

  const selectElement = (type: 'page' | 'section' | 'column' | 'field' | 'answer', id: string) => {
    dispatch({ type: 'SELECT_ELEMENT', payload: { type, id } });

    if (type === 'page') {
      const pageIndex = state.schema.pages.findIndex(page => page.id === id);
      if (pageIndex !== -1) {
        dispatch({ type: 'SET_CURRENT_PAGE', payload: pageIndex });
      }
    }
  };

  const getLockedByUser = (nodeId: string) => {
    return (users as CollaborativeUser[]).find(
      u => u.selection === nodeId && u.id !== myId && myId !== null
    );
  };

  const getAllNodeIds = (nodes: TreeNode[]): string[] => {
    let ids: string[] = [];
    nodes.forEach(node => {
      ids.push(node.id);
      if (node.children) {
        ids = [...ids, ...getAllNodeIds(node.children)];
      }
    });
    return ids;
  };

  const displayTree = searchQuery ? filteredTree : tree;

  return (
    <div className="flex flex-col h-full">
      <HierarchyControls
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onExpandAll={() => expandAll(getAllNodeIds(displayTree))}
        onCollapseAll={collapseAll}
      />

      <div className="mb-4 space-y-2">
        <button
          onClick={addPage}
          className="w-full flex items-center justify-center space-x-2 px-3 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 text-sm font-medium transition-colors"
        >
          <Plus className="h-4 w-4" />
          <span>{t('add_page')}</span>
        </button>

        {state.selectedElement?.type === 'page' && (
          <button
            onClick={() => addSection((state.selectedElement as SelectedElement).id)}
            className="w-full flex items-center justify-center space-x-2 px-3 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 text-sm font-medium transition-colors"
          >
            <Plus className="h-4 w-4" />
            <span>{t('add_section')}</span>
          </button>
        )}

        {state.selectedElement?.type === 'section' && (
          <>
            <button
              onClick={() => addColumn((state.selectedElement as SelectedElement).id)}
              disabled={(() => {
                const section = state.schema.pages
                  .flatMap(page => page.sections)
                  .find(s => s.id === (state.selectedElement as SelectedElement).id);
                return section && Array.isArray(section.columns) && section.columns.length >= 4;
              })()}
              className={cn(
                "w-full flex items-center justify-center space-x-2 px-3 py-2 text-sm font-medium rounded-md transition-colors",
                (() => {
                  const section = state.schema.pages
                    .flatMap(page => page.sections)
                    .find(s => s.id === (state.selectedElement as SelectedElement).id);
                  return section && Array.isArray(section.columns) && section.columns.length >= 4
                    ? 'bg-gray-400 text-gray-200 cursor-not-allowed'
                    : 'bg-orange-600 text-white hover:bg-orange-700';
                })()
              )}
              title={(() => {
                const section = state.schema.pages
                  .flatMap(page => page.sections)
                  .find(s => s.id === (state.selectedElement as SelectedElement).id);
                return section && Array.isArray(section.columns) && section.columns.length >= 4
                  ? t('max_columns_allowed')
                  : t('add_column');
              })()}
            >
              <Plus className="h-4 w-4" />
              <span>{t('add_column')}</span>
            </button>

            <button
              onClick={() => {
                const page = state.schema.pages.find(p => p.sections.some(s => s.id === (state.selectedElement as SelectedElement).id));
                const section = page?.sections.find(s => s.id === (state.selectedElement as SelectedElement).id);
                if (page && section && section.columns && section.columns.length > 0) {
                  addField(page.id, section.id, section.columns[0].id, 'text');
                }
              }}
              className="w-full flex items-center justify-center space-x-2 px-3 py-2 bg-purple-600 text-white rounded-md hover:bg-purple-700 text-sm font-medium transition-colors"
            >
              <Plus className="h-4 w-4" />
              <span>{t('add_field')}</span>
            </button>
          </>
        )}
      </div>

      <div 
        className="flex-1 overflow-y-auto min-h-0"
        role="tree"
        aria-label="Form hierarchy"
      >
        <div className="space-y-1">
          {displayTree.map(node => {
            const lockedBy = getLockedByUser(node.id);
            return (
              <HierarchyItem
                key={node.id}
                node={node}
                level={0}
                expandedNodes={expandedNodes}
                toggleExpanded={toggleNode}
                selectElement={selectElement}
                selectedElement={state.selectedElement || undefined}
                lockedBy={lockedBy}
                isLocked={!!lockedBy}
              />
            );
          })}
        </div>

        {state.schema.pages.length === 0 && (
          <div className="text-center py-8 text-gray-500">
            <FileText className="h-12 w-12 mx-auto mb-4 text-gray-300" />
            <p className="text-sm">{t('no_pages_yet')}</p>
            <p className="text-xs">{t('click_add_page')}</p>
          </div>
        )}
      </div>

      <DragOverlay />
    </div>
  );
}
