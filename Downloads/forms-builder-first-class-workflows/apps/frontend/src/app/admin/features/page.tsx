'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n-context';
import { ShieldCheck, Building2, Search, ChevronRight } from 'lucide-react';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { FeatureManagement } from '@/components/admin/FeatureManagement';
import { Organization } from '@/types/organization';
import { cn } from '@/lib/utils';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default function FeaturesPage() {
  const { user } = useAuth();
  const { t } = useI18n();
  const [orgs, setOrgs] = useState<Organization[]>([]);
  const [selectedOrg, setSelectedOrg] = useState<Organization | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchOrgs = async () => {
      try {
        const response = await api.get('/organizations');
        setOrgs(response.data.data?.organizations || []);
      } catch (error) {
        console.error('Error fetching organizations:', error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchOrgs();
  }, []);

  const filteredOrgs = orgs.filter(org => 
    org.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    org.slug.toLowerCase().includes(searchQuery.toLowerCase())
  );

  if (!user || user.role !== 'superadmin') {
    return (
      <div className="flex items-center justify-center h-full">
        <p className="text-red-500 font-medium">{t('unauthorized_access')}</p>
      </div>
    );
  }

  return (
    <div className="container mx-auto py-6 space-y-6">
      <div className="flex items-center gap-2 mb-6">
        <ShieldCheck className="h-6 w-6 text-primary-600" />
        <h1 className="text-2xl font-bold">{t('features') || 'Feature Management'}</h1>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Organization Selection List */}
        <Card className="md:col-span-1">
          <CardHeader>
            <CardTitle>{t('organizations') || 'Organizations'}</CardTitle>
            <CardDescription>
              {t('select_org_to_manage_features') || 'Select an organization to manage its features'}
            </CardDescription>
            <div className="relative mt-2">
              <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder={t('search_organizations') || 'Search organizations...'}
                className="pl-8"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </CardHeader>
          <CardContent className="p-0 border-t max-h-[600px] overflow-y-auto">
            {isLoading ? (
              <div className="p-4 text-center text-muted-foreground">{t('loading')}</div>
            ) : filteredOrgs.length === 0 ? (
              <div className="p-4 text-center text-muted-foreground">{t('no_orgs_found')}</div>
            ) : (
              <div className="divide-y">
                {filteredOrgs.map((org) => (
                  <button
                    key={org.id}
                    onClick={() => setSelectedOrg(org)}
                    className={cn(
                      "w-full flex items-center justify-between p-4 hover:bg-gray-50 transition-colors text-left",
                      selectedOrg?.id === org.id && "bg-primary-50 border-l-4 border-l-primary-600"
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-gray-100 rounded-lg">
                        <Building2 className="h-4 w-4 text-gray-600" />
                      </div>
                      <div>
                        <p className="font-medium text-sm">{org.name}</p>
                        <p className="text-xs text-muted-foreground">{org.slug}</p>
                      </div>
                    </div>
                    <ChevronRight className={cn(
                      "h-4 w-4 text-gray-400 transition-transform",
                      selectedOrg?.id === org.id && "rotate-90 text-primary-600"
                    )} />
                  </button>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Feature Management Panel */}
        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle>
              {selectedOrg 
                ? (t('manage_features_for', { name: selectedOrg.name }) || `Manage features for ${selectedOrg.name}`)
                : t('select_organization') || 'Select an Organization'
              }
            </CardTitle>
            <CardDescription>
              {selectedOrg 
                ? t('enable_disable_features_desc') || 'Enable or disable features for this organization.'
                : t('select_org_desc') || 'Please select an organization from the list to manage its features.'
              }
            </CardDescription>
          </CardHeader>
          <CardContent className="border-t pt-6">
            {selectedOrg ? (
              <FeatureManagement organizationId={selectedOrg.id} />
            ) : (
              <div className="flex flex-col items-center justify-center py-12 text-center text-muted-foreground">
                <Building2 className="h-12 w-12 mb-4 opacity-20" />
                <p>{t('no_org_selected_features') || 'No organization selected'}</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
