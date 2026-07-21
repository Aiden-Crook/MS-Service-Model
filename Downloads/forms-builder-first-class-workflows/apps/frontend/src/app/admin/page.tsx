'use client';

import { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import {
  FileText,
  CheckCircle,
  Plus,
  ArrowRight,
  BarChart3,
  Server,
  Users,
  Building2,
  Activity,
  Image
} from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n-context';
import { approvalApi } from '@/lib/approval-api';
import { formsApi, FormSummary } from '@/lib/forms-service';

import { api } from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';

interface SystemStats {
  organizationCount: number;
  tenantCount: number;
  userCount: number;
  formCount: number;
  submissionCount: number;
  workflowCount: number;
  systemHealth: string;
  timestamp: string;
}

export default function AdminDashboard() {
  const { user, isAuthenticated, isLoading } = useAuth();
  const { t, language } = useI18n();
  const { toast } = useToast();
  const router = useRouter();
  const redirectingRef = useRef(false);

  // User/Tenant Admin Stats
  const [stats, setStats] = useState({
    forms: 0,
    approvals: 0,
    submissions: 0
  });
  const [recentForms, setRecentForms] = useState<FormSummary[]>([]);

  // Super Admin Stats
  const [systemStats, setSystemStats] = useState<SystemStats | null>(null);

  const [loadingData, setLoadingData] = useState(true);

  useEffect(() => {
    if (!isLoading && !isAuthenticated && !redirectingRef.current && !(window as any).__authInitializing) {
      redirectingRef.current = true;
      router.push('/login?redirect=' + encodeURIComponent('/admin'));
    }
  }, [isAuthenticated, isLoading, router]);

  useEffect(() => {
    const fetchData = async () => {
      if (!isAuthenticated || !user) return;

      setLoadingData(true);
      try {
        // Fetch basic user stats
        const [forms, approvals] = await Promise.all([
          formsApi.getUserForms(),
          approvalApi.getMyApprovals().catch(() => [])
        ]);

        setStats({
          forms: forms.length,
          approvals: approvals.filter(a => a.status === 'PENDING').length,
          submissions: forms.reduce((acc, form) => acc + (form.submissionsCount || 0), 0)
        });

        // Sort forms by updatedAt desc
        const sortedForms = [...forms].sort((a, b) =>
          new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
        ).slice(0, 5);

        setRecentForms(sortedForms);

        // If Super Admin, fetch system stats
        if (user.role === 'superadmin') {
          try {
            const res = await api.get('/system/stats');
            if (res.data?.data) {
              setSystemStats(res.data.data);
            }
          } catch (sysError) {
            console.error('Failed to fetch system stats:', sysError);
          }
        }

      } catch (error) {
        console.error('Failed to fetch dashboard data:', error);
      } finally {
        setLoadingData(false);
      }
    };

    fetchData();
  }, [isAuthenticated, user]);

  if (isLoading || loadingData) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  if (!isAuthenticated) return null;

  const isSuperAdmin = user?.role === 'superadmin';

  return (
    <div className="space-y-8">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-3xl font-bold tracking-tight text-gray-900">{t('dashboard')}</h2>
          <p className="text-muted-foreground mt-2">
            {t('dashboard_welcome').replace('{name}', user?.name || 'Admin')}
            {isSuperAdmin && <span className="ml-2 inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">Super Admin</span>}
          </p>
        </div>
      </div>

      {/* Super Admin System Stats Section */}
      {isSuperAdmin && systemStats && (
        <div className="space-y-4">
          <h3 className="text-lg font-semibold text-gray-800 flex items-center">
            <Activity className="mr-2 h-5 w-5 text-primary" />
            System Overview
          </h3>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <Card className="bg-slate-50 border-slate-200">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium text-slate-700">Organizations</CardTitle>
                <Building2 className="h-4 w-4 text-slate-500" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-slate-900">{systemStats.organizationCount}</div>
                <p className="text-xs text-slate-500">Total registered organizations</p>
              </CardContent>
            </Card>

            <Card className="bg-slate-50 border-slate-200">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium text-slate-700">Tenants</CardTitle>
                <Server className="h-4 w-4 text-slate-500" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-slate-900">{systemStats.tenantCount}</div>
                <p className="text-xs text-slate-500">Active tenant workspaces</p>
              </CardContent>
            </Card>

            <Card className="bg-slate-50 border-slate-200">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium text-slate-700">Total Users</CardTitle>
                <Users className="h-4 w-4 text-slate-500" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-slate-900">{systemStats.userCount}</div>
                <p className="text-xs text-slate-500">Registered users across all orgs</p>
              </CardContent>
            </Card>

            <Card className="bg-slate-50 border-slate-200">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium text-slate-700">System Health</CardTitle>
                <Activity className="h-4 w-4 text-green-500" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-green-600 capitalize">{systemStats.systemHealth}</div>
                <p className="text-xs text-slate-500">Last check: {new Date(systemStats.timestamp).toLocaleTimeString()}</p>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* Standard Dashboard Stats */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              {t('total_forms')}
            </CardTitle>
            <FileText className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.forms}</div>
            <p className="text-xs text-muted-foreground">
              {recentForms.length > 0 ? t('active_forms') : t('start_creating_forms')}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              {t('pending_approvals')}
            </CardTitle>
            <CheckCircle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.approvals}</div>
            <p className="text-xs text-muted-foreground">
              {t('requires_attention')}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              {t('total_submissions')}
            </CardTitle>
            <BarChart3 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.submissions}</div>
            <p className="text-xs text-muted-foreground">
              {t('across_all_forms')}
            </p>
          </CardContent>
        </Card>

      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-7">
        <Card className="col-span-4">
          <CardHeader>
            <CardTitle>{t('recent_forms')}</CardTitle>
            <CardDescription>
              {t('forms_created_count').replace('{count}', stats.forms.toString())}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {recentForms.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t('no_forms_created')}</p>
              ) : (
                recentForms.map((form) => (
                  <div
                    key={form.id}
                    className="flex items-center justify-between p-4 border rounded-lg hover:bg-gray-50 transition-colors cursor-pointer"
                    onClick={() => router.push(`/admin/forms/builder/${form.id}`)}
                  >
                    <div className="flex items-center space-x-4">
                      <div className="p-2 bg-primary-100 rounded-full">
                        <FileText className="h-4 w-4 text-primary-600" />
                      </div>
                      <div>
                        <p className="text-sm font-medium leading-none">{form.title}</p>
                        <p className="text-xs text-muted-foreground mt-1">
                          {t('updated_at')} {new Date(form.updatedAt).toLocaleDateString(language)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center">
                      <span className={`px-2 py-1 text-xs rounded-full ${form.isPublished
                        ? 'bg-green-100 text-green-700'
                        : 'bg-yellow-100 text-yellow-700'
                        }`}>
                        {form.isPublished ? t('published') : t('draft')}
                      </span>
                      <ArrowRight className="ml-4 h-4 w-4 text-gray-400" />
                    </div>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>

        <Card className="col-span-3">
          <CardHeader>
            <CardTitle>{t('quick_actions')}</CardTitle>
            <CardDescription>
              {t('manage_workflows')}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Button
              className="w-full justify-start"
              onClick={() => router.push('/admin/forms')}
            >
              <Plus className="mr-2 h-4 w-4" />
              {t('create_new_form')}
            </Button>

            <Button
              variant="outline"
              className="w-full justify-start"
              onClick={() => router.push('/admin/approvals')}
            >
              <CheckCircle className="mr-2 h-4 w-4" />
              {t('pending_approvals')}
            </Button>
            <Button
              variant="outline"
              className="w-full justify-start"
              onClick={() => router.push('/admin/settings')}
            >
              <Building2 className="mr-2 h-4 w-4" />
              {t('organization_settings')}
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
