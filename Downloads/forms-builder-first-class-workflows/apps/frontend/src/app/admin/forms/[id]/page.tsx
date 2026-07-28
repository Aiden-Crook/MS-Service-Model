'use client';

import { useEffect, useState } from 'react';
import { useRouter, useParams, useSearchParams, usePathname } from 'next/navigation';
import { useFeatures } from '@/hooks/useFeatures';
import { 
  ArrowLeft, 
  ExternalLink, 
  Edit3, 
  FileText, 
  Share2, 
  Users, 
  BarChart,
  CheckCircle2,
  Lock
} from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { formsApi, FormDetails, AccessType, AuthType, FormSettings as IFormSettings } from '@/lib/forms-service';
import { useToast } from '@/components/ui/use-toast';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { FormSettings } from '@/components/form-builder/FormSettings';
import { FormSubmissionsList } from '@/components/admin/forms/FormSubmissionsList';
import { FormAnalytics } from '@/components/admin/forms/FormAnalytics';
import { FormSchedules } from '@/components/admin/forms/FormSchedules';
import { Button } from '@/components/ui/button';

export default function FormDashboardPage() {
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const { isEnabled, logUsage } = useFeatures();
  const router = useRouter();
  const pathname = usePathname();
  const { toast } = useToast();
  const params = useParams();
  const searchParams = useSearchParams();
  const formId = params.id as string;

  const [form, setForm] = useState<FormDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState('overview');

  useEffect(() => {
    const tab = searchParams.get('tab');
    if (tab) {
      setActiveTab(tab);
    }
  }, [searchParams]);

  useEffect(() => {
    if (!authLoading) {
      if (!isAuthenticated) {
        router.push('/login');
      } else if (user) {
        const isAdmin = user.role === 'superadmin' || user.role === 'org_admin' || user.role === 'org_owner';
        if (!isAdmin) {
          router.push('/admin/submissions');
        }
      }
    }
  }, [user, isAuthenticated, authLoading, router]);

  useEffect(() => {
    if (formId && isAuthenticated) {
      loadFormDetails();
    }
  }, [formId, isAuthenticated]);

  const loadFormDetails = async () => {
    try {
      setLoading(true);
      const data = await formsApi.getFormDetails(formId);
      setForm(data);
      setLoading(false);
    } catch (err) {
      console.error('Failed to load form details:', err);
      setError('Failed to load form details');
      setLoading(false);
    }
  };

  const handleSaveSettings = async (newSettings: IFormSettings, newAllowedAuthTypes?: string[], slug?: string) => {
    try {
      setSaving(true);
      
      // Determine access type based on settings
      const accessControl = newSettings.accessControl;
      const newAccessType = accessControl?.level === 'members' ? 'member' : 'guest';

      await formsApi.updateForm(formId, {
        accessType: newAccessType,
        allowedAuthTypes: newAccessType === 'member' ? (newAllowedAuthTypes as AuthType[]) : [],
        settings: newSettings,
        enableApprovals: newSettings.enableApprovals,
        slug
      });
      
      toast({
        title: 'Settings saved',
        description: 'Form settings updated successfully',
      });
      setSaving(false);
      // Refresh data
      loadFormDetails();
    } catch (err: any) {
      console.error('Failed to update form settings:', err);
      const errorMessage = err.response?.data?.error || 'Failed to update form settings';
      toast({
        title: 'Error',
        description: errorMessage,
        variant: 'destructive',
      });
      setSaving(false);
      throw err; // Re-throw so FormSettings knows it failed
    }
  };

  const onTabChange = (value: string) => {
    if (value === 'analytics' && !isEnabled('advanced-analytics')) {
      toast({
        title: 'Premium Feature',
        description: 'Advanced Analytics is only available on higher plans.',
        variant: 'destructive',
      });
      return;
    }
    
    if (value === 'analytics') {
      logUsage('advanced-analytics', 'view_dashboard', { formId });
    }
    
    setActiveTab(value);
    router.push(`${pathname}?tab=${value}`);
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (error || !form) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-4">
        <div className="text-red-500 text-xl mb-4">Error: {error || 'Form not found'}</div>
        <button 
          onClick={() => router.push('/admin/forms')}
          className="text-blue-600 hover:underline flex items-center"
        >
          <ArrowLeft className="w-4 h-4 mr-2" /> Back to Forms
        </button>
      </div>
    );
  }

  const publicUrl = `${window.location.origin}/forms/${formId}`;

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 px-4 sm:px-6 py-4">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-4 gap-2">
            <button 
              onClick={() => router.push('/admin/forms')}
              className="text-gray-500 hover:text-gray-900 flex items-center text-sm font-medium"
            >
              <ArrowLeft className="w-4 h-4 mr-1" /> Back to Forms
            </button>
            <div className="flex items-center space-x-3 self-end sm:self-auto">
              {form.isPublished ? (
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                  <CheckCircle2 className="w-3 h-3 mr-1" /> Published
                </span>
              ) : (
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800">
                  Draft
                </span>
              )}
              <button
                onClick={() => window.open(publicUrl, '_blank')}
                className="text-blue-600 hover:text-blue-700 text-sm font-medium flex items-center"
              >
                View Live Form <ExternalLink className="w-4 h-4 ml-1" />
              </button>
            </div>
          </div>
          
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">{form.title}</h1>
              <p className="text-sm text-gray-500 mt-1">{form.description || 'No description'}</p>
            </div>
            <div className="flex space-x-3 self-start sm:self-auto">
              <button
                onClick={() => router.push(`/admin/forms/builder/${formId}`)}
                className="inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
              >
                <Edit3 className="w-4 h-4 mr-2" />
                Edit Builder
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-4 sm:py-8">
        <Tabs value={activeTab} onValueChange={onTabChange} className="space-y-6">
          <TabsList className="bg-white p-1 rounded-lg border border-gray-200 w-full overflow-x-auto justify-start flex-nowrap">
            <TabsTrigger value="overview" className="px-4 py-2">Overview</TabsTrigger>
            <TabsTrigger value="analytics" className="px-4 py-2 flex items-center gap-2">
              Analytics
              {!isEnabled('advanced-analytics') && <Lock className="w-3 h-3 text-gray-400" />}
            </TabsTrigger>
            <TabsTrigger value="submissions" className="px-4 py-2">Submissions</TabsTrigger>
            <TabsTrigger value="schedules" className="px-4 py-2">Schedules</TabsTrigger>
            <TabsTrigger value="settings" className="px-4 py-2">Settings</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-8">
            {/* Quick Stats */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-white overflow-hidden shadow rounded-lg p-5">
                <div className="flex items-center">
                  <div className="flex-shrink-0 bg-blue-100 rounded-md p-3">
                    <FileText className="h-6 w-6 text-blue-600" />
                  </div>
                  <div className="ml-5 w-0 flex-1">
                    <dl>
                      <dt className="text-sm font-medium text-gray-500 truncate">Total Submissions</dt>
                      <dd className="text-2xl font-semibold text-gray-900">{form.submissionsCount || 0}</dd>
                    </dl>
                  </div>
                </div>
              </div>
              
              <div className="bg-white overflow-hidden shadow rounded-lg p-5">
                <div className="flex items-center">
                  <div className="flex-shrink-0 bg-blue-100 rounded-md p-3">
                    <Users className="h-6 w-6 text-blue-600" />
                  </div>
                  <div className="ml-5 w-0 flex-1">
                    <dl>
                      <dt className="text-sm font-medium text-gray-500 truncate">Total Views</dt>
                      <dd className="text-2xl font-semibold text-gray-900">0</dd>
                    </dl>
                  </div>
                </div>
              </div>

              <div className="bg-white overflow-hidden shadow rounded-lg p-5">
                <div className="flex items-center">
                  <div className="flex-shrink-0 bg-green-100 rounded-md p-3">
                    <BarChart className="h-6 w-6 text-green-600" />
                  </div>
                  <div className="ml-5 w-0 flex-1">
                    <dl>
                      <dt className="text-sm font-medium text-gray-500 truncate">Completion Rate</dt>
                      <dd className="text-2xl font-semibold text-gray-900">{(form.submissionsCount || 0) > 0 ? '100%' : '0%'}</dd>
                    </dl>
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              {/* Actions Card */}
              <div className="bg-white shadow rounded-lg p-5">
                <h3 className="text-lg font-medium text-gray-900 mb-4">Actions</h3>
                <div className="space-y-3">
                  <button
                    onClick={() => router.push(`/admin/forms/builder/${formId}`)}
                    className="w-full flex items-center justify-between px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
                  >
                    <span className="flex items-center">
                      <Edit3 className="w-4 h-4 mr-2 text-gray-500" />
                      Edit Form Content
                    </span>
                    <span className="text-gray-400">→</span>
                  </button>
                  
                  <button
                    onClick={() => router.push(`/admin/forms/${formId}?tab=submissions`)}
                    className="w-full flex items-center justify-between px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
                  >
                    <span className="flex items-center">
                      <FileText className="w-4 h-4 mr-2 text-gray-500" />
                      View Submissions
                    </span>
                    <span className="text-gray-400">→</span>
                  </button>
                </div>
              </div>

              {/* Share Card */}
              <div className="bg-white shadow rounded-lg p-5">
                <h3 className="text-lg font-medium text-gray-900 mb-4">Share</h3>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Public URL</label>
                    <div className="flex rounded-md shadow-sm">
                      <input
                        type="text"
                        readOnly
                        value={publicUrl}
                        className="flex-1 min-w-0 block w-full px-3 py-2 rounded-l-md border border-gray-300 bg-gray-50 text-sm text-gray-500"
                      />
                      <button
                        onClick={() => {
                          navigator.clipboard.writeText(publicUrl);
                          toast({
                            title: 'Copied',
                            description: 'URL copied to clipboard',
                          });
                        }}
                        className="inline-flex items-center px-3 py-2 border border-l-0 border-gray-300 rounded-r-md bg-gray-50 text-gray-500 hover:bg-gray-100"
                      >
                        <Share2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="analytics">
            <FormAnalytics formId={formId} />
          </TabsContent>

          <TabsContent value="submissions">
            <FormSubmissionsList formId={formId} />
          </TabsContent>

          <TabsContent value="schedules">
            <FormSchedules formId={formId} />
          </TabsContent>

          <TabsContent value="settings">
            <div className="bg-white shadow rounded-lg p-6">
              <div className="mb-6">
                <h2 className="text-lg font-medium text-gray-900">Form Settings</h2>
                <p className="text-sm text-gray-500">Manage general settings, access control, and appearance.</p>
              </div>
              <FormSettings 
                settings={{ ...form.settings, enableApprovals: form.enableApprovals }} 
                allowedAuthTypes={form.allowedAuthTypes}
                formSlug={form.slug}
                onSave={handleSaveSettings}
                onCancel={() => onTabChange('overview')}
              />
            </div>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
