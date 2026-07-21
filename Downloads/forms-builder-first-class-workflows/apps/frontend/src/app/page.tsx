'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth';
import { formsApi, FormSummary } from '@/lib/forms-api';
import { useI18n } from '@/lib/i18n-context';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { FileText, ExternalLink, Clock, Building2, LogIn } from 'lucide-react';
import { Footer } from '@/components/Footer';
import LandingPage from '@/components/LandingPage';

export default function Home() {
  const { user, isAuthenticated, isLoading, tenant } = useAuth();
  const { t, language } = useI18n();
  const router = useRouter();

  const [availableForms, setAvailableForms] = useState<FormSummary[]>([]);
  const [loadingForms, setLoadingForms] = useState(true);

  useEffect(() => {
    const fetchForms = async () => {
      setLoadingForms(true);
      try {
        const forms = await formsApi.getAvailableForms();
        setAvailableForms(forms);
      } catch (error) {
        console.error('Failed to fetch available forms:', error);
      } finally {
        setLoadingForms(false);
      }
    };

    if (!isLoading) {
      if (isAuthenticated) {
        router.push('/user');
      } else {
        fetchForms();
      }
    }
  }, [isLoading, isAuthenticated, router]);

  if (isLoading || loadingForms) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  if (!tenant && !isAuthenticated) {
    return <LandingPage />;
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      {/* Header */}
      <header className="bg-white border-b sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 bg-primary-600 rounded-lg flex items-center justify-center text-white font-bold">
              B
            </div>
            <span className="text-xl font-bold text-gray-900">BD-S Forms</span>
            {tenant && (
              <span className="text-sm text-muted-foreground border-l pl-2 ml-2">
                {tenant.name}
              </span>
            )}
          </div>
          <div className="flex items-center space-x-4">
            <Button variant="ghost" onClick={() => router.push('/login')}>
              <LogIn className="w-4 h-4 mr-2" />
              {t('login')}
            </Button>
            <Button onClick={() => router.push('/register')}>
              {t('get_started')}
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 flex-grow w-full">
        <div className="text-center mb-12">
          <h1 className="text-4xl font-extrabold text-gray-900 tracking-tight sm:text-5xl">
            {tenant ? t('welcome_to').replace('{name}', tenant.name) : t('welcome_to_quokkaforms')}
          </h1>
          <p className="mt-4 text-xl text-muted-foreground max-w-2xl mx-auto">
            {tenant
              ? t('tenant_landing_desc') || `Browse and fill out forms available for ${tenant.name}`
              : t('landing_desc') || 'The easiest way to build and manage powerful forms for your organization.'}
          </p>
        </div>

        <div className="grid gap-8">
          <Card>
            <CardHeader className="border-b bg-gray-50/50">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>{t('available_forms') || 'Available Forms'}</CardTitle>
                  <CardDescription>
                    {t('available_forms_guest_desc') || 'Select a form below to get started'}
                  </CardDescription>
                </div>
                <FileText className="h-5 w-5 text-muted-foreground" />
              </div>
            </CardHeader>
            <CardContent className="pt-6">
              {availableForms.length === 0 ? (
                <div className="text-center py-12">
                  <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-gray-100 mb-4">
                    <FileText className="h-8 w-8 text-gray-400" />
                  </div>
                  <h3 className="text-lg font-medium text-gray-900">{t('no_forms_available') || 'No forms available'}</h3>
                  <p className="text-muted-foreground mt-1">
                    {t('check_back_later') || 'Please check back later or contact the administrator.'}
                  </p>
                </div>
              ) : (
                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {availableForms.map((form) => (
                    <div
                      key={form.id}
                      className="group relative flex flex-col p-5 border rounded-xl hover:border-primary-500 hover:shadow-lg transition-all cursor-pointer bg-white"
                      onClick={() => router.push(`/forms/${form.id}`)}
                    >
                      <div className="flex items-start justify-between">
                        <div className="p-2.5 bg-primary-50 rounded-lg group-hover:bg-primary-100 transition-colors">
                          <FileText className="h-6 w-6 text-primary-600" />
                        </div>
                        <ExternalLink className="h-4 w-4 text-gray-300 group-hover:text-primary-400" />
                      </div>
                      <div className="mt-4">
                        <h3 className="text-base font-bold text-gray-900 group-hover:text-primary-600 transition-colors">
                          {form.title}
                        </h3>
                        {form.description && (
                          <p className="text-sm text-muted-foreground mt-2 line-clamp-3">
                            {form.description}
                          </p>
                        )}
                      </div>
                      <div className="mt-auto pt-5 flex items-center justify-between text-xs text-muted-foreground">
                        <span className="flex items-center">
                          <Clock className="h-3.5 w-3.5 mr-1.5" />
                          {new Date(form.updatedAt).toLocaleDateString(language)}
                        </span>
                        <span className="px-2 py-0.5 bg-green-50 text-green-700 rounded-full font-medium border border-green-100">
                          {t('public') || 'Public'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {!tenant && (
            <div className="bg-primary-600 rounded-2xl p-8 sm:p-12 text-white overflow-hidden relative">
              <div className="relative z-10 max-w-2xl">
                <h2 className="text-3xl font-bold mb-4">{t('ready_to_create') || 'Ready to create your own forms?'}</h2>
                <p className="text-primary-100 text-lg mb-8">
                  {t('cta_desc') || 'Join thousands of organizations using BD-S Forms to streamline their workflows.'}
                </p>
                <div className="flex flex-wrap gap-4">
                  <Button
                    size="lg"
                    variant="secondary"
                    className="bg-white text-primary-600 hover:bg-primary-50"
                    onClick={() => router.push('/register')}
                  >
                    {t('start_free_trial') || 'Start Free Trial'}
                  </Button>
                  <Button
                    size="lg"
                    variant="outline"
                    className="border-white text-white hover:bg-white/10"
                    onClick={() => router.push('/login')}
                  >
                    {t('sign_in')}
                  </Button>
                </div>
              </div>
              <div className="absolute top-0 right-0 -mt-20 -mr-20 w-80 h-80 bg-white/10 rounded-full blur-3xl"></div>
              <div className="absolute bottom-0 left-0 -mb-20 -ml-20 w-60 h-60 bg-primary-400/20 rounded-full blur-2xl"></div>
            </div>
          )}
        </div>
      </main>

      {/* Footer */}
      <Footer />
    </div>
  );
}
