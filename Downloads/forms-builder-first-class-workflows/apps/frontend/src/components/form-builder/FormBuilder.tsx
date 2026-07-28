'use client';

import { useEffect, useState, Suspense, useRef } from 'react';
import { useParams, useRouter, useSearchParams, usePathname } from 'next/navigation';
import dynamic from 'next/dynamic';
import { Loader2, Layers, Layout, Settings, Share2, Play, Save, Upload, ChevronDown, Copy, X } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n-context';
import { FormBuilderProvider, useFormBuilder } from '@/lib/form-builder-context';
import { FragmentProvider, useFragments } from '@/lib/fragment-context';
import { formsApi } from '@/lib/forms-service';
import { dataSourceService } from '@/services/data-source.service';
import { api } from '@/lib/api';
import { FormSchema, SectionLayout } from '@/types/form-builder';
import { FormBuilderDndContext } from '@/components/form-builder/FormBuilderDndContext';
import { Toolbar } from '@/components/form-builder/Toolbar';
import { HelpProvider } from '@/lib/help-context';
import { HelpPanel } from '@/components/form-builder/HelpPanel';
import { CollaborativeProvider } from '@/lib/collaborative-context';
import { useToast } from '@/components/ui/use-toast';
import { ErrorBoundary } from '@/components/ui/error-boundary';
import { cn as importedCn } from '@/lib/utils';
const cn = importedCn || ((...args: any[]) => args.filter(Boolean).join(' '));
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { useFeatures } from '@/hooks/useFeatures';
import { AIBubble } from '@/components/form-builder/AIBubble';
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
import { ShareEmbedDialog } from '@/components/form-builder/ShareEmbedDialog';

import { AccessibilityChecker } from '@/components/form-builder/AccessibilityChecker';
import { LocalizationManager } from '@/components/form-builder/LocalizationManager';
import { FormRenderer } from '@/components/form-builder/FormRenderer';
import { KernelFormRenderer } from '@/components/form-builder/KernelFormRenderer';
import { FormKernelProvider } from '@/lib/form-kernel-context';
import { PluginProvider } from '@/lib/plugin-context';
import { AxiosError } from 'axios';

const HierarchyPanel = dynamic(() => import('@/components/form-builder/HierarchyPanel').then(mod => mod.HierarchyPanel), {
  loading: () => <div className="flex items-center justify-center h-full"><Loader2 className="h-6 w-6 animate-spin text-gray-400" /></div>,
  ssr: false
});

const CanvasPanel = dynamic(() => import('@/components/form-builder/CanvasPanel').then(mod => mod.CanvasPanel), {
  loading: () => <div className="flex items-center justify-center h-full"><Loader2 className="h-8 w-8 animate-spin text-blue-600" /></div>,
  ssr: false
});

const PropertiesPanel = dynamic(() => import('@/components/form-builder/PropertiesPanel').then(mod => mod.PropertiesPanel), {
  loading: () => <div className="flex items-center justify-center h-full"><Loader2 className="h-6 w-6 animate-spin text-gray-400" /></div>,
  ssr: false
});

const WorkflowBuilder = dynamic(() => import('@/components/form-builder/WorkflowBuilder').then(mod => mod.WorkflowBuilder), {
  loading: () => <div className="flex items-center justify-center h-full"><Loader2 className="h-8 w-8 animate-spin text-blue-600" /></div>,
  ssr: false
});

const FormStyler = dynamic(() => import('@/components/form-builder/FormStyler').then(mod => mod.FormStyler), {
  loading: () => <div className="flex items-center justify-center h-full"><Loader2 className="h-6 w-6 animate-spin text-gray-400" /></div>,
  ssr: false
});

interface FormBuilderContentProps {
  mode: 'admin' | 'user';
}

