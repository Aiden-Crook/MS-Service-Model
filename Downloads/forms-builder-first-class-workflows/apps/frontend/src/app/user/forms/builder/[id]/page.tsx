import { cookies } from 'next/headers';
import FormBuilderClient from './form-builder-client';
import { FormSchema } from '@/types/form-builder';
import { API_BASE_URL } from '@/lib/api';

interface FormDetails {
    slug?: string;
    schema: FormSchema;
    draftSchema?: FormSchema;
}

async function getFormDetails(id: string): Promise<FormDetails | null> {
  if (id === 'new') return null;

  const cookieStore = await cookies();
  const token = cookieStore.get('authToken')?.value;

  if (!token) return null;

  try {
    const res = await fetch(`${API_BASE_URL}/forms/${id}`, {
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      cache: 'no-store',
    });

    if (!res.ok) {
      return null;
    }

    const data = await res.json();
    return data.data || data;
  } catch (error) {
    return null;
  }
}

export default async function UserFormBuilderPage({ params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    
    // Users probably shouldn't create 'new' forms this way, but we'll allow it if the backend permits
    if (id === 'new') {
        return <FormBuilderClient initialSchema={null} formId={id} slug={undefined} mode="user" />;
    }

    const formData = await getFormDetails(id);
    
    // Determine initial schema: draftSchema > schema > null
    const initialSchema = formData ? (formData.draftSchema || formData.schema) : null;
    const slug = formData?.slug;

    return (
        <FormBuilderClient 
            initialSchema={initialSchema} 
            formId={id} 
            slug={slug} 
            mode="user"
        />
    );
}
