'use client';

import { useState, useMemo, useCallback } from 'react';
import { FileText, Type, Plus, Settings, Zap, Mail, Database, Webhook, CheckCircle, Search, Trash2 } from 'lucide-react';
import { DndContext, DragOverlay, useSensor, useSensors, PointerSensor } from '@dnd-kit/core';
import { useFormBuilder } from '@/lib/form-builder-context';
import { useI18n } from '@/lib/i18n-context';
import { useCollaborativeContext } from '@/lib/collaborative-context';
import { usePlugins } from '@/lib/plugin-context';
import { useToast } from '@/components/ui/use-toast';
import { Plugin } from '@/lib/plugin-service';

import { DraggableSidebarItem } from '@/components/form-builder/DraggableSidebarItem';
import { HierarchyItem } from './HierarchyItem';
import { HierarchyControls } from './HierarchyControls';
import { useHierarchyTree } from '@/hooks/useHierarchyTree';
import { useHierarchyDragDrop } from '@/hooks/useHierarchyDragDrop';
import { useExpandedNodes } from '@/hooks/useExpandedNodes';
import { fieldRegistrySystem } from '@/lib/field-registry-system';
import { useFeatures } from '@/hooks/useFeatures';
import { Lock } from 'lucide-react';

export function HierarchyPanel() {
  const { state, addPage, addSection, addField, addColumn: addContextColumn, dispatch } = useFormBuilder();
  const { users, myId } = useCollaborativeContext() || { users: [], myId: null };
  const { plugins } = usePlugins();
  const { t } = useI18n();
  const { isEnabled, logUsage } = useFeatures();
  const { toast } = useToast();

  const isFieldLocked = (fieldType: string) => {
    if (fieldType === 'signature') return !isEnabled('signature-fields');
    return false;
  };

  const handleFieldClick = (fieldType: string, label: string) => {
    if (isFieldLocked(fieldType)) {
      toast({
        title: t('premium_feature') || "Premium Feature",
        description: t('feature_not_available_plan') || "This field type is not available on your current plan.",
        variant: "destructive"
      });
      return;
    }

    const pageIndex = Math.min(state.currentPage || 0, Math.max(0, state.schema.pages.length - 1));
    const currentPage = state.schema.pages[pageIndex];
    if (!currentPage) {
      toast({
        title: t('no_pages_yet') || "No pages yet",
        description: t('create_first_page_hierarchy') || "Create a page first.",
        variant: "destructive"
      });
      return;
    }

    const selectedElement = state.selectedElement;
    let targetSection = currentPage.sections.find(s => s.id === selectedElement?.id);
    let targetColumnId: string | undefined;

    if (selectedElement?.type === 'column') {
      targetSection = currentPage.sections.find(s => s.id === selectedElement.parentId);
      targetColumnId = selectedElement.id;
    } else if (selectedElement?.type === 'field') {
      targetSection = currentPage.sections.find(s => s.columns?.some(c => c.id === selectedElement.parentId));
      targetColumnId = selectedElement.parentId;
    }

    // Fall back to the last section on the page if nothing usable is selected.
    if (!targetSection) {
      targetSection = currentPage.sections[currentPage.sections.length - 1];
    }

    if (!targetSection) {
      toast({
        title: t('no_sections_yet') || "No sections yet",
        description: t('add_section_first') || "Add a section to the page first.",
        variant: "destructive"
      });
      return;
    }

    if (!targetColumnId) {
      targetColumnId = targetSection.columns?.[0]?.id;
    }

    if (!targetColumnId) {
      toast({
        title: t('no_columns_yet') || "No columns yet",
        description: t('add_column_first') || "This section has no columns yet.",
        variant: "destructive"
      });
      return;
    }

    addField(currentPage.id, targetSection.id, targetColumnId, fieldType as any);

    if (fieldType === 'signature') {
      logUsage('signature-fields', 'add_field_click');
    }
  };

  const handleAddWorkflow = (type: string) => {
    const workflowId = `workflow-${Date.now()}`;
    const workflowName = t(`action_${type}`) || type;
    
    dispatch({
      type: 'ADD_WORKFLOW',
      payload: {
        id: workflowId,
        name: workflowName,
        enabled: true,
        trigger: {
          type: 'form_submit',
          config: {}
        },
        actions: [
          {
            id: `action-${Date.now()}`,
            type: type as any,
            config: {}
          }
        ]
      }
    });

    toast({
      title: t('workflow_added') || "Workflow Added",
      description: `${workflowName} ${t('workflow_added_desc') || "has been added to your form."}`,
    });
  };

  const [fieldSearch, setFieldSearch] = useState('');

  const groupedPlugins = useMemo(() => {
    const groups: Record<string, Plugin[]> = {};
    plugins.filter(p => p.type === 'form-field').forEach(p => {
      const category = p.category || 'Plugins';
      if (!groups[category]) {
        groups[category] = [];
      }
      groups[category].push(p);
    });
    return groups;
  }, [plugins]);

  const addColumn = (sectionId: string) => {
    const page = state.schema.pages.find(p => p.sections.some(s => s.id === sectionId));
    if (page) {
      const section = page.sections.find(s => s.id === sectionId);
      // Find the last rowId to append to, or undefined to create new row
      let lastRowId: string | undefined;
      if (section && section.columns && section.columns.length > 0) {
        // Get the rowId of the last column
        const lastColumn = section.columns[section.columns.length - 1];
        lastRowId = lastColumn.rowId;
      }
      addContextColumn(page.id, sectionId, undefined, '1fr', undefined, lastRowId);
    }
  };

  const [activeTab, setActiveTab] = useState<'actions' | 'hierarchy'>('actions');
  const [searchQuery, setSearchQuery] = useState('');

  const { tree, filteredTree } = useHierarchyTree({
    schema: state.schema,
    searchQuery
  });

  const { expandedNodes, toggleNode, expandAll: expandAllNodes, collapseAll } = useExpandedNodes();

  const getAllNodeIds = useCallback((nodes: typeof tree): string[] => {
    const ids: string[] = [];
    const traverse = (nodeList: typeof tree) => {
      nodeList.forEach(node => {
        ids.push(node.id);
        if (node.children) {
          traverse(node.children);
        }
      });
    };
    traverse(nodes);
    return ids;
  }, [tree]);

  const handleExpandAll = useCallback(() => {
    expandAllNodes(getAllNodeIds(tree));
  }, [tree, expandAllNodes, getAllNodeIds]);

  const selectElement = (type: 'page' | 'section' | 'column' | 'field' | 'answer', id: string) => {
    dispatch({ type: 'SELECT_ELEMENT', payload: { type, id } });

    // If selecting a page, also switch the current page view
    if (type === 'page') {
      const pageIndex = state.schema.pages.findIndex(page => page.id === id);
      if (pageIndex !== -1) {
        dispatch({ type: 'SET_CURRENT_PAGE', payload: pageIndex });
      }
    }
  };

  const getFieldTypeClassName = (fieldType: string) => {
    const baseClasses = "p-2 border border-gray-200 rounded-md hover:border-blue-300 hover:bg-blue-50 cursor-move transition-all duration-200 text-left";
    const isDragging = state.draggedElement?.type === 'field' && state.draggedElement.data?.fieldType === fieldType;
    const dragClasses = isDragging ? 'opacity-50 scale-95 shadow-lg border-blue-400 bg-blue-50' : '';

    return `${baseClasses} ${dragClasses}`;
  };

  const handleDragEnd = (event: any) => {
    const { active, over } = event;
    
    if (over && active.data.current?.type === 'component') {
      const fieldType = active.data.current.fieldType;
      
      // Feature gating for drag and drop is handled by DraggableSidebarItem's disabled prop,
      // but we add a safety check here too.
      if (isFieldLocked(fieldType)) {
        handleFieldClick(fieldType, fieldType);
        return;
      }

      // If it's a signature field, log its usage
      if (fieldType === 'signature') {
        logUsage('signature-fields', 'add_field_drag');
      }
    }

    // Call the original handleDragEnd logic
    originalHandleDragEnd(event);
  };

  const { handleDragEnd: originalHandleDragEnd } = useHierarchyDragDrop({ state, dispatch });

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    })
  );

  return (
    <div className="flex flex-col h-full">
      {/* Tabs */}
      <div className="flex border-b border-gray-200">
        <button
          onClick={() => setActiveTab('actions')}
          className={`flex-1 py-2 px-3 text-sm font-medium border-b-2 ${
            activeTab === 'actions'
              ? 'border-blue-500 text-blue-600'
              : 'border-transparent text-gray-500 hover:text-gray-700'
          }`}
        >
          {t('fields_and_actions')}
        </button>
        <button
          onClick={() => setActiveTab('hierarchy')}
          className={`flex-1 py-2 px-3 text-sm font-medium border-b-2 ${
            activeTab === 'hierarchy'
              ? 'border-blue-500 text-blue-600'
              : 'border-transparent text-gray-500 hover:text-gray-700'
          }`}
        >
          {t('hierarchy')}
        </button>
      </div>

      {/* Tab Content */}
      <div className="flex-1 overflow-y-auto min-h-0">
        {activeTab === 'actions' ? (
          <div className="p-4">
            {/* Field Palette */}
            <div className="mb-6">
              <h3 className="text-sm font-medium text-gray-900 mb-3 flex items-center">
                <Type className="h-4 w-4 mr-2" />
                {t('field_types')}
              </h3>

              {/* Search Box */}
              <div className="relative mb-4">
                <input
                  type="text"
                  placeholder="Search fields..."
                  value={fieldSearch}
                  onChange={(e) => setFieldSearch(e.target.value)}
                  className="w-full px-3 py-2 pl-9 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
              </div>

              <div className="space-y-4">
                {/* Dynamic Plugin Categories */}
                {Object.entries(groupedPlugins).map(([category, categoryPlugins]) => {
                  const hasVisiblePlugins = categoryPlugins.some(p => !fieldSearch || p.name.toLowerCase().includes(fieldSearch.toLowerCase()));
                  const matchesCategory = !fieldSearch || category.toLowerCase().includes(fieldSearch.toLowerCase());
                  
                  if (!hasVisiblePlugins && !matchesCategory) return null;

                  return (
                    <div key={category}>
                      <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">{category}</h4>
                      <div className="grid grid-cols-1 gap-2">
                          {categoryPlugins.map(plugin => {
                            const locked = isFieldLocked(plugin.key);
                            return (
                              (!fieldSearch || plugin.name.toLowerCase().includes(fieldSearch.toLowerCase()) || matchesCategory) && (
                                <DraggableSidebarItem 
                                  key={plugin.id} 
                                  fieldType={plugin.key} 
                                  className={`${getFieldTypeClassName(plugin.key)} ${locked ? 'opacity-60 grayscale cursor-not-allowed' : ''}`}
                                  disabled={locked}
                                  onClick={() => handleFieldClick(plugin.key, plugin.name)}
                                >
                                  <div className="flex items-center justify-between w-full">
                                    <div className="flex items-center space-x-2">
                                      <Zap className={`h-4 w-4 ${locked ? 'text-gray-400' : 'text-yellow-600'}`} />
                                      <span className={`text-sm ${locked ? 'text-gray-500' : 'text-gray-700'}`}>{plugin.name}</span>
                                    </div>
                                    {locked && <Lock className="h-3 w-3 text-gray-400" />}
                                  </div>
                                </DraggableSidebarItem>
                              )
                            );
                          })}
                      </div>
                    </div>
                  );
                })}

                {/* Dynamic Field Categories from Registry */}
                {(() => {
                  const allFields = fieldRegistrySystem.getAll();
                  const categories = ['basic', 'choice', 'layout', 'special', 'advanced'] as const;
                  const categoryTitles: Record<string, string> = {
                    basic: t('basic_inputs') || 'Basic Inputs',
                    choice: t('choice_fields') || 'Choice Fields',
                    layout: t('layout_elements') || 'Layout Elements',
                    special: t('special_fields') || 'Special Fields',
                    advanced: t('advanced_fields') || 'Advanced Fields'
                  };

                  return categories.map(category => {
                    const fields = allFields.filter(f => (f.category || 'special') === category && !f.hidden);
                    
                    // Filter by search
                    const visibleFields = fields.filter(f => 
                      !fieldSearch || 
                      f.type.toLowerCase().includes(fieldSearch.toLowerCase()) || 
                      f.label.toLowerCase().includes(fieldSearch.toLowerCase())
                    );

                    if (visibleFields.length === 0) return null;

                    return (
                      <div key={category}>
                        <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
                          {categoryTitles[category]}
                        </h4>
                        <div className="grid grid-cols-1 gap-2">
                          {visibleFields.map(field => {
                            const locked = isFieldLocked(field.type);
                            return (
                              <DraggableSidebarItem 
                                key={field.type} 
                                fieldType={field.type} 
                                className={`${getFieldTypeClassName(field.type)} ${locked ? 'opacity-60 grayscale cursor-not-allowed' : ''}`}
                                disabled={locked}
                                onClick={() => handleFieldClick(field.type, field.label)}
                              >
                                <div className="flex items-center justify-between w-full">
                                  <div className="flex items-center space-x-2">
                                    {field.icon && <field.icon className={`h-4 w-4 ${locked ? 'text-gray-400' : 'text-gray-600'}`} />} 
                                    <span className={`text-sm ${locked ? 'text-gray-500' : 'text-gray-700'}`}>{field.label}</span>
                                  </div>
                                  {locked && <Lock className="h-3 w-3 text-gray-400" />}
                                </div>
                              </DraggableSidebarItem>
                            );
                          })}
                        </div>
                      </div>
                    );
                  });
                })()}
              </div>
            </div>
          </div>
        ) : activeTab === 'hierarchy' ? (
          <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
            <div className="p-4">
              {/* Hierarchy Controls */}
              <HierarchyControls
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                onExpandAll={handleExpandAll}
                onCollapseAll={collapseAll}
              />
            
            {/* Quick Actions */}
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
                  onClick={() => addSection(state.selectedElement!.id)}
                  className="w-full flex items-center justify-center space-x-2 px-3 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 text-sm font-medium transition-colors"
                >
                  <Plus className="h-4 w-4" />
                  <span>{t('add_section')}</span>
                </button>
              )}

              {state.selectedElement?.type === 'section' && (
                <>
                  <button
                    onClick={() => addColumn(state.selectedElement!.id)}
                    disabled={(() => {
                      const section = state.schema.pages
                        .flatMap(page => page.sections)
                        .find(s => s.id === state.selectedElement!.id);
                      return section && Array.isArray(section.columns) && section.columns.length >= 4;
                    })()}
                    className={`w-full flex items-center justify-center space-x-2 px-3 py-2 text-sm font-medium rounded-md transition-colors ${
                      (() => {
                        const section = state.schema.pages
                          .flatMap(page => page.sections)
                          .find(s => s.id === state.selectedElement!.id);
                        return section && Array.isArray(section.columns) && section.columns.length >= 4
                          ? 'bg-gray-400 text-gray-200 cursor-not-allowed'
                          : 'bg-orange-600 text-white hover:bg-orange-700';
                      })()
                    }`}
                    title={(() => {
                      const section = state.schema.pages
                        .flatMap(page => page.sections)
                        .find(s => s.id === state.selectedElement!.id);
                      return section && Array.isArray(section.columns) && section.columns.length >= 4
                        ? t('max_columns_allowed')
                        : t('add_column');
                    })()}
                  >
                    <Database className="h-4 w-4" />
                    <span>{t('add_column')}</span>
                  </button>

                  <button
                    onClick={() => {
                      const page = state.schema.pages.find(p => p.sections.some(s => s.id === state.selectedElement?.id));
                      const section = page?.sections.find(s => s.id === state.selectedElement?.id);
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

            {/* Tree Structure */}
            <div className="space-y-1">
              {(searchQuery ? filteredTree : tree).map(node => {
                const lockedBy = users.find(u => u.selection === node.id && u.id !== myId && myId !== null);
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
          </DndContext>
        ) : (
          <div className="p-4">
            {/* Workflows Section */}
            <div className="mb-6">
              <h3 className="text-sm font-medium text-gray-900 mb-3 flex items-center">
                <Zap className="h-4 w-4 mr-2" />
                {t('workflows')}
              </h3>

              {state.schema.workflows.length === 0 ? (
                <div className="text-center py-4 border-2 border-dashed border-gray-200 rounded-md">
                  <Zap className="h-8 w-8 text-gray-400 mx-auto mb-2" />
                  <p className="text-sm text-gray-500">{t('no_workflows')}</p>
                  <button className="text-xs text-blue-600 hover:text-blue-700 mt-1">
                    {t('add_workflow')}
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  {state.schema.workflows.map(workflow => (
                    <div key={workflow.id} className="flex items-center justify-between p-2 bg-gray-50 rounded-md">
                      <span className="text-sm text-gray-700">{workflow.name}</span>
                      <Settings className="h-4 w-4 text-gray-400" />
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Form Actions */}
            <div>
              <h3 className="text-sm font-medium text-gray-900 mb-3 flex items-center">
                <Settings className="h-4 w-4 mr-2" />
                {t('form_actions')}
              </h3>

              <div className="space-y-2">
                <button 
                  onClick={() => handleAddWorkflow('send_email')}
                  className="w-full text-left p-2 text-sm text-gray-600 hover:bg-gray-50 rounded-md transition-colors flex items-center"
                >
                  <span className="mr-2">📧</span> {t('action_send_email')}
                </button>
                <button 
                  onClick={() => handleAddWorkflow('api_call')}
                  className="w-full text-left p-2 text-sm text-gray-600 hover:bg-gray-50 rounded-md transition-colors flex items-center"
                >
                  <span className="mr-2">🔗</span> {t('action_api_call')}
                </button>
                <button 
                  onClick={() => handleAddWorkflow('update_variable')}
                  className="w-full text-left p-2 text-sm text-gray-600 hover:bg-gray-50 rounded-md transition-colors flex items-center"
                >
                  <span className="mr-2">💾</span> {t('action_update_variable')}
                </button>
                <button 
                  onClick={() => handleAddWorkflow('webhook')}
                  className="w-full text-left p-2 text-sm text-gray-600 hover:bg-gray-50 rounded-md transition-colors flex items-center"
                >
                  <span className="mr-2">🎯</span> {t('action_webhook')}
                </button>
              </div>
            </div>

            {/* Finish Actions */}
            <div className="mt-6">
              <h3 className="text-sm font-medium text-gray-900 mb-3 flex items-center">
                <CheckCircle className="h-4 w-4 mr-2" />
                {t('finish_actions')}
              </h3>

              <p className="text-xs text-gray-600 mb-3">
                {t('drag_finish_actions_desc')}
              </p>

              <div className="min-h-32 border-2 border-dashed border-gray-200 rounded-md p-4">
                {/* Display Current Workflows */}
                {(state.schema.workflows || []).length > 0 ? (
                  <div className="space-y-2 mb-4">
                    {state.schema.workflows.map((workflow) => (
                      <div key={workflow.id} className="flex items-center justify-between p-2 bg-white border rounded-md shadow-sm">
                        <div className="flex items-center space-x-2 overflow-hidden">
                          <Zap className="h-3 w-3 text-yellow-500 flex-shrink-0" />
                          <span className="text-xs font-medium truncate">{workflow.name}</span>
                        </div>
                        <button 
                          onClick={() => dispatch({ type: 'DELETE_WORKFLOW', payload: workflow.id })}
                          className="text-gray-400 hover:text-red-500 transition-colors"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center text-gray-400 mb-3">
                    <CheckCircle className="h-8 w-8 mx-auto mb-2" />
                    <p className="text-sm">{t('drop_finish_actions_here')}</p>
                  </div>
                )}

                {/* Available Actions Palette */}
                <div className="space-y-2">
                  <div className="text-xs font-medium text-gray-700 uppercase tracking-wide mb-2">
                    {t('available_actions')}
                  </div>

                  <div className="grid grid-cols-1 gap-1">
                    <div 
                      onClick={() => handleAddWorkflow('send_email')}
                      className="flex items-center justify-between p-2 bg-blue-50 border border-blue-200 rounded-md cursor-pointer hover:bg-blue-100 transition-colors"
                    >
                      <div className="flex items-center space-x-2">
                        <Mail className="h-3 w-3 text-blue-600" />
                        <span className="text-xs text-gray-700">{t('action_send_confirmation_email')}</span>
                      </div>
                      <div className="text-xs text-gray-500">{t('add')}</div>
                    </div>

                    <div 
                      onClick={() => handleAddWorkflow('save_to_database')}
                      className="flex items-center justify-between p-2 bg-green-50 border border-green-200 rounded-md cursor-pointer hover:bg-green-100 transition-colors"
                    >
                      <div className="flex items-center space-x-2">
                        <Database className="h-3 w-3 text-green-600" />
                        <span className="text-xs text-gray-700">{t('action_save_to_database')}</span>
                      </div>
                      <div className="text-xs text-gray-500">{t('add')}</div>
                    </div>

                    <div 
                      onClick={() => handleAddWorkflow('trigger_webhook')}
                      className="flex items-center justify-between p-2 bg-purple-50 border border-purple-200 rounded-md cursor-pointer hover:bg-purple-100 transition-colors"
                    >
                      <div className="flex items-center space-x-2">
                        <Webhook className="h-3 w-3 text-purple-600" />
                        <span className="text-xs text-gray-700">{t('action_trigger_webhook')}</span>
                      </div>
                      <div className="text-xs text-gray-500">{t('add')}</div>
                    </div>

                    <div 
                      onClick={() => handleAddWorkflow('update_crm')}
                      className="flex items-center justify-between p-2 bg-orange-50 border border-orange-200 rounded-md cursor-pointer hover:bg-orange-100 transition-colors"
                    >
                      <div className="flex items-center space-x-2">
                        <Settings className="h-3 w-3 text-orange-600" />
                        <span className="text-xs text-gray-700">{t('action_update_crm')}</span>
                      </div>
                      <div className="text-xs text-gray-500">{t('add')}</div>
                    </div>

                    <div 
                      onClick={() => handleAddWorkflow('send_notification')}
                      className="flex items-center justify-between p-2 bg-red-50 border border-red-200 rounded-md cursor-pointer hover:bg-red-100 transition-colors"
                    >
                      <div className="flex items-center space-x-2">
                        <CheckCircle className="h-3 w-3 text-red-600" />
                        <span className="text-xs text-gray-700">{t('action_send_notification')}</span>
                      </div>
                      <div className="text-xs text-gray-500">{t('add')}</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
