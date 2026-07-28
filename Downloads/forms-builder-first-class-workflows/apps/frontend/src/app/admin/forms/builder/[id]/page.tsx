import { cookies } from 'next/headers';
import FormBuilderClient from './form-builder-client';
import { FormSchema } from '@/types/form-builder';
import { API_BASE_URL } from '@/lib/api';

export const fetchCache = 'force-no-store';

interface FormDetails {
  title: string;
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
    // console.log(`[FormBuilder] Fetching form ${id} from ${API_BASE_URL}/forms/${id}`);
    const res = await fetch(`${API_BASE_URL}/forms/${id}`, {
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      cache: 'no-store',
    });

    if (!res.ok) {
      console.error(`[FormBuilder] Failed to fetch form: ${res.status} ${res.statusText}`);
      try {
        const text = await res.text();
        console.error(`[FormBuilder] Error details: ${text}`);
      } catch (e) {
        // ignore
      }
      return null;
    }

    const data = await res.json();
    // Handle potential API response wrapping
    return data.data || data;
  } catch (error) {
    console.error('Failed to fetch form server-side:', error);
    return null;
  }
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  // Skip server-side fetch for 'new'
  if (id === 'new') {
    return <FormBuilderClient initialSchema={null} formId={id} slug={undefined} />;
  }

  const formData = await getFormDetails(id);

  // Determine initial schema: draftSchema > schema > null
  let initialSchema = formData ? (formData.draftSchema || formData.schema) : null;
  // Older/externally-created forms may have a real `title` on the form record but no
  // `name` inside the schema blob itself, which is what the builder's header actually
  // reads - back-fill it so the builder doesn't show "Untitled Form" for a form that
  // very much has a title.
  if (initialSchema && !initialSchema.name && formData?.title) {
    initialSchema = { ...initialSchema, name: formData.title };
  }
  const slug = formData?.slug;

  return (
    <FormBuilderClient
      initialSchema={initialSchema}
      formId={id}
      slug={slug}
    />
  );
}
