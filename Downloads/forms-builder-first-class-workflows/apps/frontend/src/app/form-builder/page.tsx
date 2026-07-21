'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import dynamic from 'next/dynamic';
import { Loader2 } from 'lucide-react';
import { FormBuilderProvider, useFormBuilder } from '@/lib/form-builder-context';
import { Toolbar } from '@/components/form-builder/Toolbar';
import { FormSchema } from '@/types/form-builder';
import { useAuth } from '@/lib/auth';
import { useToast } from '@/components/ui/use-toast';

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

// Mock data loader/saver
const mockSchemaLoader = async (): Promise<FormSchema> => {
  // Load saved schema from localStorage, or use example schema

  const saved = localStorage.getItem('form-builder-schema');
  if (saved) {
    try {
      return JSON.parse(saved);
    } catch (error) {
      console.error('Failed to parse saved schema:', error);
      localStorage.removeItem('form-builder-schema');
      // Fall through to load example schema
    }
  }

  // Load example schema if no saved schema exists or if parsing failed
  try {
    const { exampleSchema } = await import('@/lib/example-schema');
    return exampleSchema;
  } catch (error) {
    console.log('Could not load example schema, using starter schema');
  }

  // Return minimal starter schema as fallback
  return {
    id: 'starter-form',
    name: 'Starter Form',
    description: 'A basic form with one page, one section, and two fields',
    version: '1.0.0',
    pages: [
      {
        id: 'page-1',
        name: 'Page 1',
        title: 'Contact Information',
        description: 'Please provide your contact details',
        order: 0,
        sections: [
          {
            id: 'section-1',
            name: 'Personal Info',
            title: 'Personal Information',
            order: 0,
            layout: 'single',
            showTitle: true,
            columns: [
              {
                id: 'column-1',
                title: 'Personal Info',
                width: '1fr',
                order: 0,
                fields: [
                  {
                    id: 'field-1',
                    name: 'firstName',
                    label: 'First Name',
                    type: 'text',
                    placeholder: 'Enter your first name',
                    required: true,
                    order: 0,
                    properties: {},
                    validation: {
                      required: true,
                      minLength: 2,
                      maxLength: 50,
                      message: 'First Name is required'
                    }
                  },
                  {
                    id: 'field-2',
                    name: 'email',
                    label: 'Email Address',
                    type: 'text',
                    dataType: 'email' as any,
                    placeholder: 'Enter your email',
                    required: true,
                    order: 1,
                    properties: {},
                    validation: {
                      required: true,
                      message: 'Email is required'
                    }
                  }
                ]
              }
            ]
          }
        ]
      }
    ],
    variables: [],
    workflows: [],
    settings: {
      theme: 'light',
      layout: 'standard',
      submitButtonText: 'Submit Form',
      saveProgress: false,
      publicAccess: true,
      allowAnonymous: true,
    },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
};

function FormBuilderContent() {
  const { user, isAuthenticated, isLoading } = useAuth();
  const router = useRouter();
  const { state, loadSchema, saveSchema } = useFormBuilder();
  const { toast } = useToast();
  const [leftPanelWidth, setLeftPanelWidth] = useState(280);
  const [rightPanelWidth, setRightPanelWidth] = useState(400);
  const [view, setView] = useState<'design' | 'workflow' | 'style' | 'localization'>('design');

  // Redirect to admin version if not authenticated
  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.push('/admin/forms');
    }
  }, [isAuthenticated, isLoading, router]);

  // Show loading while checking authentication
  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  // Don't render if not authenticated (will redirect)
  if (!isAuthenticated) {
    return null;
  }

  useEffect(() => {
    // Load initial schema
    const loadInitialSchema = async () => {
      const schema = await mockSchemaLoader();
      loadSchema(schema);
    };
    loadInitialSchema();
  }, [loadSchema]);

  const handleSave = async () => {
    await saveSchema();
    toast({
      title: "Success",
      description: 'Form schema saved successfully!',
    });
  };

  const handleExport = () => {
    const dataStr = JSON.stringify(state.schema, null, 2);
    const dataUri = 'data:application/json;charset=utf-8,'+ encodeURIComponent(dataStr);

    const exportFileDefaultName = `${state.schema.name.replace(/\s+/g, '_').toLowerCase()}_schema.json`;

    const linkElement = document.createElement('a');
    linkElement.setAttribute('href', dataUri);
    linkElement.setAttribute('download', exportFileDefaultName);
    linkElement.click();
  };

  return (
    <div className="h-screen flex flex-col bg-gray-50">
      {/* Toolbar */}
      <Toolbar 
        view={view}
        onViewChange={setView}
      />

      {/* Main Content */}
      <div className="flex-1 flex min-h-0">
        {view === 'design' ? (
          <>
            {/* Left Panel - Hierarchy & Actions */}
            <div
              className="bg-white border-r border-gray-200 flex flex-col"
              style={{ width: leftPanelWidth }}
            >
              <HierarchyPanel />
            </div>

            {/* Resizer - Left */}
            <div
              className="w-1 bg-gray-200 cursor-col-resize hover:bg-blue-300 transition-colors"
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
            <div className="flex-1 flex flex-col">
              <CanvasPanel />
            </div>

            {/* Resizer - Right */}
            <div
              className="w-1 bg-gray-200 cursor-col-resize hover:bg-blue-300 transition-colors"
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
              className="bg-white border-l border-gray-200 overflow-y-auto"
              style={{ width: rightPanelWidth }}
            >
              <PropertiesPanel />
            </div>
          </>
        ) : (
          /* Workflow Builder View */
          <div className="flex-1 flex flex-col bg-gray-50">
            <WorkflowBuilder />
          </div>
        )}
      </div>
    </div>
  );
}

export default function FormBuilderPage() {
  const { isAuthenticated, isLoading } = useAuth();
  const router = useRouter();

  // Redirect to admin forms area
  useEffect(() => {
    if (!isLoading) {
      if (isAuthenticated) {
        router.replace('/admin/forms');
      } else {
        router.replace('/login?redirect=/admin/forms');
      }
    }
  }, [isAuthenticated, isLoading, router]);

  // Show loading while checking authentication
  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading Form Builder...</p>
        </div>
      </div>
    );
  }

  // Show redirect message
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="text-center max-w-md mx-auto p-8 bg-white rounded-lg shadow-sm border">
        <div className="mb-4">
          <div className="h-12 w-12 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="h-6 w-6 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
          </div>
          <h1 className="text-xl font-semibold text-gray-900 mb-2">Form Builder</h1>
          <p className="text-gray-600 mb-4">
            {isAuthenticated
              ? 'Redirecting to admin forms management...'
              : 'Please log in to access the form builder.'
            }
          </p>
        </div>
        {!isAuthenticated && (
          <button
            onClick={() => router.push('/login?redirect=/admin/forms')}
            className="bg-blue-600 text-white px-6 py-2 rounded-md hover:bg-blue-700 transition-colors"
          >
            Go to Login
          </button>
        )}
      </div>
    </div>
  );
}
