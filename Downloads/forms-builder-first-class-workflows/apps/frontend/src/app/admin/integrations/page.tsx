import { cookies } from 'next/headers';
import IntegrationsClient from './IntegrationsClient';
import { Integration } from '@/services/integration.service';
import { API_BASE_URL } from '@/lib/api';
import { RequireFeature } from '@/components/RequireFeature';

async function getIntegrations(): Promise<Integration[]> {
  const cookieStore = await cookies();
  const token = cookieStore.get('authToken')?.value;

  if (!token) return [];

  try {
    const res = await fetch(`${API_BASE_URL}/integrations`, {
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      cache: 'no-store',
    });

    if (!res.ok) {
      return [];
    }

    return res.json();
  } catch (error) {
    console.error('Failed to fetch integrations server-side:', error);
    return [];
  }
}

export default async function IntegrationsPage() {
  const integrations = await getIntegrations();
  return (
    <RequireFeature feature="workflow-integrations">
      <IntegrationsClient initialIntegrations={integrations} />
    </RequireFeature>
  );
}