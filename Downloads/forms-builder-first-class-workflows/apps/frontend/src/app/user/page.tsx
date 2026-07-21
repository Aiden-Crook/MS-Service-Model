'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { 
  CheckCircle, 
  ArrowRight,
  Building2,
  Clock
} from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n-context';
import { approvalApi } from '@/lib/approval-api';
import { formsApi, FormSummary } from '@/lib/forms-api';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import { FileText, ExternalLink } from 'lucide-react';

export default function UserDashboard() {
  const { user, isAuthenticated, isLoading } = useAuth();
  const { t, language } = useI18n();
  const { toast } = useToast();
  const router = useRouter();
  
  const [stats, setStats] = useState({
    approvals: 0,
  });
  const [recentApprovals, setRecentApprovals] = useState<any[]>([]);
  const [availableForms, setAvailableForms] = useState<FormSummary[]>([]);
  
  const [loadingData, setLoadingData] = useState(true);

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.push('/login');
    }
  }, [isAuthenticated, isLoading, router]);

  useEffect(() => {
    const fetchData = async () => {
      if (!isAuthenticated || !user) return;
      
      setLoadingData(true);
      try {
        const [approvals, forms] = await Promise.all([
          approvalApi.getMyApprovals().catch(() => []),
          formsApi.getAvailableForms().catch(() => [])
        ]);

        setStats({
          approvals: approvals.filter((a: any) => a.status === 'PENDING').length,
        });

        // Sort approvals by createdAt desc
        const sortedApprovals = [...approvals].sort((a: any, b: any) => 
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        ).slice(0, 5);
        
        setRecentApprovals(sortedApprovals);
        setAvailableForms(forms);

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

  return (
    <div className="space-y-8">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-3xl font-bold tracking-tight text-gray-900">{t('dashboard')}</h2>
          <p className="text-muted-foreground mt-2">
            {t('dashboard_welcome').replace('{name}', user?.name || 'User')}
          </p>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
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
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-7">
        <Card className="col-span-4">
          <CardHeader>
            <CardTitle>{t('available_forms') || 'Available Forms'}</CardTitle>
            <CardDescription>
              {t('available_forms_desc') || 'Forms you can fill out'}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 sm:grid-cols-2">
              {availableForms.length === 0 ? (
                <p className="text-sm text-muted-foreground col-span-2">{t('no_forms_available') || 'No forms available'}</p>
              ) : (
                availableForms.map((form) => (
                  <div
                    key={form.id}
                    className="group relative flex flex-col p-4 border rounded-lg hover:border-primary-500 hover:shadow-md transition-all cursor-pointer"
                    onClick={() => router.push(`/forms/${form.id}`)}
                  >
                    <div className="flex items-start justify-between">
                      <div className="p-2 bg-primary-50 rounded-lg group-hover:bg-primary-100 transition-colors">
                        <FileText className="h-5 w-5 text-primary-600" />
                      </div>
                      <ExternalLink className="h-4 w-4 text-gray-300 group-hover:text-primary-400" />
                    </div>
                    <div className="mt-3">
                      <h3 className="text-sm font-semibold text-gray-900 group-hover:text-primary-600 transition-colors">
                        {form.title}
                      </h3>
                      {form.description && (
                        <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                          {form.description}
                        </p>
                      )}
                    </div>
                    <div className="mt-4 pt-4 border-t flex items-center justify-between text-[10px] text-muted-foreground">
                      <span className="flex items-center">
                        <Clock className="h-3 w-3 mr-1" />
                        {new Date(form.updatedAt).toLocaleDateString(language)}
                      </span>
                      {form.accessType === 'guest' && (
                        <span className="px-1.5 py-0.5 bg-gray-100 rounded text-gray-600 font-medium">
                          {t('public') || 'Public'}
                        </span>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>

        <div className="col-span-3 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>{t('recent_approvals') || 'Recent Approvals'}</CardTitle>
              <CardDescription>
                {t('approvals_desc') || 'Manage your pending approvals'}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {recentApprovals.length === 0 ? (
                  <p className="text-sm text-muted-foreground">{t('no_approvals') || 'No pending approvals'}</p>
                ) : (
                  recentApprovals.map((approval) => (
                    <div
                      key={approval.id}
                      className="flex items-center justify-between p-4 border rounded-lg hover:bg-gray-50 transition-colors cursor-pointer"
                      onClick={() => router.push(`/user/approvals/${approval.id}`)}
                    >
                      <div className="flex items-center space-x-4">
                        <div className="p-2 bg-primary-100 rounded-full">
                          <Clock className="h-4 w-4 text-primary-600" />
                        </div>
                        <div>
                          <p className="text-sm font-medium leading-none">{approval.formTitle || 'Untitled Request'}</p>
                          <p className="text-xs text-muted-foreground mt-1">
                            {new Date(approval.createdAt).toLocaleDateString(language)}
                          </p>
                        </div>
                      </div>
                      <ArrowRight className="h-4 w-4 text-gray-400" />
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t('quick_actions')}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <Button 
                variant="outline" 
                className="w-full justify-start text-sm"
                onClick={() => router.push('/user/approvals')}
              >
                <CheckCircle className="mr-2 h-4 w-4" />
                {t('view_all_approvals') || 'View All Approvals'}
              </Button>
              <Button 
                variant="outline" 
                className="w-full justify-start text-sm"
                onClick={() => router.push('/user/settings')}
              >
                <Building2 className="mr-2 h-4 w-4" />
                {t('profile_settings')}
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
