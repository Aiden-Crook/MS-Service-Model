'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n-context';
import { OrganizationSettings } from '@/components/admin/OrganizationSettings';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default function OrgSettingsPage() {
  const { user, isAuthenticated, isLoading } = useAuth();
  const { t } = useI18n();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.push('/login');
    }
    if (!isLoading && user && user.role !== 'superadmin' && user.role !== 'org_admin' && user.role !== 'org_owner') {
      router.push('/admin');
    }
  }, [isAuthenticated, isLoading, router, user]);

  if (isLoading || !user) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold text-gray-900">{t('organization_settings')}</h1>
      </div>
      
      <Card>
        <CardHeader>
          <CardTitle>{t('organization_settings')}</CardTitle>
          <CardDescription>{t('manage_org_profile')}</CardDescription>
        </CardHeader>
        <CardContent>
          <OrganizationSettings />
        </CardContent>
      </Card>
    </div>
  );
}
