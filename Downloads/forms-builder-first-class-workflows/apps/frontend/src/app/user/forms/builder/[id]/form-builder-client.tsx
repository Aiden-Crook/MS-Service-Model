'use client';

import dynamic from 'next/dynamic';
import { FormSchema } from '@/types/form-builder';

const FormBuilder = dynamic(
  () => import('@/components/form-builder/FormBuilder').then(mod => ({ default: mod.FormBuilder })),
  {
    loading: () => (
      <div className="flex items-center justify-center h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    ),
    ssr: false
  }
);

interface FormBuilderClientProps {
  initialSchema: FormSchema | null;
  formId: string;
  slug?: string;
  mode?: 'admin' | 'user';
}

export default function FormBuilderClient({ initialSchema, formId, slug, mode = 'user' }: FormBuilderClientProps) {
  return (
    <FormBuilder 
      initialSchema={initialSchema} 
      formId={formId} 
      slug={slug} 
      mode={mode}
    />
  );
}
