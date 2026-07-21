'use client';

import { useEffect, useState } from 'react';
import { KernelFormRenderer } from '@/components/form-builder/KernelFormRenderer';
import { FormKernelProvider } from '@/lib/form-kernel-context';
import { FragmentProvider } from '@/lib/fragment-context';
import { HelpProvider } from '@/lib/help-context';
import { PluginProvider } from '@/lib/plugin-context';
import { FormSchema } from '@/types/form-builder';
import { Loader2 } from 'lucide-react';

export default function FormPreviewPage() {
  const [schema, setSchema] = useState<FormSchema | null>(null);

  useEffect(() => {
    // console.log('[FormPreview] Component mounted, checking localStorage');
    const storedSchema = localStorage.getItem('form_preview_schema');
    if (storedSchema) {
      try {
        const parsed = JSON.parse(storedSchema);
        // console.log('[FormPreview] Found schema in localStorage:', parsed.id);
        setSchema(parsed);
      } catch (e) {
        console.error('Failed to parse preview schema', e);
      }
    }

    const channel = new BroadcastChannel('form_builder_preview');
    channel.onmessage = (event) => {
      if (event.data.type === 'SCHEMA_UPDATE' && event.data.schema) {
        // console.log('[FormPreview] Received SCHEMA_UPDATE via BroadcastChannel:', event.data.schema.id);
        setSchema(event.data.schema);
      }
    };

    return () => {
      // console.log('[FormPreview] Component unmounting, closing channel');
      channel.close();
    };
  }, []);

  if (!schema) {
    // console.log('[FormPreview] No schema available, showing loader');
    return (
      <div className="flex items-center justify-center h-screen text-gray-500 bg-gray-50">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4 text-blue-500" />
          <p>Waiting for form data...</p>
          <p className="text-xs mt-2 text-gray-400">Please open a form in the builder</p>
        </div>
      </div>
    );
  }

  // console.log('[FormPreview] Rendering schema:', schema.id);
  return (
    <PluginProvider>
      <FragmentProvider>
        <HelpProvider>
          <FormKernelProvider>
            <div className="min-h-screen bg-gray-100 p-4 md:p-8">
              <div className="max-w-4xl mx-auto bg-white shadow-xl rounded-xl overflow-hidden border border-gray-200 flex flex-col h-[calc(100vh-4rem)]">
                <div className="bg-white px-6 py-4 border-b border-gray-200 flex justify-between items-center shrink-0">
                  <h1 className="font-semibold text-gray-800 text-lg">Form Preview</h1>
                  <div className="flex items-center gap-2">
                    <span className="flex h-2 w-2 rounded-full bg-green-500"></span>
                    <span className="text-xs font-medium text-gray-500 uppercase tracking-wide">Live Connected</span>
                  </div>
                </div>
                <div className="flex-1 overflow-y-auto p-6 md:p-10 bg-white">
                  <KernelFormRenderer schema={schema} readOnly={false} />
                </div>
              </div>
            </div>
          </FormKernelProvider>
        </HelpProvider>
      </FragmentProvider>
    </PluginProvider>
  );
}
