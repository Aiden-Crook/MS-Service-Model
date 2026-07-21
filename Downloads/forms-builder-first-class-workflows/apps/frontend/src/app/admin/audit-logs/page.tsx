'use client';

import { useAuth } from '@/lib/auth';
import { AuditLogTable } from '@/components/admin/AuditLogTable';
import { useI18n } from '@/lib/i18n-context';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export default function AuditLogsPage() {
  const { user } = useAuth();
  const { t } = useI18n();

  // Check permissions
  const isSuperAdmin = user?.role === 'superadmin';
  const organizationId = user?.organizationId;

  if (!user) {
    return null; // Or a loading spinner
  }

  return (
    <div className="container mx-auto py-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{t('audit_logs') || 'Audit Logs'}</h1>
          <p className="text-muted-foreground mt-2">
            {t('audit_logs_desc') || 'View and track system activity logs.'}
          </p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t('activity_logs') || 'Activity Logs'}</CardTitle>
        </CardHeader>
        <CardContent>
          <AuditLogTable 
            organizationId={isSuperAdmin ? undefined : organizationId} 
            showOrgFilter={isSuperAdmin} 
          />
        </CardContent>
      </Card>
    </div>
  );
}
