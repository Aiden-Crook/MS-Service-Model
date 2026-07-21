'use client';

import { use } from 'react';
import dynamic from 'next/dynamic';
import { PluginProvider } from '@/lib/plugin-context';

const StandaloneWorkflowBuilder = dynamic(
  () => import('@/components/workflow-builder/StandaloneWorkflowBuilder').then(mod => ({ default: mod.StandaloneWorkflowBuilder })),
  {
    loading: () => (
      <div className="flex items-center justify-center h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    ),
    ssr: false
  }
);

interface PageProps {
  params: Promise<{
    id: string;
  }>;
}

export default function WorkflowEditorPage(props: PageProps) {
  const params = use(props.params);
  return (
    <PluginProvider>
      <StandaloneWorkflowBuilder workflowId={params.id} />
    </PluginProvider>
  );
}
