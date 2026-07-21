'use client';

import { useState, useEffect } from 'react';
import { fieldRegistrySystem } from '@/lib/field-registry-system';
import {
  Settings,
  Eye,
  Code,
  Palette,
  Zap,
  Library,
  Trash2,
  GripVertical,
  Type,
  AlignLeft,
  AlignCenter,
  AlignRight,
  ArrowUpFromLine,
  ArrowDownFromLine,
  CheckCircle,
  GitBranch,
  MoreHorizontal,
  ChevronDown,
  ChevronRight,
  Hash,
  Calendar,
  Mail,
  FileText,
  ToggleLeft,
  List,
  Circle,
  Square,
  Upload,
  Eye as EyeIcon,
  EyeOff,
  Calculator,
  Filter,
  Database,
  Globe,
  Sliders,
  Image,
  Phone,
  Percent,
  DollarSign,
  Clock,
  Webhook,
  Minus,
  MoveVertical,
  PenTool,
  Users,
  Copy,
  Plus,
  Search,
  Link,
  AlertCircle,
  AlertTriangle,
  RefreshCw,
  Table,
  MapPin,
  Key,
  Shield
} from 'lucide-react';
import { useFormBuilder } from '@/lib/form-builder-context';
import { useCollaborativeContext } from '@/lib/collaborative-context';
import { FormPage, FormSection, FormColumn, FormField, FieldType, DataType, ColumnWidth, FieldOption, FormSettings, PageApprovalConfig } from '@/types/form-builder';
import { DataSourceSettings } from './DataSourceSettings';
import { useFragments } from '@/lib/fragment-context';
import { useToast } from '@/components/ui/use-toast';
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors, DragEndEvent } from '@dnd-kit/core';
import { SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { arrayMove } from '@dnd-kit/sortable';
import { variableValidationService } from '@/services/variable-validation.service';

import { ConditionBuilder } from './ConditionBuilder';
import { InputWithVariables } from './InputWithVariables';
import { useI18n } from '@/lib/i18n-context';
import { Switch } from '@/components/ui/switch';
import { BackupSettings } from './BackupSettings';
import { useAuth } from '@/lib/auth';

const SYSTEM_VARIABLES = [
  'organization.name',
  'organization.phoneNumber',
  'organization.email',
  'organization.supportEmail',
  'tenant.name',
  'tenant.phoneNumber',
  'tenant.email',
  'tenant.supportEmail',
  'user.name',
  'user.email'
];

import { usePlugins } from '@/lib/plugin-context';
import { Plugin } from '@/lib/plugin-service';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PluginConfigForm } from '@/components/plugin/PluginConfigForm';
import { ChoiceFieldOptions } from './properties/ChoiceFieldOptions';
import { TransformFormatEditor } from './properties/TransformFormatEditor';
import { DependenciesList } from './DependenciesList';

/**
 * Tab component for editing Answer-specific properties.
 */
function AnswerGeneralTab({ 
  field, 
  answerId, 
  onUpdate,
  variables = []
}: { 
  field: FormField; 
  answerId: string | null;
  onUpdate: (updates: Partial<FormField>) => void; 
  variables?: any[];
}) {
  const { t } = useI18n();
  const { toast } = useToast();
  
  // Find the specific answer being edited
  const answer = field.answers?.find(a => a.id === answerId) || 
                 (answerId === 'default' || !answerId ? field.answers?.find(a => a.id === 'default') : null);
  
  const updateAnswerProperty = (key: string, value: any) => {
    const currentAnswers = field.answers || [];
    const targetId = answerId || 'default';
    
    let answerExists = currentAnswers.some(a => a.id === targetId);
    let updatedAnswers;

    if (!answerExists) {
      // Add a new answer entry if it doesn't exist
      updatedAnswers = [
        ...currentAnswers,
        {
          id: targetId,
          name: targetId === 'default' ? 'Default Answer' : targetId,
          properties: { [key]: value }
        }
      ];
    } else {
      updatedAnswers = currentAnswers.map(a => {
        if (a.id === targetId) {
          return {
            ...a,
            properties: {
              ...(a.properties || {}),
              [key]: value
            }
          };
        }
        return a;
      });
    }

    onUpdate({ answers: updatedAnswers });
  };

  const currentProperties = answer?.properties || {};

  return (
    <div className="space-y-6 p-4">
      <div className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
        <Database className="h-5 w-5 text-blue-600" />
        <div>
          <div className="font-medium text-gray-900">
            {answer?.name || answer?.label || t('answer_properties') || 'Answer Properties'}
          </div>
          <div className="text-sm text-gray-500">{t('configure_answer_output')}</div>
        </div>
      </div>

      <div className="space-y-4">
        <div className="flex items-center justify-between p-2 border border-gray-100 rounded-md bg-white">
          <div className="space-y-0.5">
            <Label htmlFor="allow-save" className="text-sm font-medium">{t('allow_save') || 'Allow save'}</Label>
            <p className="text-xs text-gray-500">{t('allow_save_desc') || 'Enable saving this answer to the database'}</p>
          </div>
          <Switch
            id="allow-save"
            checked={currentProperties.allowSave ?? true}
            onCheckedChange={(checked) => updateAnswerProperty('allowSave', checked)}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="transform-format" className="text-sm font-medium">{t('transform_format') || 'Transform/Format'}</Label>
          <TransformFormatEditor
            value={currentProperties.transformFormat || ''}
            onChange={(val) => updateAnswerProperty('transformFormat', val)}
            variables={variables}
          />
          <p className="text-xs text-gray-500">
            {t('transform_format_desc') || 'Define how this answer should be formatted or transformed.'}
          </p>
        </div>

        <div className="mt-4 pt-4 border-t border-gray-100">
          <Label className="text-sm font-medium text-gray-700 mb-2 block">{t('variable_reference') || 'Variable Reference'}</Label>
          <div className="flex gap-2">
            <code className="flex-1 px-3 py-2 bg-gray-50 border border-gray-200 rounded text-sm font-mono text-blue-600 truncate">
              {`{{${field.name}${answerId && answerId !== 'default' ? `.${answerId}` : ''}}}`}
            </code>
            <button
              onClick={() => {
                const ref = `{{${field.name}${answerId && answerId !== 'default' ? `.${answerId}` : ''}}}`;
                navigator.clipboard.writeText(ref);
                toast({
                  title: t('copied'),
                  description: t('variable_reference_copied', { name: ref }),
                });
              }}
              className="p-2 border border-gray-200 rounded hover:bg-gray-50 transition-colors"
              title="Copy reference"
            >
              <Copy className="h-4 w-4 text-gray-500" />
            </button>
          </div>
          <p className="text-xs text-gray-500 mt-2">
            {t('answer_variable_desc') || 'Use this reference to access this specific answer in other fields.'}
          </p>
        </div>
      </div>
    </div>
  );
}