function FormBuilderContent({ mode }: FormBuilderContentProps) {
  const params = useParams();
  const formId = params.id as string;
  const isNewForm = formId === 'new';
  const router = useRouter();
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const { t } = useI18n();
  const { toast } = useToast();

  const { isEnabled, logUsage } = useFeatures();

  // All hooks must be called before any early returns
  const [leftPanelWidth, setLeftPanelWidth] = useState(280);
  const [rightPanelWidth, setRightPanelWidth] = useState(450);
  const [isMobile, setIsMobile] = useState(false);
  const [mobileTab, setMobileTab] = useState<'hierarchy' | 'canvas' | 'properties'>('canvas');
  const [showAccessibility, setShowAccessibility] = useState(false);
  const [showShare, setShowShare] = useState(false);
  const [showPublish, setShowPublish] = useState(false);
  const [publishComment, setPublishComment] = useState('');
  const [isPublishing, setIsPublishing] = useState(false);
  const [confirmAction, setConfirmAction] = useState<{ type: 'back' } | null>(null);
  const importProcessedRef = useRef(false);

  // Add safety checks for context hooks
  const formBuilderContext = useFormBuilder();
  const fragmentsContext = useFragments();

  const state = formBuilderContext?.state;
  const dispatch = formBuilderContext?.dispatch;
  const saveSchema = formBuilderContext?.saveSchema;
  const publishSchema = formBuilderContext?.publishSchema;
  const insertFragmentIntoForm = fragmentsContext?.insertFragmentIntoForm;

  useEffect(() => {
    if (state?.isPreviewMode) {
      // console.log('[FormBuilder] Inline preview enabled. Schema ID:', state.schema?.id || 'missing', 'Page count:', state.schema?.pages?.length || 0);
    }
  }, [state?.isPreviewMode, state?.schema?.id, state?.schema?.pages?.length]);

  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 768);
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (state?.isDirty) {
        e.preventDefault();
        e.returnValue = '';
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [state?.isDirty]);

  if (!formBuilderContext || !fragmentsContext || !state || !dispatch || !saveSchema || !publishSchema || !insertFragmentIntoForm) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Initializing form builder...</p>
        </div>
      </div>
    );
  }

  const executeConfirmAction = () => {
    if (!confirmAction) return;

    if (confirmAction.type === 'back') {
      router.push(mode === 'admin' ? '/admin/forms' : '/user/dashboard'); // Adjusted back link
    }
    setConfirmAction(null);
  };

  const view = (searchParams?.get('view') as 'design' | 'workflow' | 'style' | 'localization') || 'design';

  const handleViewChange = (newView: 'design' | 'workflow' | 'style' | 'localization') => {
    const params = new URLSearchParams(searchParams?.toString());
    params.set('view', newView);
    router.push(`${pathname}?${params.toString()}`);
  };

  // Check for imported fields or schema from document import page
  useEffect(() => {
    const action = searchParams?.get('action');

    if (!action) return;
    if (importProcessedRef.current) return;
    if (!state) return;

    // Handle Full Schema Import (e.g. from SmartIQ)
    if (action === 'import_schema_success') {
      (async () => {
        try {
          const importedSchemaStr = localStorage.getItem(`import_schema_${formId}`);
          if (importedSchemaStr) {
            const importedSchema = JSON.parse(importedSchemaStr) as FormSchema;

            if (importedSchema) {
              // Handle Data Sources
              const importedDataSourcesStr = localStorage.getItem(`import_schema_datasources_${formId}`);
              let idMap: Record<string, string> = {};

              if (importedDataSourcesStr) {
                try {
                  const importedDataSources = JSON.parse(importedDataSourcesStr);
                  if (Array.isArray(importedDataSources) && importedDataSources.length > 0) {
                    const existingDataSources = await dataSourceService.getAll();
                    let createdCount = 0;

                    for (const ds of importedDataSources) {
                      const existing = existingDataSources.find(e => e.name === ds.name);
                      let finalId = existing?.id;

                      if (!finalId) {
                        const created = await dataSourceService.create({
                          name: ds.name,
                          description: 'Imported from SmartIQ',
                          config: {
                            ...ds.config,
                            type: ds.type
                          },
                          entities: []
                        });
                        finalId = created.id;
                        createdCount++;
                      }

                      if (ds.id && finalId) {
                        idMap[ds.id] = finalId;
                      }
                    }

                    if (createdCount > 0) {
                      toast({
                        title: "Data Sources Imported",
                        description: `Created ${createdCount} new data sources.`,
                      });
                    }
                  }
                  localStorage.removeItem(`import_schema_datasources_${formId}`);
                } catch (dsError) {
                  // Error handled silently
                }
              }

              // Update Schema with new Data Source IDs
              if (Object.keys(idMap).length > 0) {
                importedSchema.pages?.forEach((page) => {
                  page.sections?.forEach((section) => {
                    section.columns?.forEach((column) => {
                      column.fields?.forEach((field) => {
                        if (field.properties?.dataSource?.dataSourceId) {
                          const oldId = field.properties.dataSource.dataSourceId;
                          if (idMap[oldId]) {
                            field.properties.dataSource.dataSourceId = idMap[oldId];
                          }
                        }
                      });
                    });
                  });
                });
              }

              // Load the imported schema
              dispatch({ type: 'LOAD_SCHEMA', payload: importedSchema });

              toast({
                title: "Project Imported",
                description: `Successfully imported "${importedSchema.name}" with ${importedSchema.pages?.length || 0} pages.`,
              });

              // Clear storage and URL param
              localStorage.removeItem(`import_schema_${formId}`);
              const params = new URLSearchParams(searchParams?.toString());
              params.delete('action');
              router.replace(`${pathname}?${params.toString()}`);
              importProcessedRef.current = true;
            }
          }
        } catch (e) {
          toast({
            title: "Import Error",
            description: "Failed to load imported project schema.",
            variant: "destructive"
          });
          importProcessedRef.current = true;
        }
      })();
    }

    if (action === 'import_success') {
      (async () => {
        try {
          const importedFieldsStr = localStorage.getItem(`import_fields_${formId}`);
          if (importedFieldsStr) {
            const importedFields = JSON.parse(importedFieldsStr);

            if (Array.isArray(importedFields) && importedFields.length > 0) {
              // Ensure we have a page to add to
              if (state.schema.pages.length === 0) return;

              const targetPageId = state.schema.pages[0]?.id;
              const generateId = (prefix: string) => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;

              // Initial context: Use the first section/column of the first page
              let currentSectionId = state.schema.pages[0]?.sections?.length > 0
                ? state.schema.pages[0].sections[0].id
                : null;

              // If no section exists, we'll create one for imported fields
              if (!currentSectionId) {
                const newSectionId = generateId('section');
                const newColumnId = generateId('column');
                const newRowId = generateId('row');

                const newSection = {
                  id: newSectionId,
                  name: 'Imported Section',
                  title: 'Imported Section',
                  order: state.schema.pages[0]?.sections?.length || 0,
                  layout: 'single' as SectionLayout,
                  columns: [{
                    id: newColumnId,
                    title: '',
                    width: '1fr',
                    rowId: newRowId,
                    fields: [],
                    order: 0,
                    createdAt: new Date().toISOString(),
                    updatedAt: new Date().toISOString()
                  }],
                  showTitle: true,
                  createdAt: new Date().toISOString(),
                  updatedAt: new Date().toISOString()
                };

                if (targetPageId) {
                  dispatch({ type: 'ADD_SECTION', payload: { pageId: targetPageId, section: newSection } });
                }
                currentSectionId = newSectionId;
              }

              let currentSection = state.schema.pages[0]?.sections?.find(s => s.id === currentSectionId);

              let currentColumnId = currentSection && currentSection.columns.length > 0
                ? currentSection.columns[currentSection.columns.length - 1].id
                : null;

              let activeSectionId = currentSectionId;
              let activeColumnId = currentColumnId;
              let activeRowId = generateId('row'); // Default row ID for new columns in existing section

              if (!activeSectionId) {
                const newSectionId = generateId('section');
                const newColumnId = generateId('column');
                activeRowId = generateId('row');

                const newSection = {
                  id: newSectionId,
                  name: 'Imported Section',
                  title: 'Imported Section',
                  order: state.schema.pages[0]?.sections?.length || 0,
                  layout: 'single' as SectionLayout,
                  columns: [{
                    id: newColumnId,
                    title: '',
                    width: '1fr',
                    rowId: activeRowId,
                    fields: [],
                    order: 0,
                    createdAt: new Date().toISOString(),
                    updatedAt: new Date().toISOString()
                  }],
                  showTitle: true,
                  createdAt: new Date().toISOString(),
                  updatedAt: new Date().toISOString()
                };

                if (targetPageId) {
                  dispatch({ type: 'ADD_SECTION', payload: { pageId: targetPageId, section: newSection } });
                }
                activeSectionId = newSectionId;
                activeColumnId = newColumnId;
              } else {
                // Existing section
                const section = state.schema.pages[0]?.sections?.find(s => s.id === activeSectionId);
                if (section && section.columns && section.columns.length > 0) {
                  const lastCol = section.columns[section.columns.length - 1];
                  activeColumnId = lastCol.id;
                  activeRowId = lastCol.rowId || generateId('row');
                } else {
                  // Existing section but no columns (rare)
                  const newColumnId = generateId('column');
                  activeRowId = generateId('row');
                  const newColumn = {
                    id: newColumnId,
                    title: '',
                    width: '1fr',
                    rowId: activeRowId,
                    fields: [],
                    order: 0,
                    createdAt: new Date().toISOString(),
                    updatedAt: new Date().toISOString()
                  };
                  dispatch({ type: 'ADD_COLUMN', payload: { pageId: targetPageId, sectionId: activeSectionId, column: newColumn } });
                  activeColumnId = newColumnId;
                }
              }

              importedFields.forEach(item => {
                if (item.type === 'section') {
                  // Create new section
                  const newSectionId = generateId('section');
                  const newColumnId = generateId('column');
                  const newRowId = generateId('row');

                  const newSection = {
                    id: newSectionId,
                    name: item.label || 'New Section',
                    title: item.label || 'New Section',
                    order: 999,
                    layout: 'single' as SectionLayout,
                    columns: [{
                      id: newColumnId,
                      title: '',
                      width: '1fr',
                      rowId: newRowId,
                      fields: [],
                      order: 0,
                      createdAt: new Date().toISOString(),
                      updatedAt: new Date().toISOString()
                    }],
                    showTitle: true,
                    createdAt: new Date().toISOString(),
                    updatedAt: new Date().toISOString()
                  };

                  dispatch({ type: 'ADD_SECTION', payload: { pageId: targetPageId, section: newSection } });
                  activeSectionId = newSectionId;
                  activeColumnId = newColumnId;
                  activeRowId = newRowId;
                } else if (item.type === 'column') {
                  // Add column to current section
                  const newColumnId = generateId('column');
                  const newColumn = {
                    id: newColumnId,
                    title: item.label || '',
                    width: '1fr',
                    rowId: activeRowId, // Use current row ID to place side-by-side
                    fields: [],
                    order: 999,
                    createdAt: new Date().toISOString(),
                    updatedAt: new Date().toISOString()
                  };

                  dispatch({
                    type: 'ADD_COLUMN',
                    payload: {
                      pageId: targetPageId,
                      sectionId: activeSectionId!,
                      column: newColumn
                    }
                  });
                  activeColumnId = newColumnId;
                } else {
                  // It's a field
                  const newField = {
                    ...item,
                    id: generateId('field'),
                    order: 999,
                    createdAt: new Date().toISOString(),
                    updatedAt: new Date().toISOString()
                  };

                  dispatch({
                    type: 'ADD_FIELD',
                    payload: {
                      pageId: targetPageId,
                      sectionId: activeSectionId!,
                      columnId: activeColumnId!,
                      field: newField
                    }
                  });
                }
              });

              toast({
                title: "Fields Imported",
                description: `Successfully added ${importedFields.length} items from document.`,
              });

              localStorage.removeItem(`import_fields_${formId}`);
              const params = new URLSearchParams(searchParams?.toString());
              params.delete('action');
              router.replace(`${pathname}?${params.toString()}`);
              importProcessedRef.current = true;
            }
          }
        } catch (e) {
          toast({
            title: "Import Error",
            description: "Failed to process imported fields.",
            variant: "destructive"
          });
          importProcessedRef.current = true;
        }
      })();
    }
  }, [searchParams, formId, dispatch, pathname, router, toast, state]);



  const handlePublishClick = async () => {
    setIsPublishing(true);
    try {
      await publishSchema(publishComment);
      setShowPublish(false);
      setPublishComment('');
    } catch (error) {
      // Error handled by publishSchema or global error handler
    } finally {
      setIsPublishing(false);
    }
  };

  const handleTest = async () => {
    const formIdToUse = state.formId || state.schema.id;
    if (!formIdToUse || formIdToUse === '' || formIdToUse === 'new') {
      toast({
        title: t('cannot_test') || "Cannot Test",
        description: t('save_before_test') || "Please save the form first.",
        variant: "destructive"
      });
      return;
    }

    if (!state.isDirty) {
      window.open(`/forms/${formIdToUse}?mode=test`, '_blank');
      return;
    }

    // Open the tab synchronously (within the click gesture) so browsers don't treat it as a
    // blocked popup once we `await` the save below, then point it at the preview once saved.
    const previewWindow = window.open('about:blank', '_blank');

    try {
      await saveSchema();
    } catch (error) {
      previewWindow?.close();
      toast({
        title: t('error') || "Error",
        description: t('form_save_failed') || "Failed to save form before preview.",
        variant: "destructive"
      });
      return;
    }

    if (previewWindow) {
      previewWindow.location.href = `/forms/${formIdToUse}?mode=test`;
    } else {
      window.open(`/forms/${formIdToUse}?mode=test`, '_blank');
    }
  };

  const handleSave = async () => {
    try {
      const newId = await saveSchema();
      toast({
        title: t('success') || "Success",
        description: t('form_saved_success'),
      });

      if (isNewForm && newId) {
        router.push(mode === 'admin' ? `/admin/forms/builder/${newId}` : `/user/forms/builder/${newId}`);
      }
    } catch (error) {
      console.error('[FormBuilder] Save failed:', error);
      const axiosError = error as AxiosError<{ error: string; details?: any }>;
      const message = axiosError.response?.data?.error || axiosError.message || t('form_save_failed');
      if (axiosError.response?.data?.details) {
        console.error('[FormBuilder] Error details:', axiosError.response.data.details);
      }
      toast({
        title: t('error') || "Error",
        description: message,
        variant: "destructive",
      });
    }
  };

  const handleSaveAs = async () => {
    const newName = prompt(t('enter_copy_name'), `${state.schema.name} (Copy)`);
    if (!newName) return;

    try {
      const schemaCopy = JSON.parse(JSON.stringify(state.schema));
      schemaCopy.name = newName;

      const newForm = await formsApi.createForm({
        title: newName,
        description: schemaCopy.description,
        schema: schemaCopy
      });

      toast({
        title: t('success') || "Success",
        description: t('copy_saved_success'),
      });
      router.push(mode === 'admin' ? `/admin/forms/builder/${newForm.id}` : `/user/forms/builder/${newForm.id}`);
    } catch (error) {
      toast({
        title: t('error') || "Error",
        description: t('copy_save_failed'),
        variant: "destructive",
      });
    }
  };

  const handleBack = () => {
    if (state.isDirty) {
      setConfirmAction({ type: 'back' });
      return;
    }
    router.push(mode === 'admin' ? '/admin/forms' : '/user/dashboard');
  };

  // Show loading while checking authentication
  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">{t('loading_builder')}</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return null;
  }

  return (
    <div className="h-screen flex flex-col bg-gray-50 overflow-hidden">
      {/* Header */}
      <header className="bg-white shadow-sm border-b shrink-0">
        <div className="px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center space-x-4">
              <button
                onClick={handleBack}
                className="text-gray-600 hover:text-gray-900"
              >
                ← {mode === 'admin' ? t('back_to_forms') : 'Back'}
              </button>
              <span className="text-gray-400">|</span>
              <h1 className="text-xl font-semibold text-gray-900">
                {t('form_builder_title')} - {isNewForm ? t('new_form') : t('editing_form')}
              </h1>
            </div>
            <div className="flex items-center space-x-2">
              {/* Share Button - Admin Only or Configurable */}
              {mode === 'admin' && state.formId && (
                <button
                  onClick={() => setShowShare(true)}
                  className="flex items-center space-x-2 px-3 py-2 text-gray-600 hover:bg-gray-100 rounded-md text-sm font-medium"
                  title="Share & Embed"
                >
                  <Share2 className="h-4 w-4" />
                  <span>Share</span>
                </button>
              )}

              {/* Test Button */}
              <button
                onClick={handleTest}
                className="flex items-center space-x-2 px-3 py-2 text-gray-600 hover:bg-gray-100 rounded-md text-sm font-medium"
                title={t('test_form_new_tab')}
              >
                <Play className="h-4 w-4" />
                <span>{t('test')}</span>
              </button>

              <div className="h-6 w-px bg-gray-300 mx-2" />

              {/* Save & Save As */}
              <div className="flex items-center shadow-sm h-9">
                <button
                  onClick={handleSave}
                  className={cn(
                    "flex items-center space-x-2 px-4 h-full bg-blue-600 text-white hover:bg-blue-700 text-sm font-medium rounded-l-md border-r border-blue-700",
                    mode !== 'admin' && "rounded-r-md border-r-0"
                  )}
                  title={t('save_draft')}
                >
                  <Save className="h-4 w-4" />
                  <span>{t('save_draft')}</span>
                </button>
                {mode === 'admin' && (
                  <>
                    <Popover>
                      <PopoverTrigger asChild>
                        <button
                          className="px-2 h-full flex items-center justify-center bg-blue-600 text-white hover:bg-blue-700 rounded-r-md text-sm font-medium"
                          title={t('more_save_options')}
                        >
                          <ChevronDown className="h-4 w-4" />
                        </button>
                      </PopoverTrigger>
                      <PopoverContent className="w-40 p-1" align="end">
                        <button
                          onClick={handleSaveAs}
                          className="w-full text-left px-3 py-2 text-sm text-gray-700 hover:bg-gray-100 rounded-sm flex items-center space-x-2"
                        >
                          <Copy className="h-4 w-4" />
                          <span>{t('save_as')}</span>
                        </button>
                      </PopoverContent>
                    </Popover>
                  </>
                )}
              </div>

              {/* Publish Button - Admin Only */}
              {mode === 'admin' && (
                <button
                  onClick={() => setShowPublish(true)}
                  className="flex items-center space-x-2 px-4 py-2 bg-green-600 text-white hover:bg-green-700 rounded-md text-sm font-medium shadow-sm"
                  title={t('publish_form')}
                >
                  <Upload className="h-4 w-4" />
                  <span>{t('publish')}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Form Builder */}
      <div className="flex-1 flex flex-col bg-gray-50 min-h-0">
        {/* Toolbar */}
        <Toolbar
          view={view}
          onViewChange={handleViewChange}
          showAccessibility={showAccessibility}
          // A11y checker hidden for now — re-enable by passing onToggleAccessibility again.
        />

        {/* Main Content */}
        <div className="flex-1 flex min-h-0 relative">
          <div className="flex-1 flex min-w-0 relative">
            {view === 'design' ? (
              <>
                {/* Left Panel - Hierarchy */}
                <div
                  className={cn(
                    "bg-white border-r border-gray-200 flex flex-col",
                    "md:relative md:flex",
                    isMobile && mobileTab === 'hierarchy' ? 'flex w-full absolute inset-0 z-20' : (isMobile ? 'hidden' : '')
                  )}
                  style={!isMobile ? { width: leftPanelWidth } : {}}
                >
                  <HierarchyPanel />
                </div>

                {/* Resizer - Left */}
                <div
                  className="hidden md:block w-1 bg-gray-200 cursor-col-resize hover:bg-blue-300 transition-colors"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    const startX = e.clientX;
                    const startWidth = leftPanelWidth;

                    const handleMouseMove = (e: MouseEvent) => {
                      const newWidth = Math.max(200, Math.min(400, startWidth + e.clientX - startX));
                      setLeftPanelWidth(newWidth);
                    };

                    const handleMouseUp = () => {
                      document.removeEventListener('mousemove', handleMouseMove);
                      document.removeEventListener('mouseup', handleMouseUp);
                    };

                    document.addEventListener('mousemove', handleMouseMove);
                    document.addEventListener('mouseup', handleMouseUp);
                  }}
                />

                {/* Middle Panel - Canvas */}
                <div className={cn(
                  "flex-1 flex flex-col min-h-0 min-w-0",
                  isMobile && mobileTab !== 'canvas' ? 'hidden' : 'flex'
                )}>
                  <CanvasPanel />
                </div>

                {/* Resizer - Right */}
                <div
                  className="hidden md:block w-1 bg-gray-200 cursor-col-resize hover:bg-blue-300 transition-colors"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    const startX = e.clientX;
                    const startWidth = rightPanelWidth;

                    const handleMouseMove = (e: MouseEvent) => {
                      const newWidth = Math.max(280, Math.min(800, startWidth - (e.clientX - startX)));
                      setRightPanelWidth(newWidth);
                    };

                    const handleMouseUp = () => {
                      document.removeEventListener('mousemove', handleMouseMove);
                      document.removeEventListener('mouseup', handleMouseUp);
                    };

                    document.addEventListener('mousemove', handleMouseMove);
                    document.addEventListener('mouseup', handleMouseUp);
                  }}
                />

                {/* Right Panel - Properties */}
                <div
                  className={cn(
                    "bg-white border-l border-gray-200 overflow-hidden",
                    "md:relative md:flex",
                    isMobile && mobileTab === 'properties' ? 'flex w-full absolute inset-0 z-20' : (isMobile ? 'hidden' : '')
                  )}
                  style={!isMobile ? { width: rightPanelWidth } : {}}
                >
                  <PropertiesPanel />
                </div>

                {/* Accessibility Panel */}
                {showAccessibility && (
                  <div className="border-l border-gray-200 h-full bg-white z-10 shadow-xl w-[320px] shrink-0 overflow-hidden flex flex-col">
                    <AccessibilityChecker
                      schema={state.schema}
                      onSelectField={(fieldId) => dispatch({ type: 'SELECT_ELEMENT', payload: { type: 'field', id: fieldId } })}
                    />
                  </div>
                )}

              </>
            ) : view === 'workflow' ? (
              <div className="flex-1 flex flex-col bg-gray-50">
                <WorkflowBuilder />
              </div>
            ) : view === 'localization' ? (
              <div className="flex-1 flex flex-col bg-gray-50">
                <LocalizationManager />
              </div>
            ) : (
              <div className="flex-1 flex flex-col bg-gray-50">
                <FormStyler />
              </div>
            )}
          </div>
        </div>

        {/* Mobile Tab Bar */}
        {isMobile && view === 'design' && (
          <div className="bg-white border-t border-gray-200 flex justify-around p-2 shrink-0 z-30">
            <Button
              variant={mobileTab === 'hierarchy' ? 'default' : 'ghost'}
              size="sm"
              onClick={() => setMobileTab('hierarchy')}
              className="flex flex-col h-auto py-2 px-4 gap-1"
            >
              <Layers className="h-5 w-5" />
              <span className="text-[10px]">Layers</span>
            </Button>
            <Button
              variant={mobileTab === 'canvas' ? 'default' : 'ghost'}
              size="sm"
              onClick={() => setMobileTab('canvas')}
              className="flex flex-col h-auto py-2 px-4 gap-1"
            >
              <Layout className="h-5 w-5" />
              <span className="text-[10px]">Canvas</span>
            </Button>
            <Button
              variant={mobileTab === 'properties' ? 'default' : 'ghost'}
              size="sm"
              onClick={() => setMobileTab('properties')}
              className="flex flex-col h-auto py-2 px-4 gap-1"
            >
              <Settings className="h-5 w-5" />
              <span className="text-[10px]">Properties</span>
            </Button>
          </div>
        )}
      </div>
      {/* Share & Embed Dialog */}
      {state.formId && (
        <ShareEmbedDialog
          isOpen={showShare}
          onClose={() => setShowShare(false)}
          formId={state.formId}
          slug={state.slug}
        />
      )}

      {/* Publish Sheet */}
      <Sheet open={showPublish} onOpenChange={setShowPublish}>
        <SheetContent side="right" className="w-[500px] max-w-[95vw] sm:max-w-[500px]">
          <SheetHeader>
            <SheetTitle>{t('publish_form')}</SheetTitle>
          </SheetHeader>
          <div className="space-y-4">
            <p className="text-sm text-gray-500">
              {t('publishing_desc')}
            </p>
            <div>
              <label htmlFor="publish-comment" className="block text-sm font-medium text-gray-700 mb-1">
                {t('version_comment')}
              </label>
              <textarea
                id="publish-comment"
                className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:ring-green-500 focus:border-green-500 sm:text-sm"
                rows={3}
                placeholder={t('describe_changes')}
                value={publishComment}
                onChange={(e) => setPublishComment(e.target.value)}
              />
            </div>
            <div className="flex justify-end space-x-3">
              <button
                onClick={() => setShowPublish(false)}
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
                disabled={isPublishing}
              >
                {t('cancel')}
              </button>
              <button
                onClick={handlePublishClick}
                disabled={isPublishing}
                className="px-4 py-2 text-sm font-medium text-white bg-green-600 rounded-md hover:bg-green-700 flex items-center"
              >
                {isPublishing ? (
                  <>
                    <span className="animate-spin h-4 w-4 mr-2 border-2 border-white border-t-transparent rounded-full"></span>
                    {t('publishing')}
                  </>
                ) : (
                  t('publish')
                )}
              </button>
            </div>
          </div>
        </SheetContent>
      </Sheet>

      <AlertDialog open={!!confirmAction} onOpenChange={(open) => !open && setConfirmAction(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('unsaved_changes') || 'Unsaved Changes'}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('unsaved_changes_warning') || 'You have unsaved changes. Are you sure you want to continue?'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('cancel')}</AlertDialogCancel>
            <AlertDialogAction onClick={executeConfirmAction}>
              {t('continue')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {isEnabled('ai-generation') && (
        <AIBubble
          onToggleMinimize={() => logUsage('ai-generation', 'toggle_bubble')}
        />
      )}
    </div>
  );
}

