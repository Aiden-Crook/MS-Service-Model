'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth';
import { api } from '@/lib/api';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

interface Tenant {
  id: string;
  name: string;
  slug: string;
}

export function TenantSwitcher() {
  const { organization, tenantId } = useAuth();
  const [tenants, setTenants] = useState<Tenant[]>([]);

  useEffect(() => {
    const loadTenants = async () => {
      if (organization?.id) {
        try {
          const response = await api.get(`/organizations/${organization.id}/tenants`);
          const fetchedTenants = response.data.data?.tenants || [];
          setTenants(fetchedTenants);
        } catch (error) {
          console.error('Failed to load tenants', error);
        }
      }
    };

    loadTenants();
  }, [organization?.id]);

  const handleTenantChange = (value: string) => {
    localStorage.setItem('currentTenantId', value);
    // Force a full reload to ensure all contexts and api interceptors are updated
    window.location.reload();
  };

  if (!organization) return null;

  return (
    <div className="px-4 pb-4">
      <p className="text-xs font-medium text-muted-foreground mb-2 px-1">
        {organization.name}
      </p>
      <Select value={tenantId || ''} onValueChange={handleTenantChange}>
        <SelectTrigger className="w-full bg-background">
          <SelectValue placeholder="Select Tenant" />
        </SelectTrigger>
        <SelectContent>
          {tenants.map((tenant) => (
            <SelectItem key={tenant.id} value={tenant.id}>
              {tenant.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