export function PropertiesPanel() {
  const { t } = useI18n();
  const { state, dispatch, deleteElement } = useFormBuilder();
  const { users, myId } = useCollaborativeContext();
  const { availableFragments } = useFragments();
  type TabType = 'general' | 'appearance' | 'logic' | 'validation' | 'advanced' | 'form' | 'backups' | 'dependencies' | 'approval';
  const [activeTab, setActiveTab] = useState<TabType>('general');

  const selectedElement = state.selectedElement && state.selectedElement.id ? state.selectedElement : null;
  const selectedData = selectedElement ? getSelectedData() : null;

  const remoteEditor = users.find(u => u.selection === selectedElement?.id && u.id !== myId && myId !== null);

  // Helper to get all fields for condition building
  const getAllFields = (): FormField[] => {
    const fields: FormField[] = [];
    state.schema.pages.forEach(page => {
      page.sections.forEach(section => {
        section.columns.forEach(column => {
          column.fields.forEach(field => {
            // Don't include the current field in its own conditions to avoid recursion/confusion
            if (field.id !== selectedElement?.id) {
              fields.push(field);
            }
          });
        });
      });
    });
    return fields;
  };
  
  const allFields = getAllFields();

  // Determine visible tabs based on selected element type
  const getVisibleTabs = (): TabType[] => {
    if (!selectedElement) {
      return ['form', 'logic', 'advanced'];
    }

    switch (selectedElement.type) {
      case 'field':
        return ['general', 'logic', 'validation', 'advanced'];
      case 'answer':
        return ['general', 'logic', 'advanced'];
      case 'page':
        return ['general', 'approval', 'logic', 'advanced'];
      case 'section':
        return ['general', 'logic', 'advanced']; // No validation for containers
      case 'column':
        return ['general', 'logic', 'advanced'];
      default:
        return ['general', 'advanced'];
    }
  };

  const visibleTabs = getVisibleTabs();

  useEffect(() => {
    if (!visibleTabs.includes(activeTab)) {
      setActiveTab(visibleTabs[0]);
    }
  }, [selectedElement?.id, selectedElement?.type, visibleTabs]);



  function getSelectedData(): FormPage | FormSection | FormColumn | FormField | null {
    if (!selectedElement) return null;

    switch (selectedElement.type) {
      case 'page':
        return state.schema.pages.find(p => p.id === selectedElement.id) || null;
      case 'section':
        for (let pageIndex = 0; pageIndex < state.schema.pages.length; pageIndex++) {
          const page = state.schema.pages[pageIndex];
          const section = page.sections.find(s => s.id === selectedElement.id);
          if (section) return section;
        }
        return null;
      case 'column':
        for (let pageIndex = 0; pageIndex < state.schema.pages.length; pageIndex++) {
          const page = state.schema.pages[pageIndex];
          for (let sectionIndex = 0; sectionIndex < page.sections.length; sectionIndex++) {
            const section = page.sections[sectionIndex];
            const column = section.columns.find(c => c.id === selectedElement.id);
            if (column) return column;
          }
        }
        return null;
      case 'field':
        for (let pageIndex = 0; pageIndex < state.schema.pages.length; pageIndex++) {
          const page = state.schema.pages[pageIndex];
          for (let sectionIndex = 0; sectionIndex < page.sections.length; sectionIndex++) {
            const section = page.sections[sectionIndex];
            for (let columnIndex = 0; columnIndex < section.columns.length; columnIndex++) {
              const column = section.columns[columnIndex];
              const field = column.fields.find(f => f.id === selectedElement.id);
              if (field) return field;
            }
          }
        }
        return null;
      case 'answer': {
        const parts = selectedElement.id.split('-answer-');
        const fieldId = parts[0].replace('-answer', '');
        const answerId = parts[1] || null;

        for (let pageIndex = 0; pageIndex < state.schema.pages.length; pageIndex++) {
          const page = state.schema.pages[pageIndex];
          for (let sectionIndex = 0; sectionIndex < page.sections.length; sectionIndex++) {
            const section = page.sections[sectionIndex];
            for (let columnIndex = 0; columnIndex < section.columns.length; columnIndex++) {
              const column = section.columns[columnIndex];
              const field = column.fields.find(f => f.id === fieldId);
              if (field) return field;
            }
          }
        }
        return null;
      }
    }
    return null;
  }

  const getAllVariableNames = () => {
    const formVariables = variableValidationService.getAllVariableNames(state.schema, selectedElement?.id);
    const answerVariables: string[] = [];

    // Add variables for answers
    state.schema.pages.forEach(page => {
      page.sections.forEach(section => {
        section.columns.forEach(column => {
          column.fields.forEach(field => {
            if (field.answers && field.answers.length > 0) {
              field.answers.forEach(answer => {
                answerVariables.push(`${field.name}.${answer.id}`);
              });
            }
          });
        });
      });
    });

    return [...formVariables, ...answerVariables, ...SYSTEM_VARIABLES];
  };

  const getAllVariableObjects = () => {
    const variables: any[] = [];
    
    // Page level variables/fields
    state.schema.pages.forEach(page => {
      page.sections.forEach(section => {
        section.columns.forEach(column => {
          column.fields.forEach(field => {
            // Main field variable
            variables.push({
              id: field.id,
              name: field.name,
              label: field.label || field.name,
              source: 'form'
            });

            // Answer sub-variables
            if (field.answers && field.answers.length > 0) {
              field.answers.forEach(answer => {
                variables.push({
                  id: `${field.id}.${answer.id}`,
                  name: `${field.name}.${answer.id}`,
                  label: `${field.label || field.name} (${answer.name || answer.label})`,
                  source: 'form'
                });
              });
            }
          });
        });
      });
    });

    // Global variables
    if (state.schema.variables) {
      state.schema.variables.forEach(v => {
        variables.push({
          id: v.id,
          name: v.name,
          label: v.name,
          source: 'form'
        });
      });
    }

    // System variables
    SYSTEM_VARIABLES.forEach(v => {
      variables.push({
        id: v,
        name: v,
        label: v,
        source: 'system'
      });
    });

    return variables;
  };

  const updateElement = (updates: Partial<FormPage | FormSection | FormColumn | FormField>) => {
    if (!selectedElement || !selectedElement.id) return;

    switch (selectedElement.type) {
      case 'page':
        dispatch({
          type: 'UPDATE_PAGE',
          payload: { id: selectedElement.id, updates: updates as Partial<FormPage> }
        });
        break;
      case 'section':
        // Find the page and section that contains this element
        for (let pageIndex = 0; pageIndex < state.schema.pages.length; pageIndex++) {
          const page = state.schema.pages[pageIndex];
          const section = page.sections.find(s => s.id === selectedElement.id);
          if (section) {
            dispatch({
              type: 'UPDATE_SECTION',
              payload: {
                pageId: page.id,
                sectionId: selectedElement.id,
                section: { ...section, ...(updates as Partial<FormSection>) }
              }
            });
            break;
          }
        }
        break;
      case 'column':
        // Find the page, section, and column that contain this element
        for (let pageIndex = 0; pageIndex < state.schema.pages.length; pageIndex++) {
          const page = state.schema.pages[pageIndex];
          for (let sectionIndex = 0; sectionIndex < page.sections.length; sectionIndex++) {
            const section = page.sections[sectionIndex];
            const column = section.columns.find(c => c.id === selectedElement.id);
            if (column) {
              dispatch({
                type: 'UPDATE_COLUMN',
                payload: {
                  pageId: page.id,
                  sectionId: section.id,
                  columnId: selectedElement.id,
                  column: { ...column, ...(updates as Partial<FormColumn>) }
                }
              });
              break;
            }
          }
        }
        break;
      case 'field':
        // Find the page, section, and column that contain this field
        for (let pageIndex = 0; pageIndex < state.schema.pages.length; pageIndex++) {
          const page = state.schema.pages[pageIndex];
          for (let sectionIndex = 0; sectionIndex < page.sections.length; sectionIndex++) {
            const section = page.sections[sectionIndex];
            for (let columnIndex = 0; columnIndex < section.columns.length; columnIndex++) {
              const column = section.columns[columnIndex];
              const field = column.fields.find(f => f.id === selectedElement.id);
              if (field) {
                dispatch({
                  type: 'UPDATE_FIELD',
                  payload: {
                    pageId: page.id,
                    sectionId: section.id,
                    columnId: column.id,
                    fieldId: selectedElement.id,
                    updates: updates as Partial<FormField>
                  }
                });
                break;
              }
            }
          }
        }
        break;
      case 'answer': {
        // Find the page, section, and column that contain this field's answer
        const parts = selectedElement.id.split('-answer-');
        const targetFieldId = parts[0].replace('-answer', '');

        for (let pageIndex = 0; pageIndex < state.schema.pages.length; pageIndex++) {
          const page = state.schema.pages[pageIndex];
          for (let sectionIndex = 0; sectionIndex < page.sections.length; sectionIndex++) {
            const section = page.sections[sectionIndex];
            for (let columnIndex = 0; columnIndex < section.columns.length; columnIndex++) {
              const column = section.columns[columnIndex];
              const field = column.fields.find(f => f.id === targetFieldId);
              if (field) {
                dispatch({
                  type: 'UPDATE_FIELD',
                  payload: {
                    pageId: page.id,
                    sectionId: section.id,
                    columnId: column.id,
                    fieldId: targetFieldId,
                    updates: updates as Partial<FormField>
                  }
                });
                break;
              }
            }
          }
        }
        break;
      }
    }
  };

  // If no element is selected, we show the form properties
  const isFormProperties = !selectedElement || !selectedData;

  // Ensure properties exists to prevent runtime errors for fields
  const safeSelectedData = selectedData && (selectedElement?.type === 'field' || selectedElement?.type === 'answer')
    ? { 
        ...selectedData, 
        properties: (selectedData as FormField).properties || {},
        validation: (selectedData as FormField).validation || {}
      }
    : selectedData;

  const getDisplayName = (data: FormPage | FormSection | FormColumn | FormField | null) => {
    if (!data) return '';
    if ('label' in data && data.label) return data.label;
    if ('title' in data && data.title) return data.title;
    if ('name' in data && data.name) return data.name;
    return '';
  };

  return (
    <div className="flex flex-col h-full w-full relative pr-16 overflow-hidden">
      {/* Header */}
      <div className="p-4 border-b border-gray-200">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">{t('properties')}</h2>
            <p className="text-sm text-gray-600 capitalize">
              {isFormProperties ? t('form_settings') : `${selectedElement?.type}: ${getDisplayName(safeSelectedData)}`}
            </p>
          </div>
          {!isFormProperties && (
            <button
              onClick={() => {
                if (!selectedElement) return;
                if (selectedElement.type === 'page') {
                  deleteElement('page', selectedElement.id);
                } else if (selectedElement.type === 'section') {
                  // Find the page that contains this section
                  const pageWithSection = state.schema.pages.find(p =>
                    p.sections.some(s => s.id === selectedElement.id)
                  );
                  if (pageWithSection) {
                    deleteElement('section', selectedElement.id, pageWithSection.id);
                  }
                } else if (selectedElement.type === 'column') {
                  // Find the page and section that contain this column
                  for (let pageIndex = 0; pageIndex < state.schema.pages.length; pageIndex++) {
                    const page = state.schema.pages[pageIndex];
                    const section = page.sections.find(s =>
                      s.columns.some(c => c.id === selectedElement.id)
                    );
                    if (section) {
                      deleteElement('column', selectedElement.id, `${page.id}:${section.id}`);
                      break;
                    }
                  }
                } else if (selectedElement.type === 'field') {
                  // Find the page, section, and column that contain this field
                  for (let pageIndex = 0; pageIndex < state.schema.pages.length; pageIndex++) {
                    const page = state.schema.pages[pageIndex];
                    for (let sectionIndex = 0; sectionIndex < page.sections.length; sectionIndex++) {
                      const section = page.sections[sectionIndex];
                      const column = section.columns.find(c =>
                        c.fields.some(f => f.id === selectedElement.id)
                      );
                      if (column) {
                        deleteElement('field', selectedElement.id, `${page.id}:${section.id}:${column.id}`);
                        break;
                      }
                    }
                  }
                }
              }}
              className="p-2 text-red-600 hover:bg-red-50 rounded-md transition-colors"
              title={`${t('delete')} ${selectedElement?.type}`}
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {remoteEditor && (
        <div 
          className="bg-blue-50 px-4 py-2 text-xs flex items-center gap-2 border-b border-blue-100 animate-in fade-in slide-in-from-top-2"
          style={{ borderLeft: `4px solid ${remoteEditor.color}` }}
        >
           <span className="w-2 h-2 bg-blue-500 rounded-full animate-pulse" style={{ backgroundColor: remoteEditor.color }} />
           <span className="font-medium text-gray-700">
             {remoteEditor.name} is also editing this
           </span>
        </div>
      )}

      <div className="flex flex-1 min-h-0">
        {/* Advanced Content */}
        <div className="flex-1 overflow-y-auto bg-white min-h-0 min-w-0">
          {selectedElement?.type === 'field' && activeTab === 'general' && (
            <FieldGeneralTab 
              field={safeSelectedData as FormField} 
              onUpdate={updateElement} 
              existingVariableNames={getAllVariableNames()}
              availableFragments={availableFragments}
              availableVariableObjects={getAllVariableObjects()}
            />
          )}

          {selectedElement?.type === 'answer' && activeTab === 'general' && (
            <AnswerGeneralTab 
              field={safeSelectedData as FormField} 
              answerId={selectedElement.id.split('-answer-')[1]}
              onUpdate={updateElement} 
              variables={getAllVariableNames()}
            />
          )}



          {selectedElement?.type === 'field' && activeTab === 'validation' && (
            <FieldValidationTab 
              field={safeSelectedData as FormField} 
              onUpdate={updateElement} 
              availableFragments={availableFragments} 
              allVariables={getAllVariableNames()}
              allFields={allFields}
            />
          )}

          {selectedElement?.type === 'field' && activeTab === 'logic' && (
            <>
              <LogicTab 
                element={safeSelectedData} 
                elementType={selectedElement.type} 
                onUpdate={updateElement} 
                allFields={allFields}
                allVariables={getAllVariableNames()}
              />
              <div className="mt-8 border-t border-gray-100 pt-8">
                <div className="px-4 mb-4">
                  <h3 className="text-sm font-semibold text-gray-900 flex items-center gap-2">
                    <Link className="h-4 w-4 text-blue-600" />
                    {t('dependencies') || 'Dependencies'}
                  </h3>
                  <p className="text-xs text-gray-500 mt-1">
                    {t('dependencies_desc') || 'Fields and variables that this field depends on.'}
                  </p>
                </div>
                <DependenciesList fieldId={selectedElement.id} />
              </div>
            </>
          )}

          {activeTab === 'logic' && selectedElement?.type !== 'field' && (
            <LogicTab 
              element={selectedElement ? safeSelectedData : state.schema.settings} 
              elementType={selectedElement ? selectedElement.type : 'form'} 
              onUpdate={selectedElement ? updateElement : (updates) => dispatch({ 
                type: 'UPDATE_SCHEMA', 
                payload: { settings: { ...(state.schema.settings || {}), ...updates } } 
              })} 
              allFields={allFields}
              allVariables={getAllVariableNames()}
            />
          )}

          {activeTab === 'advanced' && (
            <AdvancedTab
              element={selectedElement ? safeSelectedData : {
                ...(state.schema.settings || {}),
                id: state.formId,
                createdAt: state.schema.createdAt,
                updatedAt: state.schema.updatedAt,
              }}
              elementType={selectedElement ? selectedElement.type : 'form'}
              onUpdate={selectedElement ? updateElement : (updates) => dispatch({ 
                type: 'UPDATE_SCHEMA', 
                payload: { settings: { ...(state.schema.settings || {}), ...updates } } 
              })} 
              allFields={allFields}
              allVariables={getAllVariableNames()}
            />
          )}

          {/* Default properties for pages, sections, and columns */}
          {(selectedElement?.type === 'page' || selectedElement?.type === 'section') && activeTab === 'general' && (
            <ElementGeneralTab 
              element={safeSelectedData} 
              elementType={selectedElement.type} 
              onUpdate={updateElement} 
              allFields={allFields}
              allVariables={getAllVariableNames()}
            />
          )}

          {selectedElement?.type === 'page' && activeTab === 'approval' && (
            <PageApprovalTab
              page={safeSelectedData as FormPage}
              onUpdate={updateElement}
            />
          )}

          {selectedElement?.type === 'column' && activeTab === 'general' && (
            <ColumnGeneralTab 
              column={safeSelectedData as FormColumn} 
              onUpdate={updateElement} 
              allFields={allFields}
              allVariables={getAllVariableNames()}
            />
          )}

          {/* Form-level settings */}
          {activeTab === 'form' && (
            <FormSettingsTab 
              allFields={allFields}
              allVariables={getAllVariableNames()}
            />
          )}

          {/* Backup settings */}
          {activeTab === 'backups' && (
            <div className="p-6">
              {(state.formId && state.formId !== 'new') ? (
                <BackupSettings formId={state.formId} />
              ) : (
                <div className="text-center text-gray-500">
                  {t('backups_desc_save')}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Sidebar Navigation - Fixed Position */}
        <div className="w-16 bg-gray-50 border-l border-gray-200 flex flex-col items-center py-4 space-y-4 absolute right-0 top-0 bottom-0 z-10">
          {visibleTabs.includes('general') && (
            <button
              onClick={() => setActiveTab('general')}
              className={`w-12 h-12 flex flex-col items-center justify-center rounded-lg transition-all ${
                activeTab === 'general'
                  ? 'bg-blue-600 text-white shadow-md'
                  : 'text-gray-500 hover:bg-gray-200 hover:text-gray-700'
              }`}
              title={t('general')}
            >
              <Settings className="h-5 w-5" />
              <span className="text-[10px] mt-1 font-medium">{t('general_short') || 'Gen'}</span>
            </button>
          )}

          {visibleTabs.includes('logic') && (
            <button
              onClick={() => setActiveTab('logic')}
              className={`w-12 h-12 flex flex-col items-center justify-center rounded-lg transition-all ${
                activeTab === 'logic'
                  ? 'bg-blue-600 text-white shadow-md'
                  : 'text-gray-500 hover:bg-gray-200 hover:text-gray-700'
              }`}
              title={t('logic')}
            >
              <GitBranch className="h-5 w-5" />
              <span className="text-[10px] mt-1 font-medium">{t('logic_short') || 'Logic'}</span>
            </button>
          )}

          {visibleTabs.includes('approval') && (
            <button
              onClick={() => setActiveTab('approval')}
              className={`w-12 h-12 flex flex-col items-center justify-center rounded-lg transition-all ${
                activeTab === 'approval'
                  ? 'bg-blue-600 text-white shadow-md'
                  : 'text-gray-500 hover:bg-gray-200 hover:text-gray-700'
              }`}
              title={t('approval') || 'Approval'}
            >
              <Shield className="h-5 w-5" />
              <span className="text-[10px] mt-1 font-medium">{t('approval_short') || 'Approval'}</span>
            </button>
          )}

          {visibleTabs.includes('validation') && (
            <button
              onClick={() => setActiveTab('validation')}
              className={`w-12 h-12 flex flex-col items-center justify-center rounded-lg transition-all ${
                activeTab === 'validation'
                  ? 'bg-blue-600 text-white shadow-md'
                  : 'text-gray-500 hover:bg-gray-200 hover:text-gray-700'
              }`}
              title={t('validation')}
            >
              <CheckCircle className="h-5 w-5" />
              <span className="text-[10px] mt-1 font-medium">{t('validation_short') || 'Valid'}</span>
            </button>
          )}

          {visibleTabs.includes('advanced') && (
            <button
              onClick={() => setActiveTab('advanced')}
              className={`w-12 h-12 flex flex-col items-center justify-center rounded-lg transition-all ${
                activeTab === 'advanced'
                  ? 'bg-blue-600 text-white shadow-md'
                  : 'text-gray-500 hover:bg-gray-200 hover:text-gray-700'
              }`}
              title={t('advanced')}
            >
              <MoreHorizontal className="h-5 w-5" />
              <span className="text-[10px] mt-1 font-medium">{t('advanced_short') || 'Adv'}</span>
            </button>
          )}

          {visibleTabs.includes('form') && (
            <button
              onClick={() => setActiveTab('form')}
              className={`w-12 h-12 flex flex-col items-center justify-center rounded-lg transition-all ${
                activeTab === 'form'
                  ? 'bg-blue-600 text-white shadow-md'
                  : 'text-gray-500 hover:bg-gray-200 hover:text-gray-700'
              }`}
              title={t('form')}
            >
              <FileText className="h-5 w-5" />
              <span className="text-[10px] mt-1 font-medium">{t('form_short') || 'Form'}</span>
            </button>
          )}

          {visibleTabs.includes('backups') && (
            <button
              onClick={() => setActiveTab('backups')}
              className={`w-12 h-12 flex flex-col items-center justify-center rounded-lg transition-all ${
                activeTab === 'backups'
                  ? 'bg-blue-600 text-white shadow-md'
                  : 'text-gray-500 hover:bg-gray-200 hover:text-gray-700'
              }`}
              title={t('backups')}
            >
              <Database className="h-5 w-5" />
              <span className="text-[10px] mt-1 font-medium">{t('backups_short') || 'History'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}










// Advanced General Tab for Fields
function FieldGeneralTab({ 
  field, 
  onUpdate, 
  existingVariableNames = [],
  availableFragments = [],
  availableVariableObjects = []
}: { 
  field: FormField; 
  onUpdate: (updates: Partial<FormField>) => void; 
  existingVariableNames?: string[];
  availableFragments?: any[];
  availableVariableObjects?: any[];
}) {
  const { t } = useI18n();
  const { toast } = useToast();
  const [localName, setLocalName] = useState(field.name);
  const [nameError, setNameError] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [isValid, setIsValid] = useState(true);
  const { state } = useFormBuilder();
  const { plugins } = usePlugins();
  const plugin = plugins.find(p => p.key === field.type);
  const fieldDefinition = fieldRegistrySystem.get(field.type);

  // Get all variables for the expression builder
  const allVariables = (state.schema.variables || []).map(v => ({ id: v.id, name: v.name }));
  const allFields = state.schema.pages
    .flatMap(p => p.sections)
    .flatMap(s => s.columns)
    .flatMap(c => c.fields)
    .filter(f => f.id !== field.id)
    .map(f => ({ id: f.id, name: f.name || f.label }));
  
  const variablesForInput = availableVariableObjects.length > 0 ? availableVariableObjects : [...allVariables, ...allFields];
  const isLayoutField = ['spacer', 'divider', 'section', 'disclosure', 'label'].includes(field.type);

  useEffect(() => {
    setLocalName(field.name);
    setNameError(null);
    setSuggestions([]);
    setIsValid(true);
  }, [field.name, field.id]);

  const [expandedSections, setExpandedSections] = useState({
    basic: !isLayoutField,
    options: true,
    data: false,
    behavior: false,
    plugin: true
  });

  const toggleSection = (section: keyof typeof expandedSections) => {
    setExpandedSections(prev => ({ ...prev, [section]: !prev[section] }));
  };

  const getFieldIcon = (type: FieldType) => {
    if (fieldDefinition) {
      const Icon = fieldDefinition.icon;
      return <Icon className="h-4 w-4 text-blue-600" />;
    }
    switch (type) {
      // Basic Input Fields
      case 'text': return <Type className="h-4 w-4 text-blue-600" />;
      case 'email': return <Mail className="h-4 w-4 text-blue-600" />;
      case 'url': return <Link className="h-4 w-4 text-blue-600" />;
      case 'phone': return <Phone className="h-4 w-4 text-blue-600" />;
      case 'password': return <Type className="h-4 w-4 text-blue-600" />;
      case 'rich_text': return <Type className="h-4 w-4 text-blue-600" />;
      case 'address': return <MapPin className="h-4 w-4 text-red-600" />;

      // Choice Fields
      case 'select': return <List className="h-4 w-4 text-purple-600" />;
      case 'multiselect': return <List className="h-4 w-4 text-purple-600" />;
      case 'radio': return <Circle className="h-4 w-4 text-pink-600" />;
      case 'checkbox': return <Square className="h-4 w-4 text-orange-600" />;

      // Numeric & Specialized
      case 'numeric': return <Hash className="h-4 w-4 text-green-600" />;
      case 'date': return <Calendar className="h-4 w-4 text-teal-600" />;

      // File & Media
      case 'file': return <Upload className="h-4 w-4 text-cyan-600" />;
      case 'image': return <Image className="h-4 w-4 text-cyan-600" />;

      // Display & UI
      case 'divider': return <Minus className="h-4 w-4 text-gray-600" />;
      case 'spacer': return <MoveVertical className="h-4 w-4 text-gray-600" />;

      // Special Purpose
      case 'signature': return <PenTool className="h-4 w-4 text-indigo-600" />;

      // Legacy/compatibility - removed invalid field types

      default: return <Type className="h-4 w-4 text-gray-600" />;
    }
  };

  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newName = e.target.value.replace(/\s+/g, '_');
    setLocalName(newName);
    
    // Real-time validation
    const result = variableValidationService.validateVariableName(newName, existingVariableNames, field.id);
    
    setIsValid(result.isValid);
    if (!result.isValid) {
      setNameError(result.error || t('invalid_name'));
      
      // Suggest alternatives if duplicate
      if (result.error?.includes('already in use')) {
        setSuggestions(variableValidationService.suggestAlternativeNames(newName, existingVariableNames));
      } else {
        setSuggestions([]);
      }
    } else {
      setNameError(null);
      setSuggestions([]);
    }
    
    // Update the field to allow temporary duplicates/invalid states during editing
    // but the UI will show error
    onUpdate({ name: newName });
  };

  const applySuggestion = (name: string) => {
    setLocalName(name);
    setSuggestions([]);
    setNameError(null);
    setIsValid(true);
    onUpdate({ name });
  };

  return (
    <div className="space-y-6 p-4">
      {/* Field Type Header */}
      <div className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
        {getFieldIcon(field.type)}
        <div>
          <div className="font-medium text-gray-900 capitalize">{field.type} {t('field')}</div>
          <div className="text-sm text-gray-500">{t('configure_field_properties')}</div>
        </div>
      </div>

      {/* Dynamic Field Configuration (New System) - Move to top for layout fields */}
      {isLayoutField && fieldDefinition?.configComponent && (
        <div className="border border-gray-200 rounded-lg bg-blue-50/30">
          <button
            onClick={() => toggleSection('options')}
            className="w-full flex items-center justify-between p-4 hover:bg-gray-50 transition-colors"
          >
            <div className="flex items-center space-x-2">
              <Settings className="h-4 w-4 text-blue-600" />
              <span className="font-medium text-gray-900">{t('configuration') || 'Configuration'}</span>
            </div>
            {expandedSections.options ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
          </button>
          {expandedSections.options && (
            <div className="px-4 pb-4">
              <fieldDefinition.configComponent 
                field={field} 
                onUpdate={onUpdate} 
                variables={allFields.map((f: any) => ({ name: f.name, label: f.label || f.name, source: 'form' }))}
              />
            </div>
          )}
        </div>
      )}

      {/* Basic Settings */}
      <div className="border border-gray-200 rounded-lg">
        <button
          onClick={() => toggleSection('basic')}
          className="w-full flex items-center justify-between p-4 hover:bg-gray-50 transition-colors"
        >
          <div className="flex items-center space-x-2">
            <Type className="h-4 w-4 text-blue-600" />
            <span className="font-medium text-gray-900">{t('basic_settings')}</span>
          </div>
          {expandedSections.basic ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
        </button>
        {expandedSections.basic && (
          <div className="px-4 pb-4 space-y-4">
            {field.type !== 'spacer' && field.type !== 'divider' && field.type !== 'label' && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">{t('field_label')}</label>
                  <InputWithVariables
                    value={field.label}
                    onChange={(value) => onUpdate({ label: value })}
                    variables={variablesForInput}
                    className="w-full"
                    placeholder={t('enter_field_label')}
                  />
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">{t('field_width')}</label>
              <select
                value={field.properties?.width || '100%'}
                onChange={(e) => onUpdate({
                  properties: { ...field.properties, width: e.target.value }
                })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="100%">{t('full_width_100')}</option>
                <option value="75%">{t('three_quarters_75')}</option>
                <option value="66.66%">{t('two_thirds_66')}</option>
                <option value="50%">{t('half_width_50')}</option>
                <option value="33.33%">{t('one_third_33')}</option>
                <option value="25%">{t('one_quarter_25')}</option>
              </select>
            </div>

            {field.type !== 'spacer' && field.type !== 'divider' && field.type !== 'section' && (
              <>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">{t('default_value')}</label>
                  <InputWithVariables
                    value={field.defaultValue || ''}
                    onChange={(value) => onUpdate({ defaultValue: value })}
                    variables={variablesForInput}
                    className="w-full"
                    placeholder={t('default_value')}
                  />
                </div>

                <div>
                  <div className="flex items-center space-x-2">
                    <input
                      type="checkbox"
                      id="required-main"
                      checked={field.required || false}
                      onChange={(e) => onUpdate({ required: e.target.checked })}
                      className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                    />
                    <label htmlFor="required-main" className="text-sm font-medium text-gray-700">
                      {t('required_field')}
                    </label>
                  </div>
                </div>
              </>
            )}

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">{t('variable_name')}</label>
              <div className="flex gap-2 relative">
                <input
                  type="text"
                  value={localName}
                  onChange={handleNameChange}
                  className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 font-mono text-sm pr-10 ${
                    !isValid 
                      ? "border-red-300 focus:ring-red-500 focus:border-red-500 bg-red-50" 
                      : "border-green-300 focus:ring-green-500 focus:border-green-500"
                  }`}
                  placeholder="variable_name"
                />
                <div className="absolute right-12 top-2.5 pointer-events-none">
                   {isValid ? (
                     <CheckCircle className="h-5 w-5 text-green-500" />
                   ) : (
                     <AlertCircle className="h-5 w-5 text-red-500" />
                   )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(`{{${field.name}}}`);
                    toast({
                      title: t('copied'),
                      description: t('variable_reference_copied', { name: field.name }),
                    });
                  }}
                  className="flex items-center justify-center p-2 border rounded-md hover:bg-gray-50 text-gray-500"
                  title="Copy variable reference"
                >
                  <Copy className="h-4 w-4" />
                </button>
              </div>
              
              {nameError && (
                <div className="mt-2 space-y-2">
                  <p className="text-xs text-red-600 flex items-center">
                    <span className="mr-1">⚠️</span> {nameError}
                  </p>
                  
                  {suggestions.length > 0 && (
                    <div className="bg-blue-50 p-2 rounded border border-blue-100">
                      <p className="text-xs text-blue-700 font-medium mb-1">{t('available_suggestions')}</p>
                      <div className="flex flex-wrap gap-2">
                        {suggestions.map(suggestion => (
                          <button
                            key={suggestion}
                            onClick={() => applySuggestion(suggestion)}
                            className="text-xs bg-white border border-blue-200 text-blue-600 px-2 py-1 rounded hover:bg-blue-100 transition-colors flex items-center"
                          >
                            {suggestion}
                            <RefreshCw className="h-3 w-3 ml-1" />
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              <p className="text-xs text-gray-500 mt-1">
                {t('variable_usage_help', { code: `{{${field.name}}}` })}
              </p>
            </div>

            {field.type !== 'spacer' && field.type !== 'divider' && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">{t('help_text')}</label>
                <textarea
                  value={field.description || ''}
                  onChange={(e) => onUpdate({ description: e.target.value })}
                  rows={2}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder={t('help_text_users')}
                />
              </div>
            )}
          </div>
        )}
      </div>

      {/* Plugin Configuration */}
      {plugin && (
        <div className="border border-gray-200 rounded-lg">
          <button
            onClick={() => toggleSection('plugin')}
            className="w-full flex items-center justify-between p-4 hover:bg-gray-50 transition-colors"
          >
            <div className="flex items-center space-x-2">
              <Zap className="h-4 w-4 text-purple-600" />
              <span className="font-medium text-gray-900">Plugin Configuration</span>
            </div>
            {expandedSections.plugin ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
          </button>
          {expandedSections.plugin && (
            <div className="px-4 pb-4">
              <PluginConfigForm 
                plugin={plugin} 
                config={(field.properties || {}) as Record<string, any>}
                onChange={(key, value) => {
                  onUpdate({
                    properties: {
                      ...field.properties,
                      [key]: value
                    }
                  });
                }}
              />
            </div>
          )}
        </div>
      )}

      {/* Dynamic Field Configuration (New System) - Show here for non-layout fields */}
      {!isLayoutField && fieldDefinition?.configComponent && (
        <div className="border border-gray-200 rounded-lg">
          <button
            onClick={() => toggleSection('options')}
            className="w-full flex items-center justify-between p-4 hover:bg-gray-50 transition-colors"
          >
            <div className="flex items-center space-x-2">
              <Settings className="h-4 w-4 text-blue-600" />
              <span className="font-medium text-gray-900">{t('configuration') || 'Configuration'}</span>
            </div>
            {expandedSections.options ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
          </button>
          {expandedSections.options && (
            <div className="px-4 pb-4">
              <fieldDefinition.configComponent 
                field={field} 
                onUpdate={onUpdate} 
                variables={allFields.map((f: any) => ({ name: f.name, label: f.label || f.name, source: 'form' }))}
              />
            </div>
          )}
        </div>
      )}

      {/* Options / Data Source Settings - Legacy Support */}
      {!fieldDefinition && ['select', 'multiselect', 'radio', 'checkbox'].includes(field.type) && (
        <div className="border border-gray-200 rounded-lg">
          <button
            onClick={() => toggleSection('options')}
            className="w-full flex items-center justify-between p-4 hover:bg-gray-50 transition-colors"
          >
            <div className="flex items-center space-x-2">
              <List className="h-4 w-4 text-purple-600" />
              <span className="font-medium text-gray-900">
                {field.properties.dataSource ? t('data_source') : t('options')}
              </span>
            </div>
            {expandedSections.options ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
          </button>
          {expandedSections.options && (
            <div className="px-4 pb-4">
              {/* Source Type Toggle for standard choice fields */}
              {['select', 'multiselect', 'radio', 'checkbox'].includes(field.type) && (
                <div className="flex items-center space-x-4 mb-4 p-2 bg-gray-50 rounded-md">
                  <button
                    onClick={() => onUpdate({ properties: { ...field.properties, dataSource: undefined } })}
                    className={`flex-1 px-3 py-1.5 text-sm rounded-md transition-colors ${
                      !field.properties.dataSource
                        ? 'bg-white shadow text-gray-900 font-medium'
                        : 'text-gray-500 hover:text-gray-900'
                    }`}
                  >
                    {t('static_options')}
                  </button>
                  <button
                    onClick={() => onUpdate({ properties: { ...field.properties, dataSource: { type: 'api' } } })}
                    className={`flex-1 px-3 py-1.5 text-sm rounded-md transition-colors ${
                      field.properties.dataSource
                        ? 'bg-white shadow text-gray-900 font-medium'
                        : 'text-gray-500 hover:text-gray-900'
                    }`}
                  >
                    {t('data_source')}
                  </button>
                </div>
              )}

              {/* Render Configuration based on selection */}
              {field.properties.dataSource ? (
                <DataSourceSettings field={field} onChange={onUpdate} />
              ) : (
                <ChoiceFieldOptions field={field} onUpdate={onUpdate} />
              )}
              
              {field.type === 'checkbox' && !field.properties.dataSource && (
                <div className="mt-4 pt-4 border-t border-gray-200">
                  <div className="flex items-center justify-between">
                    <label htmlFor="allowMultiple" className="text-sm font-medium text-gray-700">
                      {t('allow_multiple_selection') || 'Allow Multiple Selection'}
                    </label>
                    <Switch
                      id="allowMultiple"
                      checked={field.properties.allowMultiple !== false}
                      onCheckedChange={(checked) => onUpdate({
                        properties: { ...field.properties, allowMultiple: checked }
                      })}
                    />
                  </div>
                  <p className="text-xs text-gray-500 mt-1">
                    {field.properties.allowMultiple !== false
                      ? (t('users_can_select_multiple_options') || 'Users can select multiple options')
                      : (t('users_can_only_select_one_option') || 'Users can only select one option')}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Rich Text Configuration - Replaced by Registry */ }
      {field.type === 'rich_text' && !fieldDefinition && (
        <div className="border border-gray-200 rounded-lg">
          <button
            onClick={() => toggleSection('options')}
            className="w-full flex items-center justify-between p-4 hover:bg-gray-50 transition-colors"
          >
            <div className="flex items-center space-x-2">
              <Type className="h-4 w-4 text-blue-600" />
              <span className="font-medium text-gray-900">Editor Settings</span>
            </div>
            {expandedSections.options ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
          </button>
          {expandedSections.options && (
            <div className="px-4 pb-4">
               <div className="text-sm text-gray-500">
                Rich Text configuration is now handled via the Field Registry.
              </div>
            </div>
          )}
        </div>
      )}

      {/* Address Configuration - Replaced by Registry */ }
      {field.type === 'address' && !fieldDefinition && (
        <div className="border border-gray-200 rounded-lg">
          <button
            onClick={() => toggleSection('options')}
            className="w-full flex items-center justify-between p-4 hover:bg-gray-50 transition-colors"
          >
            <div className="flex items-center space-x-2">
              <MapPin className="h-4 w-4 text-red-600" />
              <span className="font-medium text-gray-900">Address Settings</span>
            </div>
            {expandedSections.options ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
          </button>
          {expandedSections.options && (
            <div className="px-4 pb-4">
               <div className="text-sm text-gray-500">
                Address configuration is now handled via the Field Registry.
              </div>
            </div>
          )}
        </div>
      )}



      {/* Behavior Settings */}
      <div className="border border-gray-200 rounded-lg">
        <button
          onClick={() => toggleSection('behavior')}
          className="w-full flex items-center justify-between p-4 hover:bg-gray-50 transition-colors"
        >
          <div className="flex items-center space-x-2">
            <Zap className="h-4 w-4 text-yellow-600" />
            <span className="font-medium text-gray-900">{t('behavior')}</span>
          </div>
          {expandedSections.behavior ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
        </button>
        {expandedSections.behavior && (
          <div className="px-4 pb-4 space-y-4">
            <div className="flex items-center space-x-2">
              <input
                type="checkbox"
                id="showLabel"
                checked={field.showLabel !== false}
                onChange={(e) => onUpdate({ showLabel: e.target.checked })}
                className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
              />
              <label htmlFor="showLabel" className="text-sm font-medium text-gray-700">
                {t('show_label')}
              </label>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">{t('label_position')}</label>
              <select
                value={field.labelPosition || 'above'}
                onChange={(e) => onUpdate({ labelPosition: e.target.value as 'above' | 'left' })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="above">{t('above_field')}</option>
                <option value="left">{t('left_of_field')}</option>
              </select>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}





// Advanced Validation Tab
function FieldValidationTab({ 
  field, 
  onUpdate, 
  availableFragments,
  allVariables = [],
  allFields = []
}: { 
  field: FormField; 
  onUpdate: (updates: Partial<FormField>) => void; 
  availableFragments: any[];
  allVariables?: string[];
  allFields?: FormField[];
}) {
  const { t } = useI18n();
  const fieldDefinition = fieldRegistrySystem.get(field.type);
  const [expandedSections, setExpandedSections] = useState({
    required: true,
    length: false,
    format: false,
    range: false,
    custom: false,
    address: false
  });

  const [isAddingRule, setIsAddingRule] = useState(false);
  const [editingRuleIndex, setEditingRuleIndex] = useState<number | null>(null);
  const [currentRule, setCurrentRule] = useState<any>({
    type: 'compare',
    operator: 'equals',
    message: ''
  });

  const handleSaveRule = () => {
    const rules = [...(field.validation?.rules || [])];
    if (editingRuleIndex !== null) {
      rules[editingRuleIndex] = currentRule;
    } else {
      rules.push(currentRule);
    }
    onUpdate({
      validation: {
        ...field.validation,
        rules
      }
    });
    setIsAddingRule(false);
    setEditingRuleIndex(null);
    setCurrentRule({ type: 'compare', operator: 'equals', message: '' });
  };

  const handleEditRule = (index: number) => {
    setCurrentRule(field.validation?.rules?.[index] || {
      type: 'compare',
      operator: 'equals',
      message: ''
    });
    setEditingRuleIndex(index);
    setIsAddingRule(true);
  };

  const handleDeleteRule = (index: number) => {
    const rules = [...(field.validation?.rules || [])];
    rules.splice(index, 1);
    onUpdate({
      validation: {
        ...field.validation,
        rules
      }
    });
  };

  const variableObjects = [
    ...allVariables.map(v => ({ id: v, name: v })),
    ...allFields.map(f => ({ id: f.id, name: f.name || f.label || f.id }))
  ];

  const toggleSection = (section: keyof typeof expandedSections) => {
    setExpandedSections(prev => ({ ...prev, [section]: !prev[section] }));
  };

  return (
    <div className="space-y-6 p-4">
      {/* Validation Header */}
      <div className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
        <CheckCircle className="h-5 w-5 text-green-600" />
        <div>
          <div className="font-medium text-gray-900">{t('validation_rules')}</div>
          <div className="text-sm text-gray-500">{t('config_validation')}</div>
        </div>
      </div>

      {/* Required Validation */}
      <div className="border border-gray-200 rounded-lg">
        <button
          onClick={() => toggleSection('required')}
          className="w-full flex items-center justify-between p-4 hover:bg-gray-50 transition-colors"
        >
          <div className="flex items-center space-x-2">
            <CheckCircle className="h-4 w-4 text-red-600" />
            <span className="font-medium text-gray-900">{t('required_field_message')}</span>
          </div>
          {expandedSections.required ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
        </button>
        {expandedSections.required && (
          <div className="px-4 pb-4 space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">{t('required_error_msg')}</label>
              <InputWithVariables
                value={field.validation?.customMessage || ''}
                onChange={(value) => onUpdate({
                  validation: { ...field.validation, customMessage: value }
                })}
                variables={variableObjects}
                placeholder={t('this_field_is_required')}
                className="w-full"
              />
            </div>
          </div>
        )}
      </div>

      {/* Dynamic Validation Configuration */}
      {fieldDefinition?.validationComponent && (
        <div className="border border-gray-200 rounded-lg">
          <button
            onClick={() => toggleSection('custom')}
            className="w-full flex items-center justify-between p-4 hover:bg-gray-50 transition-colors"
          >
            <div className="flex items-center space-x-2">
              <CheckCircle className="h-4 w-4 text-blue-600" />
              <span className="font-medium text-gray-900">{t('field_specific_validation')}</span>
            </div>
            {expandedSections.custom ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
          </button>
          {expandedSections.custom && (
            <div className="px-4 pb-4">
              <fieldDefinition.validationComponent field={field} onUpdate={onUpdate} />
            </div>
          )}
        </div>
      )}

      {/* Length Validation */}
      {!fieldDefinition && (field.type === 'text' || field.type === 'textarea' || field.type === 'email' || field.type === 'url' || field.type === 'password' || field.type === 'phone') && (
        <div className="border border-gray-200 rounded-lg">
          <button
            onClick={() => toggleSection('length')}
            className="w-full flex items-center justify-between p-4 hover:bg-gray-50 transition-colors"
          >
            <div className="flex items-center space-x-2">
              <Type className="h-4 w-4 text-blue-600" />
              <span className="font-medium text-gray-900">{t('length_validation')}</span>
            </div>
            {expandedSections.length ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
          </button>
          {expandedSections.length && (
            <div className="px-4 pb-4 space-y-4">
        <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">{t('min_length')}</label>
          <input
            type="number"
                  value={field.validation?.minLength || ''}
            onChange={(e) => onUpdate({
              validation: { ...field.validation, minLength: parseInt(e.target.value) || undefined }
            })}
                  min="0"
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">{t('max_length')}</label>
          <input
            type="number"
                  value={field.validation?.maxLength || ''}
            onChange={(e) => onUpdate({
              validation: { ...field.validation, maxLength: parseInt(e.target.value) || undefined }
            })}
                  min="1"
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
      </div>
          )}
        </div>
      )}

      {/* Format Validation */}
      {!fieldDefinition && (field.type === 'text' || field.type === 'email' || field.type === 'url' || field.type === 'password' || field.type === 'phone') && (
        <div className="border border-gray-200 rounded-lg">
          <button
            onClick={() => toggleSection('format')}
            className="w-full flex items-center justify-between p-4 hover:bg-gray-50 transition-colors"
          >
            <div className="flex items-center space-x-2">
              <Filter className="h-4 w-4 text-purple-600" />
              <span className="font-medium text-gray-900">{t('format_validation')}</span>
            </div>
            {expandedSections.format ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
          </button>
          {expandedSections.format && (
            <div className="px-4 pb-4 space-y-4">
      <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">{t('pattern_regex')}</label>
              <InputWithVariables
                value={field.properties?.pattern || ''}
                onChange={(value) => onUpdate({
                  properties: { ...field.properties, pattern: value }
                })}
                variables={variableObjects}
                placeholder="^[A-Za-z]+$"
                className="w-full font-mono text-sm"
              />
              <p className="text-xs text-gray-500 mt-1">
                {t('regex_pattern_desc')}
              </p>
            </div>
            </div>
          )}
        </div>
      )}

      {/* Range Validation */}
      {field.type === 'numeric' && !fieldDefinition && (
        <div className="border border-gray-200 rounded-lg">
          <button
            onClick={() => toggleSection('range')}
            className="w-full flex items-center justify-between p-4 hover:bg-gray-50 transition-colors"
          >
            <div className="flex items-center space-x-2">
              <Hash className="h-4 w-4 text-green-600" />
              <span className="font-medium text-gray-900">{t('range_validation')}</span>
            </div>
            {expandedSections.range ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
          </button>
          {expandedSections.range && (
            <div className="px-4 pb-4 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">{t('min_value')}</label>
                <input
                  type="number"
                  value={field.properties?.min || ''}
                  onChange={(e) => onUpdate({
                    properties: { ...field.properties, min: parseFloat(e.target.value) || undefined }
          })}
          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">{t('max_value')}</label>
                <input
                  type="number"
                  value={field.properties?.max || ''}
                  onChange={(e) => onUpdate({
                    properties: { ...field.properties, max: parseFloat(e.target.value) || undefined }
                  })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
          )}
        </div>
      )}





      {/* Advanced Validation Rules */}
      <div className="border border-gray-200 rounded-lg">
        <div className="p-4 border-b border-gray-200 bg-gray-50">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Sliders className="h-4 w-4 text-indigo-600" />
              <span className="font-medium text-gray-900">{t('advanced_validation_rules')}</span>
            </div>
            {!isAddingRule && (
              <button 
                onClick={() => {
                  setEditingRuleIndex(null);
                  setCurrentRule({ type: 'compare', operator: 'equals', message: '' });
                  setIsAddingRule(true);
                }}
                className="flex items-center space-x-1 text-xs bg-white border border-gray-300 px-2 py-1 rounded hover:bg-gray-50 text-gray-700"
              >
                <Plus className="h-3 w-3" />
                <span>{t('add_rule')}</span>
              </button>
            )}
          </div>
        </div>
        
        <div className="p-4 space-y-4">
          {/* Existing Rules List */}
          {field.validation?.rules && field.validation.rules.length > 0 ? (
            <div className="space-y-2">
              {field.validation.rules.map((rule, index) => (
                <div key={index} className="flex items-center justify-between p-3 bg-white border border-gray-200 rounded-md text-sm">
                  <div className="flex-1">
                    <div className="flex items-center space-x-2 mb-1">
                      <span className="px-2 py-0.5 bg-indigo-100 text-indigo-700 rounded text-xs font-medium uppercase">
                        {t(rule.type) || rule.type}
                      </span>
                      {rule.operator && (
                        <span className="text-gray-500 text-xs font-mono bg-gray-100 px-1 rounded">
                          {t(rule.operator) || rule.operator}
                        </span>
                      )}
                      {rule.value && (
                        <span className="font-medium text-gray-900">
                          {rule.value}
                        </span>
                      )}
                    </div>
                    {rule.message && (
                      <p className="text-gray-500 text-xs italic">"{rule.message}"</p>
                    )}
                  </div>
                  <div className="flex items-center space-x-1">
                    <button 
                      onClick={() => handleEditRule(index)}
                      className="text-gray-400 hover:text-blue-500 transition-colors p-1"
                      title={t('edit_rule') || 'Edit Rule'}
                    >
                      <PenTool className="h-4 w-4" />
                    </button>
                    <button 
                      onClick={() => handleDeleteRule(index)}
                      className="text-gray-400 hover:text-red-500 transition-colors p-1"
                      title={t('delete_rule') || 'Delete Rule'}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            !isAddingRule && (
              <div className="text-center py-6 text-gray-500 text-sm border-2 border-dashed border-gray-100 rounded-lg">
                {t('no_validation_rules')}
              </div>
            )
          )}

          {/* Add/Edit Rule Form */}
          {isAddingRule && (
            <div className="bg-gray-50 p-4 rounded-lg border border-gray-200 space-y-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-gray-700 uppercase tracking-wider">
                  {editingRuleIndex !== null ? t('edit_rule') : t('add_new_rule')}
                </span>
              </div>
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">{t('rule_type')}</label>
                  <select
                    value={currentRule.type}
                    onChange={(e) => {
                      const newType = e.target.value;
                      let newOperator = currentRule.operator;
                      if (newType === 'field_length' && !['equals', 'greater_than', 'less_than'].includes(newOperator)) {
                        newOperator = 'greater_than';
                      }
                      setCurrentRule({ ...currentRule, type: newType, operator: newOperator });
                    }}
                    className="w-full text-sm border-gray-300 rounded-md shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
                  >
                    <option value="compare">{t('compare_value')}</option>
                    <option value="field_length">{t('field_length')}</option>
                    <option value="regular_expression">{t('regex_pattern')}</option>
                    <option value="email">{t('email_format')}</option>
                    <option value="url">{t('url_format')}</option>
                  </select>
                </div>
                
                {currentRule.type === 'compare' && (
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">{t('operator')}</label>
                    <select
                      value={currentRule.operator}
                      onChange={(e) => setCurrentRule({ ...currentRule, operator: e.target.value })}
                      className="w-full text-sm border-gray-300 rounded-md shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
                    >
                      <option value="equals">{t('equals')}</option>
                      <option value="not_equals">{t('not_equals')}</option>
                      <option value="greater_than">{t('greater_than')}</option>
                    <option value="less_than">{t('less_than')}</option>
                    <option value="greater_equal">{t('greater_equal')}</option>
                    <option value="less_equal">{t('less_equal')}</option>
                    <option value="contains">{t('contains')}</option>
                    <option value="starts_with">{t('starts_with')}</option>
                    <option value="ends_with">{t('ends_with')}</option>
                  </select>
                </div>
              )}
            </div>

            {currentRule.type === 'field_length' && (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">{t('operator')}</label>
                  <select
                    value={currentRule.operator}
                    onChange={(e) => setCurrentRule({ ...currentRule, operator: e.target.value })}
                    className="w-full text-sm border-gray-300 rounded-md shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
                  >
                    <option value="equals">{t('equals')}</option>
                    <option value="greater_than">{t('greater_than')}</option>
                    <option value="less_than">{t('less_than')}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">{t('length_value')}</label>
                  <input
                    type="number"
                    value={currentRule.value || ''}
                    onChange={(e) => setCurrentRule({ ...currentRule, value: parseInt(e.target.value) || 0 })}
                    className="w-full text-sm border-gray-300 rounded-md shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
                    min="0"
                  />
                </div>
              </div>
            )}

            {currentRule.type === 'compare' && (
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">{t('comparison_value')}</label>
                  <input
                    type="text"
                    value={currentRule.value || ''}
                    onChange={(e) => setCurrentRule({ ...currentRule, value: e.target.value })}
                    className="w-full text-sm border-gray-300 rounded-md shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
                    placeholder={t('comparison_value_placeholder') || "Value to compare against..."}
                  />
                </div>
              )}

              {currentRule.type === 'regular_expression' && (
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">{t('regex_pattern')}</label>
                  <input
                    type="text"
                    value={currentRule.customRegex || ''}
                    onChange={(e) => setCurrentRule({ ...currentRule, customRegex: e.target.value })}
                    className="w-full text-sm border-gray-300 rounded-md shadow-sm focus:border-indigo-500 focus:ring-indigo-500 font-mono"
                    placeholder={t('regex_pattern_placeholder') || "^[\\w-\\.]+@([\\w-]+\\.)+[\\w-]{2,4}$"}
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">{t('error_message')}</label>
                <input
                  type="text"
                  value={currentRule.message || ''}
                  onChange={(e) => setCurrentRule({ ...currentRule, message: e.target.value })}
                  className="w-full text-sm border-gray-300 rounded-md shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
                  placeholder={t('error_message_placeholder') || "Error message to display..."}
                />
              </div>

              <div className="flex justify-end space-x-2 pt-2">
                <button
                  onClick={() => setIsAddingRule(false)}
                  className="px-3 py-1.5 text-xs font-medium text-gray-700 bg-white border border-gray-300 rounded hover:bg-gray-50"
                >
                  {t('cancel')}
                </button>
                <button
                  onClick={handleSaveRule}
                  className="px-3 py-1.5 text-xs font-medium text-white bg-indigo-600 rounded hover:bg-indigo-700"
                >
                  {t('save_rule')}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Custom Validation */}
      <div className="border border-gray-200 rounded-lg">
        <button
          onClick={() => toggleSection('custom')}
          className="w-full flex items-center justify-between p-4 hover:bg-gray-50 transition-colors"
        >
          <div className="flex items-center space-x-2">
            <Code className="h-4 w-4 text-orange-600" />
            <span className="font-medium text-gray-900">{t('custom_validation')}</span>
          </div>
          {expandedSections.custom ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
        </button>
        {expandedSections.custom && (
          <div className="px-4 pb-4">
             <div>
               <label className="block text-sm font-medium text-gray-700 mb-2">{t('validation_script')}</label>
               <textarea
                 value={field.scripts?.validation || ''}
                 onChange={(e) => onUpdate({
                   scripts: { ...field.scripts, validation: e.target.value }
                 })}
                 rows={6}
                 className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono text-sm"
                 placeholder={`// Return an error string if invalid, null if valid
function validate(value, field, form) {
  if (value === 'bad') return 'This value is not allowed';
  return null;
}`}
               />
               <p className="text-xs text-gray-500 mt-1">
                 {t('js_validation_desc') || 'Write a JavaScript function to validate this field. Return an error message string if invalid, or null/false if valid.'}
               </p>
             </div>
          </div>
        )}
      </div>


    </div>
  );
}

// Advanced Logic Tab
function LogicTab({ 
  element, 
  elementType, 
  onUpdate,
  allFields,
  allVariables
}: { 
  element: any; 
  elementType: string; 
  onUpdate: (updates: any) => void;
  allFields: FormField[];
  allVariables: string[];
}) {
  const { t } = useI18n();
  const [expandedSections, setExpandedSections] = useState({
    visibility: true,
    calculations: false,
    dataBinding: false,
    events: false
  });

  const toggleSection = (section: keyof typeof expandedSections) => {
    setExpandedSections(prev => ({ ...prev, [section]: !prev[section] }));
  };

  // Convert variable names to objects for ConditionBuilder
  const variableObjects = allVariables.map(v => ({ id: v, name: v }));

  return (
    <div className="space-y-6 p-4">
      {/* Logic Header */}
      <div className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
        <GitBranch className="h-5 w-5 text-purple-600" />
        <div>
          <div className="font-medium text-gray-900">{t('logic_behavior')}</div>
          <div className="text-sm text-gray-500">{t('config_logic')}</div>
        </div>
      </div>

      {/* Visibility Rules */}
      <div className="border border-gray-200 rounded-lg">
        <button
          onClick={() => toggleSection('visibility')}
          className="w-full flex items-center justify-between p-4 hover:bg-gray-50 transition-colors"
        >
          <div className="flex items-center space-x-2">
            <Eye className="h-4 w-4 text-blue-600" />
            <span className="font-medium text-gray-900">{t('visibility_rules')}</span>
          </div>
          {expandedSections.visibility ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
        </button>
        {expandedSections.visibility && (
          <div className="px-4 pb-4">
            <div className="text-sm text-gray-500 p-4 bg-gray-50 rounded mb-4">
              {t('visibility_rules_desc', { elementType })}
            </div>

            <ConditionBuilder
              conditions={element.conditions || []}
              onChange={(newConditions) => onUpdate({ conditions: newConditions })}
              fields={allFields}
              variables={variableObjects}
              title={t('visibility_conditions')}
              emptyLabel={t('add_visibility_rule')}
            />
          </div>
        )}
      </div>

      {/* Calculations */}
      {elementType === 'field' && (
        <div className="border border-gray-200 rounded-lg">
          <button
            onClick={() => toggleSection('calculations')}
            className="w-full flex items-center justify-between p-4 hover:bg-gray-50 transition-colors"
          >
            <div className="flex items-center space-x-2">
              <Calculator className="h-4 w-4 text-green-600" />
              <span className="font-medium text-gray-900">{t('calculations')}</span>
            </div>
            {expandedSections.calculations ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
          </button>
          {expandedSections.calculations && (
            <div className="px-4 pb-4 space-y-4">
              {/* Content is already field-specific, but now the wrapper is too */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">{t('calculated_value')}</label>
                <div className="flex gap-1 mb-2 flex-wrap">
                  {['SUM', 'CONCAT', 'AVG', 'MIN', 'MAX', 'IF'].map(fn => (
                    <button
                      key={fn}
                      onClick={() => {
                         const currentVal = (element as any).logic?.calculatedValue || '';
                         const template = fn === 'IF' ? 'IF(condition, true_val, false_val)' : `${fn}(val1, val2)`;
                         onUpdate({
                            logic: { ...(element as any).logic, calculatedValue: currentVal + (currentVal ? ' ' : '') + template }
                         });
                      }}
                      className="text-[10px] bg-gray-100 hover:bg-gray-200 px-2 py-1 rounded border border-gray-300 text-gray-600 font-mono"
                      title={t(`insert_${fn.toLowerCase()}`)}
                    >
                      {fn}
                    </button>
                  ))}
                </div>
                <InputWithVariables
                  value={(element as any).logic?.calculatedValue || ''}
                  onChange={(value) => onUpdate({
                    logic: { ...(element as any).logic, calculatedValue: value }
                  })}
                  variables={[
                    ...variableObjects,
                    ...allFields.map(f => ({ id: f.id, name: f.name || f.label || f.id }))
                  ]}
                  placeholder={t('calc_placeholder') || "e.g., {{field1}} * {{field2}} + 100"}
                />
                <p className="text-xs text-gray-500 mt-1">
                  {t('calc_expression_desc')}
                </p>
              </div>

              <div className="flex items-center space-x-2 mt-4">
                <input
                  type="checkbox"
                  id="readonly-calc"
                  checked={(element as any).logic?.readonlyWhenCalculated || false}
                  onChange={(e) => onUpdate({
                    logic: { ...(element as any).logic, readonlyWhenCalculated: e.target.checked }
                  })}
                  className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                />
                <label htmlFor="readonly-calc" className="text-sm font-medium text-gray-700">
                  {t('readonly_calculated')}
                </label>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Data Binding */}
      {elementType === 'field' && (
        <div className="border border-gray-200 rounded-lg">
          <button
            onClick={() => toggleSection('dataBinding')}
            className="w-full flex items-center justify-between p-4 hover:bg-gray-50 transition-colors"
          >
            <div className="flex items-center space-x-2">
              <Database className="h-4 w-4 text-orange-600" />
              <span className="font-medium text-gray-900">{t('data_binding')}</span>
            </div>
            {expandedSections.dataBinding ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
          </button>
          {expandedSections.dataBinding && (
            <div className="px-4 pb-4 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">{t('default_value_expression')}</label>
                <InputWithVariables
                  value={(element as any).logic?.defaultValue || ''}
                  onChange={(value) => onUpdate({
                    logic: { ...(element as any).logic, defaultValue: value }
                  })}
                  variables={[
                    ...variableObjects,
                    ...allFields.map(f => ({ id: f.id, name: f.name || f.label || f.id }))
                  ]}
                  placeholder={t('default_val_placeholder') || "e.g., user.firstName"}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono text-sm"
                />
                <p className="text-xs text-gray-500 mt-1">
                  {t('dynamic_default_desc')}
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">{t('data_source')}</label>
                <select 
                  value={(element as any).logic?.dataSource || ''}
                  onChange={(e) => onUpdate({
                    logic: { ...(element as any).logic, dataSource: e.target.value }
                  })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">{t('none')}</option>
                  <option value="api">{t('api_endpoint')}</option>
                  <option value="database">{t('database_query')}</option>
                  <option value="variable">{t('form_variable')}</option>
                </select>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Events & Actions */}
      <div className="border border-gray-200 rounded-lg">
        <button
          onClick={() => toggleSection('events')}
          className="w-full flex items-center justify-between p-4 hover:bg-gray-50 transition-colors"
        >
          <div className="flex items-center space-x-2">
            <Zap className="h-4 w-4 text-yellow-600" />
            <span className="font-medium text-gray-900">{t('events_actions')}</span>
          </div>
          {expandedSections.events ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
        </button>
        {expandedSections.events && (
          <div className="px-4 pb-4">
            <div className="text-sm text-gray-500 p-4 bg-gray-50 rounded">
              {t('events_actions_desc', { elementType })}
              <br /><br />
              <strong>{t('example')}:</strong> {t('events_actions_example_text')}
            </div>

            <div className="mt-4">
              <button className="w-full px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors">
                {t('add_event_handler')}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// Advanced Options Tab
function AdvancedTab({ 
  element, 
  elementType, 
  onUpdate,
  allFields = [],
  allVariables = []
}: { 
  element: any; 
  elementType: string; 
  onUpdate: (updates: any) => void;
  allFields?: FormField[];
  allVariables?: string[];
}) {
  const { t } = useI18n();
  const [expandedSections, setExpandedSections] = useState({
    styling: true,
    scripting: false,
    api: false,
    metadata: false
  });

  const variableObjects = [
    ...allVariables.map(v => ({ id: v, name: v })),
    ...allFields.map(f => ({ id: f.id, name: f.name || f.label || f.id }))
  ];

  const toggleSection = (section: keyof typeof expandedSections) => {
    setExpandedSections(prev => ({ ...prev, [section]: !prev[section] }));
  };

  return (
    <div className="space-y-6 p-4">
      {/* Advanced Header */}
      <div className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
        <MoreHorizontal className="h-5 w-5 text-gray-600" />
        <div>
          <div className="font-medium text-gray-900">{t('advanced_settings')}</div>
          <div className="text-sm text-gray-500">{t('custom_styling_scripting')}</div>
        </div>
      </div>

      {/* Custom Styling */}
      <div className="border border-gray-200 rounded-lg">
        <button
          onClick={() => toggleSection('styling')}
          className="w-full flex items-center justify-between p-4 hover:bg-gray-50 transition-colors"
        >
          <div className="flex items-center space-x-2">
            <Palette className="h-4 w-4 text-purple-600" />
            <span className="font-medium text-gray-900">{t('custom_styling')}</span>
          </div>
          {expandedSections.styling ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
        </button>
        {expandedSections.styling && (
          <div className="px-4 pb-4 space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">{t('css_classes')}</label>
              <InputWithVariables
                value={(element as any).customCss || ''}
                onChange={(value) => onUpdate({ customCss: value })}
                variables={variableObjects}
                className="w-full font-mono text-sm"
                placeholder="custom-class another-class"
              />
              <p className="text-xs text-gray-500 mt-1">
                {t('space_separated_classes')}
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">{t('inline_styles')}</label>
              <textarea
                value={(element as any).inlineStyles || ''}
                onChange={(e) => onUpdate({ inlineStyles: e.target.value })}
                rows={3}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono text-sm"
                placeholder="color: red; font-size: 14px;"
              />
              <p className="text-xs text-gray-500 mt-1">
                {t('css_properties_desc')}
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">{t('container_styles')}</label>
              <textarea
                value={(element as any).containerStyles || ''}
                onChange={(e) => onUpdate({ containerStyles: e.target.value })}
                rows={2}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono text-sm"
                placeholder="padding: 16px; background: #f9f9f9;"
              />
              <p className="text-xs text-gray-500 mt-1">
                {t('container_styles_desc')}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Custom Scripting */}
      {elementType === 'field' && (
      <div className="border border-gray-200 rounded-lg">
        <button
          onClick={() => toggleSection('scripting')}
          className="w-full flex items-center justify-between p-4 hover:bg-gray-50 transition-colors"
        >
          <div className="flex items-center space-x-2">
            <Code className="h-4 w-4 text-orange-600" />
            <span className="font-medium text-gray-900">{t('custom_scripting')}</span>
          </div>
          {expandedSections.scripting ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
        </button>
        {expandedSections.scripting && (
          <div className="px-4 pb-4 space-y-4">
            {elementType === 'field' && (
              <>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">{t('on_change_script')}</label>
                  <textarea
                    value={(element as any).scripts?.onChange || ''}
                    onChange={(e) => onUpdate({
                      scripts: { ...(element as any).scripts, onChange: e.target.value }
                    })}
                    rows={4}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono text-sm"
                    placeholder="function onChange(value, field, form) { ... }"
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    {t('js_on_change_desc')}
                  </p>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">{t('on_focus_script')}</label>
                  <textarea
                    value={(element as any).scripts?.onFocus || ''}
                    onChange={(e) => onUpdate({
                      scripts: { ...(element as any).scripts, onFocus: e.target.value }
                    })}
                    rows={3}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono text-sm"
                    placeholder="function onFocus(field, form) { ... }"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">{t('validation_script')}</label>
                  <textarea
                    value={(element as any).scripts?.validation || ''}
                    onChange={(e) => onUpdate({
                      scripts: { ...(element as any).scripts, validation: e.target.value }
                    })}
                    rows={3}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono text-sm"
                    placeholder="function validate(value, field, form) { return true; }"
                  />
                </div>
              </>
            )}
          </div>
        )}
      </div>
      )}

      {/* API Integration */}
      {elementType === 'field' && (
      <div className="border border-gray-200 rounded-lg">
        <button
          onClick={() => toggleSection('api')}
          className="w-full flex items-center justify-between p-4 hover:bg-gray-50 transition-colors"
        >
          <div className="flex items-center space-x-2">
            <Database className="h-4 w-4 text-blue-600" />
            <span className="font-medium text-gray-900">{t('api_integration')}</span>
          </div>
          {expandedSections.api ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
        </button>
        {expandedSections.api && (
          <div className="px-4 pb-4 space-y-4">
            {elementType === 'field' && (
              <>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">{t('data_source_url')}</label>
                  <InputWithVariables
                    value={(element as any).api?.dataSource || ''}
                    onChange={(value) => onUpdate({
                      api: { ...(element as any).api, dataSource: value }
                    })}
                    variables={variableObjects}
                    className="w-full"
                    placeholder="https://api.example.com/data"
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    {t('url_fetch_data')}
                  </p>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">{t('submit_url')}</label>
                  <InputWithVariables
                    value={(element as any).api?.submitUrl || ''}
                    onChange={(value) => onUpdate({
                      api: { ...(element as any).api, submitUrl: value }
                    })}
                    variables={variableObjects}
                    className="w-full"
                    placeholder="https://api.example.com/submit"
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    {t('url_send_data')}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">{t('http_method')}</label>
                    <select
                      value={(element as any).api?.method || 'GET'}
                      onChange={(e) => onUpdate({
                        api: { ...(element as any).api, method: e.target.value }
                      })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="GET">GET</option>
                      <option value="POST">POST</option>
                      <option value="PUT">PUT</option>
                      <option value="PATCH">PATCH</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">{t('content_type')}</label>
                    <select
                      value={(element as any).api?.contentType || 'application/json'}
                      onChange={(e) => onUpdate({
                        api: { ...(element as any).api, contentType: e.target.value }
                      })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="application/json">JSON</option>
                      <option value="application/x-www-form-urlencoded">Form Data</option>
                      <option value="multipart/form-data">Multipart</option>
                    </select>
                  </div>
                </div>
              </>
            )}
          </div>
        )}
      </div>
      )}

      {/* Metadata */}
      <div className="border border-gray-200 rounded-lg">
        <button
          onClick={() => toggleSection('metadata')}
          className="w-full flex items-center justify-between p-4 hover:bg-gray-50 transition-colors"
        >
          <div className="flex items-center space-x-2">
            <FileText className="h-4 w-4 text-gray-600" />
            <span className="font-medium text-gray-900">{t('metadata')}</span>
          </div>
          {expandedSections.metadata ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
        </button>
        {expandedSections.metadata && (
          <div className="px-4 pb-4 space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">{t('element_id')}</label>
              <input
                type="text"
                value={element.id || ''}
                readOnly
                className="w-full px-3 py-2 border border-gray-300 rounded-md bg-gray-50 text-gray-600 font-mono text-sm"
              />
              <p className="text-xs text-gray-500 mt-1">
                {t('unique_id')}
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">{t('created')}</label>
              <input
                type="text"
                value={element.createdAt ? new Date(element.createdAt).toLocaleString() : 'Unknown'}
                readOnly
                className="w-full px-3 py-2 border border-gray-300 rounded-md bg-gray-50 text-gray-600"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">{t('last_modified')}</label>
              <input
                type="text"
                value={element.updatedAt ? new Date(element.updatedAt).toLocaleString() : 'Unknown'}
                readOnly
                className="w-full px-3 py-2 border border-gray-300 rounded-md bg-gray-50 text-gray-600"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">{t('tags')}</label>
              <input
                type="text"
                value={(element as any).tags?.join(', ') || ''}
                onChange={(e) => onUpdate({
                  tags: e.target.value.split(',').map(tag => tag.trim()).filter(tag => tag)
                })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="tag1, tag2, tag3"
              />
              <p className="text-xs text-gray-500 mt-1">
                {t('comma_separated_tags')}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// General Tab for Pages and Sections
function PageApprovalTab({ page, onUpdate }: { page: FormPage; onUpdate: (updates: Partial<FormPage>) => void }) {
  const { t } = useI18n();
  const approval: PageApprovalConfig = page.approval || { enabled: false };

  const updateApproval = (updates: Partial<PageApprovalConfig>) => {
    onUpdate({ approval: { ...approval, ...updates } });
  };

  return (
    <div className="space-y-6 p-4">
      <div className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
        <Shield className="h-5 w-5 text-blue-600" />
        <div>
          <div className="font-medium text-gray-900">{t('page_approval') || 'Page Approval'}</div>
          <div className="text-sm text-gray-500">
            {t('page_approval_desc') || 'Pause the submitter on this page until an approver signs off.'}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between p-3 border border-gray-200 rounded-lg">
        <Label htmlFor="approval-enabled" className="text-sm font-medium text-gray-700">
          {t('require_approval') || 'Require Approval'}
        </Label>
        <Switch
          id="approval-enabled"
          checked={!!approval.enabled}
          onCheckedChange={(checked) => updateApproval({ enabled: checked })}
        />
      </div>

      {approval.enabled && (
        <div className="space-y-4">
          <div>
            <Label className="block text-sm font-medium text-gray-700 mb-2">
              {t('approver_email') || 'Approver Email'}
            </Label>
            <Input
              value={approval.approverEmail || ''}
              onChange={(e) => updateApproval({ approverEmail: e.target.value })}
              placeholder="approver@example.com or {{manager_email}}"
            />
            <p className="text-xs text-gray-500 mt-1">
              {t('approver_email_hint') || 'Supports {{variable}} templates.'}
            </p>
          </div>

          <div>
            <Label className="block text-sm font-medium text-gray-700 mb-2">
              {t('approval_step_name') || 'Step Name'}
            </Label>
            <Input
              value={approval.stepName || ''}
              onChange={(e) => updateApproval({ stepName: e.target.value })}
              placeholder={page.title || t('approval_step_default') || 'Page Approval'}
            />
          </div>

          <div>
            <Label className="block text-sm font-medium text-gray-700 mb-2">
              {t('wait_mode') || 'While Waiting'}
            </Label>
            <Select
              value={approval.waitMode || 'live'}
              onValueChange={(val) => updateApproval({ waitMode: val as 'live' | 'async' })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="live">{t('wait_mode_live') || 'Submitter waits on this page (live)'}</SelectItem>
                <SelectItem value="async">{t('wait_mode_async') || 'Submitter is emailed a resume link (async)'}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center justify-between p-3 border border-gray-200 rounded-lg">
            <Label htmlFor="approval-notify" className="text-sm font-medium text-gray-700">
              {t('notify_approver') || 'Notify Approver by Email'}
            </Label>
            <Switch
              id="approval-notify"
              checked={approval.enableNotification !== false}
              onCheckedChange={(checked) => updateApproval({ enableNotification: checked })}
            />
          </div>
        </div>
      )}
    </div>
  );
}

function ElementGeneralTab({
  element, 
  elementType, 
  onUpdate,
  allFields = [],
  allVariables = []
}: { 
  element: any; 
  elementType: string; 
  onUpdate: (updates: any) => void;
  allFields?: FormField[];
  allVariables?: string[];
}) {
  const { t } = useI18n();
  const [expandedSections, setExpandedSections] = useState({
    basic: true,
    navigation: false,
    layout: false
  });

  const variablesForInput = [
    ...allVariables.map(v => ({ id: v, name: v })),
    ...allFields.map(f => ({ id: f.id, name: f.name || f.label || f.id }))
  ];

  const toggleSection = (section: keyof typeof expandedSections) => {
    setExpandedSections(prev => ({ ...prev, [section]: !prev[section] }));
  };

  if (!element) return null;

  return (
    <div className="space-y-6 p-4">
      {/* Element Header */}
      <div className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
        {elementType === 'page' ? (
          <FileText className="h-5 w-5 text-blue-600" />
        ) : (
          <Square className="h-5 w-5 text-green-600" />
        )}
        <div>
          <div className="font-medium text-gray-900 capitalize">{elementType === 'page' ? t('page_properties') : t('section_properties')}</div>
          <div className="text-sm text-gray-500">
            {elementType === 'page' ? t('config_page') : t('config_section')}
          </div>
        </div>
      </div>

      {/* Basic Settings */}
      <div className="border border-gray-200 rounded-lg">
        <button
          onClick={() => toggleSection('basic')}
          className="w-full flex items-center justify-between p-4 hover:bg-gray-50 transition-colors"
        >
          <div className="flex items-center space-x-2">
            <Settings className="h-4 w-4 text-blue-600" />
            <span className="font-medium text-gray-900">{t('basic_settings')}</span>
          </div>
          {expandedSections.basic ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
        </button>
        {expandedSections.basic && (
          <div className="px-4 pb-4 space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                {elementType === 'page' ? t('page_title') : t('section_title')}
              </label>
              <InputWithVariables
                value={element.title || ''}
                onChange={(value) => onUpdate({ title: value })}
                variables={variablesForInput}
                placeholder={elementType === 'page' ? t('enter_page_title') : t('enter_section_title')}
                className="w-full"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                {elementType === 'page' ? t('page_description') : t('section_description')}
              </label>
              <InputWithVariables
                value={element.description || ''}
                onChange={(value) => onUpdate({ description: value })}
                variables={variablesForInput}
                multiline={true}
                placeholder={elementType === 'page' ? t('enter_page_description') : t('enter_section_description')}
                className="w-full"
              />
            </div>

            {elementType === 'page' && (
              <div className="flex items-center space-x-2 pt-2">
                <input
                  type="checkbox"
                  id="hidden-page"
                  checked={(element as any).hidden || false}
                  onChange={(e) => onUpdate({ hidden: e.target.checked } as any)}
                  className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                />
                <label htmlFor="hidden-page" className="text-sm font-medium text-gray-700 flex items-center gap-2">
                  {t('hidden_page')}
                  <span className="text-xs text-gray-500 font-normal">{t('excluded_from_navigation')}</span>
                </label>
              </div>
            )}

            {elementType === 'section' && (
              <div className="space-y-4">
                <div className="flex items-center space-x-2">
                  <input
                    type="checkbox"
                    id="showTitle"
                    checked={element.showTitle !== false}
                    onChange={(e) => onUpdate({ showTitle: e.target.checked })}
                    className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  />
                  <label htmlFor="showTitle" className="text-sm font-medium text-gray-700">
                    {t('show_section_title')}
                  </label>
                </div>

                {(element.showTitle !== false) && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">{t('title_alignment') || 'Title Alignment'}</label>
                    <div className="flex bg-gray-100 p-1 rounded-md">
                      {['left', 'center', 'right'].map((align) => (
                        <button
                          key={align}
                          onClick={() => onUpdate({ titleAlignment: align })}
                          className={`flex-1 flex items-center justify-center py-1.5 rounded text-sm transition-colors ${
                            (element.titleAlignment || 'left') === align
                              ? 'bg-white shadow text-gray-900 font-medium'
                              : 'text-gray-500 hover:text-gray-700'
                          }`}
                          title={align.charAt(0).toUpperCase() + align.slice(1)}
                        >
                          {align === 'left' && <AlignLeft className="h-4 w-4" />}
                          {align === 'center' && <AlignCenter className="h-4 w-4" />}
                          {align === 'right' && <AlignRight className="h-4 w-4" />}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Navigation Settings */}
      {elementType === 'page' && (
        <div className="border border-gray-200 rounded-lg">
          <button
            onClick={() => toggleSection('navigation')}
            className="w-full flex items-center justify-between p-4 hover:bg-gray-50 transition-colors"
          >
            <div className="flex items-center space-x-2">
              <GitBranch className="h-4 w-4 text-purple-600" />
              <span className="font-medium text-gray-900">{t('navigation')}</span>
            </div>
            {expandedSections.navigation ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
          </button>
          {expandedSections.navigation && (
            <div className="px-4 pb-4 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">{t('previous_button_text')}</label>
                <InputWithVariables
                  value={element.navigation?.previousText || 'Previous'}
                  onChange={(value) => onUpdate({
                    navigation: { ...element.navigation, previousText: value }
                  })}
                  variables={variablesForInput}
                  className="w-full"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">{t('next_button_text')}</label>
                <InputWithVariables
                  value={element.navigation?.nextText || 'Next'}
                  onChange={(value) => onUpdate({
                    navigation: { ...element.navigation, nextText: value }
                  })}
                  variables={variablesForInput}
                  className="w-full"
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Layout Settings */}
      {elementType === 'section' && (
        <div className="border border-gray-200 rounded-lg">
          <button
            onClick={() => toggleSection('layout')}
            className="w-full flex items-center justify-between p-4 hover:bg-gray-50 transition-colors"
          >
            <div className="flex items-center space-x-2">
              <AlignLeft className="h-4 w-4 text-green-600" />
              <span className="font-medium text-gray-900">{t('layout')}</span>
            </div>
            {expandedSections.layout ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
          </button>
          {expandedSections.layout && (
            <div className="px-4 pb-4 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">{t('gap_between_columns')}</label>
                <select
                  value={element.layout?.gap || 16}
                  onChange={(e) => onUpdate({
                    layout: { ...element.layout, gap: parseInt(e.target.value) }
                  })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value={8}>{t('small_8px')}</option>
                  <option value={16}>{t('medium_16px')}</option>
                  <option value={24}>{t('large_24px')}</option>
                  <option value={32}>{t('extra_large_32px')}</option>
                </select>
              </div>

              {/* Repeating Section Settings */}
              <div className="border-t border-gray-200 pt-4">
                <div className="flex items-center space-x-2 mb-4">
                  <input
                    type="checkbox"
                    id="repeatable"
                    checked={element.repeatable?.enabled || false}
                    onChange={(e) => onUpdate({
                      repeatable: {
                        ...element.repeatable,
                        enabled: e.target.checked,
                        minItems: e.target.checked ? (element.repeatable?.minItems || 1) : undefined,
                        maxItems: e.target.checked ? (element.repeatable?.maxItems || 10) : undefined
                      }
                    })}
                    className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  />
                  <label htmlFor="repeatable" className="text-sm font-medium text-gray-700">
                    {t('enable_repeating_section')}
                  </label>
                </div>

                {element.repeatable?.enabled && (
                  <div className="space-y-4 ml-6">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">{t('min_items')}</label>
                      <input
                        type="number"
                        value={element.repeatable?.minItems || 1}
                        onChange={(e) => onUpdate({
                          repeatable: { ...element.repeatable, minItems: parseInt(e.target.value) || 1 }
                        })}
                        min="1"
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">{t('max_items')}</label>
                      <input
                        type="number"
                        value={element.repeatable?.maxItems || 10}
                        onChange={(e) => onUpdate({
                          repeatable: { ...element.repeatable, maxItems: parseInt(e.target.value) || 10 }
                        })}
                        min="1"
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">{t('add_button_text')}</label>
                      <input
                        type="text"
                        value={element.repeatable?.addButtonText || 'Add Item'}
                        onChange={(e) => onUpdate({
                          repeatable: { ...element.repeatable, addButtonText: e.target.value }
                        })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">{t('remove_button_text')}</label>
                      <input
                        type="text"
                        value={element.repeatable?.removeButtonText || 'Remove'}
                        onChange={(e) => onUpdate({
                          repeatable: { ...element.repeatable, removeButtonText: e.target.value }
                        })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// Column General Tab
function ColumnGeneralTab({ 
  column, 
  onUpdate,
  allFields = [],
  allVariables = []
}: { 
  column: FormColumn; 
  onUpdate: (updates: Partial<FormColumn>) => void;
  allFields?: FormField[];
  allVariables?: string[];
}) {
  const { t } = useI18n();
  const [expandedSections, setExpandedSections] = useState({
    basic: true,
    layout: false,
    appearance: false
  });

  const variablesForInput = [
    ...allVariables.map(v => ({ id: v, name: v })),
    ...allFields.map(f => ({ id: f.id, name: f.name || f.label || f.id }))
  ];

  const toggleSection = (section: keyof typeof expandedSections) => {
    setExpandedSections(prev => ({ ...prev, [section]: !prev[section] }));
  };

  return (
    <div className="space-y-6 p-4">
      {/* Column Header */}
      <div className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
        <Square className="h-5 w-5 text-orange-600" />
        <div>
          <div className="font-medium text-gray-900">{t('column_properties')}</div>
          <div className="text-sm text-gray-500">{t('config_column')}</div>
        </div>
      </div>

      {/* Basic Settings */}
      <div className="border border-gray-200 rounded-lg">
        <button
          onClick={() => toggleSection('basic')}
          className="w-full flex items-center justify-between p-4 hover:bg-gray-50 transition-colors"
        >
          <div className="flex items-center space-x-2">
            <Settings className="h-4 w-4 text-blue-600" />
            <span className="font-medium text-gray-900">{t('basic_settings')}</span>
          </div>
          {expandedSections.basic ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
        </button>
        {expandedSections.basic && (
          <div className="px-4 pb-4 space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">{t('column_title')}</label>
              <InputWithVariables
                value={column.title || ''}
                onChange={(value) => onUpdate({ title: value })}
                variables={variablesForInput}
                placeholder={t('enter_column_title')}
                className="w-full"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">{t('help_text')}</label>
              <InputWithVariables
                value={column.helpText || ''}
                onChange={(value) => onUpdate({ helpText: value })}
                variables={variablesForInput}
                multiline={true}
                placeholder={t('enter_column_help')}
                className="w-full"
              />
            </div>
          </div>
        )}
      </div>

      {/* Layout Settings */}
      <div className="border border-gray-200 rounded-lg">
        <button
          onClick={() => toggleSection('layout')}
          className="w-full flex items-center justify-between p-4 hover:bg-gray-50 transition-colors"
        >
          <div className="flex items-center space-x-2">
            <AlignLeft className="h-4 w-4 text-green-600" />
            <span className="font-medium text-gray-900">Layout Settings</span>
          </div>
          {expandedSections.layout ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
        </button>
        {expandedSections.layout && (
          <div className="px-4 pb-4 space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">{t('column_width')}</label>
              <div className="space-y-3">
                <div>
                  <label className="block text-xs text-gray-600 mb-1">{t('width_type')}</label>
                  <select
                    value={column.width || '1fr'}
                    onChange={(e) => onUpdate({ width: e.target.value as ColumnWidth })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="auto">{t('auto_fit_content')}</option>
                    <option value="1fr">{t('equal_1fr')}</option>
                    <option value="50%">{t('half_50')}</option>
                    <option value="33.33%">{t('third_33')}</option>
                    <option value="25%">{t('quarter_25')}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-gray-600 mb-1">{t('fixed_width_px')}</label>
                  <input
                    type="number"
                    value={column.widthPixels || ''}
                    onChange={(e) => onUpdate({ widthPixels: e.target.value ? parseInt(e.target.value) : undefined })}
                    placeholder={t('leave_empty_responsive')}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    {t('width_desc')}
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Appearance Settings */}
      <div className="border border-gray-200 rounded-lg">
        <button
          onClick={() => toggleSection('appearance')}
          className="w-full flex items-center justify-between p-4 hover:bg-gray-50 transition-colors"
        >
          <div className="flex items-center space-x-2">
            <Palette className="h-4 w-4 text-purple-600" />
            <span className="font-medium text-gray-900">{t('appearance_settings')}</span>
          </div>
          {expandedSections.appearance ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
        </button>
        {expandedSections.appearance && (
          <div className="px-4 pb-4 space-y-4">
            <div className="text-sm text-gray-500 p-4 bg-gray-50 rounded">
              {t('appearance_future')}
              {t('appearance_future_desc')}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function ElementPropertiesTab({ element, elementType, onUpdate }: { element: any; elementType: string; onUpdate: (updates: any) => void }) {
  const { t } = useI18n();
  const [expandedSections, setExpandedSections] = useState({
    general: true,
    layout: true
  });

  const toggleSection = (section: keyof typeof expandedSections) => {
    setExpandedSections(prev => ({ ...prev, [section]: !prev[section] }));
  };

  return (
    <div className="space-y-4">
      {/* General Settings */}
      <div className="border border-gray-200 rounded-lg">
        <button
          onClick={() => toggleSection('general')}
          className="w-full flex items-center justify-between p-4 hover:bg-gray-50 transition-colors"
        >
          <div className="flex items-center space-x-2">
            <Settings className="h-4 w-4 text-blue-600" />
            <span className="font-medium text-gray-900">{t('general_settings') || 'General Settings'}</span>
          </div>
          {expandedSections.general ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
        </button>
        
        {expandedSections.general && (
          <div className="px-4 pb-4 space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Name</label>
              <input
                type="text"
                value={element.name}
                onChange={(e) => onUpdate({ name: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Title</label>
              <input
                type="text"
                value={element.title}
                onChange={(e) => onUpdate({ title: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
              <textarea
                value={element.description || ''}
                onChange={(e) => onUpdate({ description: e.target.value })}
                rows={3}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {elementType === 'section' && (
              <div className="space-y-4">
                <div className="flex items-center space-x-2">
                  <input
                    type="checkbox"
                    id="showTitle"
                    checked={element.showTitle !== false}
                    onChange={(e) => onUpdate({ showTitle: e.target.checked })}
                    className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  />
                  <label htmlFor="showTitle" className="text-sm font-medium text-gray-700">
                    {t('show_title')}
                  </label>
                </div>

                {element.showTitle !== false && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">{t('title_alignment')}</label>
                    <div className="flex border border-gray-300 rounded-md overflow-hidden">
                      <button
                        onClick={() => onUpdate({ titleAlignment: 'left' })}
                        className={`flex-1 py-1.5 flex justify-center ${(!element.titleAlignment || element.titleAlignment === 'left') ? 'bg-blue-50 text-blue-600' : 'bg-white text-gray-600 hover:bg-gray-50'}`}
                        title={t('align_left')}
                      >
                        <AlignLeft className="h-4 w-4" />
                      </button>
                      <div className="w-px bg-gray-300" />
                      <button
                        onClick={() => onUpdate({ titleAlignment: 'center' })}
                        className={`flex-1 py-1.5 flex justify-center ${element.titleAlignment === 'center' ? 'bg-blue-50 text-blue-600' : 'bg-white text-gray-600 hover:bg-gray-50'}`}
                        title={t('align_center')}
                      >
                        <AlignCenter className="h-4 w-4" />
                      </button>
                      <div className="w-px bg-gray-300" />
                      <button
                        onClick={() => onUpdate({ titleAlignment: 'right' })}
                        className={`flex-1 py-1.5 flex justify-center ${element.titleAlignment === 'right' ? 'bg-blue-50 text-blue-600' : 'bg-white text-gray-600 hover:bg-gray-50'}`}
                        title={t('align_right')}
                      >
                        <AlignRight className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {elementType === 'page' && (
              <div className="space-y-3">
                <div className="flex items-center space-x-2">
                  <input
                    type="checkbox"
                    id="published"
                    checked={(element as any).published !== false}
                    onChange={(e) => onUpdate({ published: e.target.checked } as any)}
                    className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  />
                  <label htmlFor="published" className="text-sm font-medium text-gray-700">
                    Published
                  </label>
                </div>

                <div className="flex items-center space-x-2">
                  <input
                    type="checkbox"
                    id="hidden-page"
                    checked={(element as any).hidden || false}
                    onChange={(e) => onUpdate({ hidden: e.target.checked } as any)}
                    className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  />
                  <label htmlFor="hidden-page" className="text-sm font-medium text-gray-700">
                    Hidden Page
                  </label>
                </div>
                <p className="text-xs text-gray-500 ml-6">
                  Hidden pages are not shown in navigation but can be accessed via logic.
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// Form Variables List Component
function FormVariablesList() {
  const { state } = useFormBuilder();
  const { toast } = useToast();

  const allFields = state.schema.pages
    .flatMap(p => p.sections)
    .flatMap(s => s.columns)
    .flatMap(c => c.fields);

  const fieldVariables = allFields.map(f => ({
    id: f.id,
    name: f.name || `field_${f.id.substring(0, 8)}`,
    label: f.label,
    type: 'field'
  }));

  const globalVariables = (state.schema.variables || []).map(v => ({
    id: v.id,
    name: v.name,
    label: v.name, // Global variables use name as label
    type: 'global'
  }));

  const variables = [...globalVariables, ...fieldVariables];

  const copyToClipboard = (name: string) => {
    navigator.clipboard.writeText(`{{${name}}}`);
    toast({
      title: "Copied",
      description: `Variable {{${name}}} copied to clipboard`,
    });
  };

  if (variables.length === 0) {
    return <div className="text-sm text-gray-400 italic">No variables available. Add fields or global variables to create variables.</div>;
  }

  return (
    <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
      {variables.map(v => (
        <div key={v.id} className="flex items-center justify-between p-2 bg-gray-50 rounded border border-gray-100 hover:bg-gray-100 transition-colors group">
          <div className="flex flex-col overflow-hidden">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-gray-700 truncate" title={v.label}>{v.label}</span>
              {v.type === 'global' && (
                <span className="text-[10px] px-1.5 py-0.5 bg-purple-100 text-purple-700 rounded-full font-medium">Global</span>
              )}
            </div>
            <code className="text-xs text-blue-600 font-mono truncate">{`{{${v.name}}}`}</code>
          </div>
          <button
            onClick={() => copyToClipboard(v.name)}
            className="opacity-0 group-hover:opacity-100 p-1.5 text-gray-500 hover:text-blue-600 hover:bg-white rounded border border-transparent hover:border-gray-200 transition-all"
            title="Copy variable"
          >
            <Copy className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}

// Form Settings Tab Component
function FormSettingsTab({
  allFields = [],
  allVariables = []
}: {
  allFields?: FormField[];
  allVariables?: string[];
}) {
  const { state, dispatch } = useFormBuilder();
  const { user } = useAuth();

  const variablesForInput = [
    ...allVariables.map(v => ({ id: v, name: v })),
    ...allFields.map(f => ({ id: f.id, name: f.name || f.label || f.id }))
  ];

  const updateFormSettings = (updates: Partial<any>) => {
    dispatch({
      type: 'UPDATE_SCHEMA',
      payload: {
        settings: {
          ...(state.schema.settings || {}),
          ...updates
        }
      }
    });
  };

  return (
    <div className="p-6 space-y-6">
      {/* Form Behavior Settings */}
      <div className="space-y-4">
        <div className="flex items-center space-x-2">
          <Sliders className="h-4 w-4 text-gray-600" />
          <span className="font-medium text-gray-900">Form Behavior</span>
        </div>

        <div className="ml-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Theme</label>
            <select
              value={state.schema.settings?.theme || 'light'}
              onChange={(e) => updateFormSettings({ theme: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="light">Light</option>
              <option value="dark">Dark</option>
            </select>
          </div>

          <label className="flex items-center space-x-3">
            <input
              type="checkbox"
              checked={state.schema.settings?.multiPage || false}
              onChange={(e) => updateFormSettings({ multiPage: e.target.checked })}
              className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
            />
            <span className="text-sm text-gray-700">Multi-page form</span>
          </label>

          <label className="flex items-center space-x-3">
            <input
              type="checkbox"
              checked={state.schema.settings?.showProgress || false}
              onChange={(e) => updateFormSettings({ showProgress: e.target.checked })}
              className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
            />
            <span className="text-sm text-gray-700">Show progress bar</span>
          </label>

          <label className="flex items-center space-x-3">
            <input
              type="checkbox"
              checked={state.schema.settings?.hideTitle || false}
              onChange={(e) => updateFormSettings({ hideTitle: e.target.checked })}
              className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
            />
            <span className="text-sm text-gray-700">Hide Form Title</span>
          </label>

          <label className="flex items-center space-x-3">
            <input
              type="checkbox"
              checked={state.schema.settings?.saveProgress || false}
              onChange={(e) => updateFormSettings({ saveProgress: e.target.checked })}
              className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
            />
            <span className="text-sm text-gray-700">Save progress automatically</span>
          </label>

          {user?.role === 'superadmin' && (
            <label className="flex items-center space-x-3">
              <input
                type="checkbox"
                checked={state.schema.settings?.localizationEnabled || false}
                onChange={(e) => updateFormSettings({ localizationEnabled: e.target.checked })}
                className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
              />
              <span className="text-sm text-gray-700">Enable Localization</span>
            </label>
          )}
        </div>
      </div>

      {/* Form Variables */}
      <div className="space-y-4 pt-4 border-t border-gray-200">
        <div className="flex items-center space-x-2">
          <Code className="h-4 w-4 text-gray-600" />
          <span className="font-medium text-gray-900">Form Variables</span>
        </div>
        <div className="ml-6">
           <p className="text-sm text-gray-500 mb-4">
             Use these variables to reference field values in your form logic, validation, and content.
           </p>
           <FormVariablesList />
        </div>
      </div>
    </div>
  );
}