export interface FormBuilderProps {
  initialSchema: FormSchema | null;
  formId: string;
  slug?: string;
  mode?: 'admin' | 'user';
}

export function FormBuilder({ initialSchema, formId, slug, mode = 'admin' }: FormBuilderProps) {
  const isNewForm = formId === 'new';
  const { t } = useI18n();
  const { isAuthenticated, isLoading: authLoading } = useAuth();

  // State for schema (server provided or client fetched)
  const [schema, setSchema] = useState<FormSchema | null>(initialSchema || null);
  const [loading, setLoading] = useState(!initialSchema && !isNewForm);
  const [error, setError] = useState<string | null>(null);

  // Refs for tracking
  const healthCheckRef = useRef(false);
  const fetchTriggeredRef = useRef(false);
  const defaultSchemaRef = useRef<FormSchema | undefined>(undefined);

  useEffect(() => {
    if (loading && !schema && !error && !healthCheckRef.current) {
      healthCheckRef.current = true;
      const checkHealth = async () => {
        try {
          await api.get('/health', { timeout: 5000 });
        } catch (e) {
          // Ignore health check failure, let the main fetch fail
        }
      };
      checkHealth();
    }

    if (!loading || schema || error) {
      healthCheckRef.current = false;
    }
  }, [loading, schema, error]);

  // Client-side fetch fallback - only run if initialSchema was not provided
  useEffect(() => {
    // Don't fetch if auth is still loading or user is not authenticated
    // This prevents 401 errors that trigger redirect loops
    const shouldFetch = !initialSchema && !isNewForm && !schema && isAuthenticated && formId && !fetchTriggeredRef.current && !authLoading;

    if (shouldFetch) {
      fetchTriggeredRef.current = true;
      const loadForm = async () => {
        try {
          setLoading(true);
          const fetchedSchema = await formsApi.getForm(formId);
          if (fetchedSchema) {
            setSchema(fetchedSchema);
          } else {
            throw new Error("Form not found");
          }
        } catch (err) {
          setError("Failed to load form data. Please try again.");
        } finally {
          setLoading(false);
        }
      };
      loadForm();
    }

    // Safety timeout in case something hangs
    const timer = setTimeout(() => {
      if (loading && !schema && !error) {
        setLoading(false);
        setError("Loading timed out. Please check your connection.");
      }
    }, 15000);

    return () => clearTimeout(timer);
  }, [initialSchema, isNewForm, isAuthenticated, formId]);

  if (authLoading || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">{t('loading_builder')}</p>
        </div>
      </div>
    );
  }

  if (isNewForm && !defaultSchemaRef.current) {
    defaultSchemaRef.current = {
      id: 'new-form',
      name: 'Untitled Form',
      description: '',
      version: '1.0.0',
      pages: [
        {
          id: 'page-1',
          name: 'Page 1',
          title: 'Page 1',
          order: 0,
          sections: []
        }
      ],
      variables: [],
      workflows: [],
      settings: {
        theme: 'light',
        layout: 'standard',
        allowAnonymous: false,
        publicAccess: false,
        submitButtonText: 'Submit',
        submitButton: {
          text: 'Submit',
          style: 'primary',
          position: 'center'
        },
        saveProgress: false,
        multiPage: false,
        showProgress: false,
        accessControl: {
          level: 'public'
        },
        header: {
          enabled: false,
          content: '',
          alignment: 'center'
        },
        footer: {
          enabled: false,
          content: '',
          alignment: 'center'
        }
      },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
  }

  const schemaToUse = schema || defaultSchemaRef.current;

  if (!schemaToUse) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <p className="text-gray-600">{error || "Failed to load form data."}</p>
          <Button variant="outline" className="mt-4" onClick={() => window.location.reload()}>
            Retry
          </Button>
        </div>
      </div>
    );
  }

  return (
    <PluginProvider>
      <FragmentProvider>
        <HelpProvider>
          <FormBuilderProvider
            initialSchema={schemaToUse}
            formId={isNewForm ? undefined : formId}
            slug={slug}
          >
            <CollaborativeProvider>
              <FormBuilderDndContext>
                <ErrorBoundary>
                  <Suspense fallback={
                    <div className="min-h-screen flex items-center justify-center bg-gray-50">
                      <div className="text-center">
                        <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-blue-600 mx-auto mb-4"></div>
                        <p className="text-gray-600">{t('loading_builder')}</p>
                      </div>
                    </div>
                  }>
                    <FormBuilderContent mode={mode} />
                    <HelpPanel />
                  </Suspense>
                </ErrorBoundary>
              </FormBuilderDndContext>
            </CollaborativeProvider>
          </FormBuilderProvider>
        </HelpProvider>
      </FragmentProvider>
    </PluginProvider>
  );
}
