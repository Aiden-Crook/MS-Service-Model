'use client';

import { useEffect, useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { User, Save, Key, User as UserIcon, Building2, Layers, Globe, Check, ChevronsUpDown } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n-context';
import { TenantManager } from '@/components/admin/TenantManager';
import { OrganizationSettings } from '@/components/admin/OrganizationSettings';
import { TenantSettings } from '@/components/admin/TenantSettings';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export default function SettingsPage() {
  const { user, updateProfile, logout, isAuthenticated, isLoading, organization } = useAuth();
  const { t, language, setLanguage, timezone, setTimezone } = useI18n();
  const router = useRouter();

  const [formData, setFormData] = useState({
    name: user?.name || '',
    email: user?.email || '',
    language: user?.language || language || 'en-US',
    timezone: user?.timezone || 'UTC'
  });
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);

  const timezones = useMemo(() => {
    const tzs = Intl.supportedValuesOf('timeZone');
    return tzs.includes('UTC') ? tzs : ['UTC', ...tzs];
  }, []);

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.push('/login');
    }
  }, [isAuthenticated, isLoading, router]);

  useEffect(() => {
    if (user) {
      setFormData({
        name: user.name || '',
        email: user.email,
        language: user.language || language || 'en-US',
        timezone: user.timezone || 'UTC'
      });
    }
  }, [user, language]);

  const handleProfileUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage('');
    setError('');

    try {
      await updateProfile(formData);

      setMessage(t('profile_updated'));
    } catch (err: any) {
      setError(err.message || t('profile_update_failed'));
    } finally {
      setSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  if (!isAuthenticated || !user) return null;

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <h1 className="text-2xl font-bold text-gray-900">{t('settings')}</h1>
            <button
              onClick={() => router.push('/admin')}
              className="text-gray-600 hover:text-gray-900 px-4 py-2 rounded-md text-sm font-medium"
            >
              ← {t('back_to')} {t('dashboard')}
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto py-6 sm:px-6 lg:px-8">
        <Card>
          <CardHeader>
            <CardTitle>{t('user_profile')}</CardTitle>
            <CardDescription>{t('update_profile')}</CardDescription>
          </CardHeader>
          <CardContent>
            {message && (
              <div className="bg-green-50 border border-green-200 rounded-md p-4 mb-4">
                <p className="text-sm text-green-600">{message}</p>
              </div>
            )}
            {error && (
              <div className="bg-red-50 border border-red-200 rounded-md p-4 mb-4">
                <p className="text-sm text-red-600">{error}</p>
              </div>
            )}
            <form onSubmit={handleProfileUpdate} className="space-y-4 max-w-xl">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">{t('name')}</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">{t('email')}</label>
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">{t('select_language')}</label>
                <Select
                  value={formData.language}
                  onValueChange={(value) => setFormData({ ...formData, language: value })}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder={t('select_language')} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="en-US">{t('lang_en_us')}</SelectItem>
                    <SelectItem value="en-AU">{t('lang_en_au')}</SelectItem>
                    <SelectItem value="zh-CN">{t('lang_zh_cn')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">{t('select_timezone')}</label>
                <Popover open={open} onOpenChange={setOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      role="combobox"
                      aria-expanded={open}
                      className="w-full justify-between font-normal"
                    >
                      {formData.timezone
                        ? (timezones.find((tz) => tz === formData.timezone) || formData.timezone)
                        : t('select_timezone_placeholder')}
                      <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-[400px] p-0">
                    <Command>
                      <CommandInput placeholder={t('search_timezone_placeholder')} />
                      <CommandList>
                        <CommandEmpty>{t('no_timezone_found')}</CommandEmpty>
                        <CommandGroup>
                          {timezones.map((tz) => (
                            <CommandItem
                              key={tz}
                              value={tz}
                              onSelect={(currentValue) => {
                                // cmdk returns lowercase value, so we find the original casing
                                const originalTz = timezones.find(t => t.toLowerCase() === currentValue) || currentValue;
                                setFormData({ ...formData, timezone: originalTz });
                                setOpen(false);
                              }}
                            >
                              <Check
                                className={cn(
                                  "mr-2 h-4 w-4",
                                  formData.timezone === tz ? "opacity-100" : "opacity-0"
                                )}
                              />
                              {tz}
                            </CommandItem>
                          ))}
                        </CommandGroup>
                      </CommandList>
                    </Command>
                  </PopoverContent>
                </Popover>
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="bg-primary-600 text-white px-4 py-2 rounded-md hover:bg-primary-700 disabled:opacity-50"
                >
                  {saving ? t('saving') : t('save')}
                </button>
              </div>
            </form>
          </CardContent>
        </Card>

        <Card className="mt-6 border-red-200 bg-red-50/10">
          <CardHeader>
            <CardTitle className="text-red-900">{t('system_maintenance') || 'System Maintenance'}</CardTitle>
            <CardDescription>{t('system_maintenance_desc') || 'Advanced system operations. Proceed with caution.'}</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between p-4 bg-white border rounded-lg">
              <div>
                <h4 className="font-medium text-gray-900">{t('reseed_features') || 'Reseed Database Features'}</h4>
                <p className="text-sm text-gray-500 mt-1">{t('reseed_features_desc') || 'Update database with latest available features. Useful if you are missing features.'}</p>
              </div>
              <Button
                variant="outline"
                onClick={async () => {
                  try {
                    setMessage('');
                    setError('');
                    // We use the new protected route
                    await import('@/lib/api').then(m => m.api.post('/system/reseed'));
                    setMessage('Features reseeded successfully. Please refresh the page.');
                  } catch (e) {
                    setError('Failed to reseed features.');
                  }
                }}
              >
                {t('reseed') || 'Reseed Now'}
              </Button>
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
