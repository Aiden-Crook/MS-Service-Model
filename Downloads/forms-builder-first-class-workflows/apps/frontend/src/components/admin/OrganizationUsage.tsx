'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n-context';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import { Loader2, FileText, Users, Send, GitBranch, RefreshCw } from 'lucide-react';

interface UsageStats {
  used: number;
  limit: number | null;
}

interface OrgUsageData {
  forms: UsageStats;
  submissions: UsageStats;
  users: UsageStats;
  workflows: UsageStats;
}

interface OrganizationUsageProps {
  organizationId: string;
}

export function OrganizationUsage({ organizationId }: OrganizationUsageProps) {
  const { t } = useI18n();
  const { toast } = useToast();
  const [usage, setUsage] = useState<OrgUsageData | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchUsage = useCallback(async () => {
    setLoading(true);
    try {
      const response = await api.get(`/organizations/${organizationId}/usage`);
      setUsage(response.data.data);
    } catch (err) {
      console.error('Failed to fetch organization usage:', err);
      setError(t('failed_to_load_usage'));
    } finally {
      setLoading(false);
    }
  }, [organizationId, t]);

  useEffect(() => {
    if (organizationId) {
      fetchUsage();
    }
  }, [organizationId, fetchUsage]);

  const handleSync = async () => {
    setSyncing(true);
    try {
      await api.post(`/organizations/${organizationId}/sync-usage`);
      toast({
        title: t('success') || 'Success',
        description: "Usage statistics synced successfully",
      });
      // Refresh the usage data without showing the main loading spinner
      const response = await api.get(`/organizations/${organizationId}/usage`);
      setUsage(response.data.data);
    } catch (err) {
      console.error('Failed to sync usage:', err);
      toast({
        title: t('error') || 'Error',
        description: "Failed to sync usage statistics",
        variant: "destructive",
      });
    } finally {
      setSyncing(false);
    }
  };

  if (loading && !usage) {
    return (
      <div className="flex justify-center p-4">
        <Loader2 className="h-6 w-6 animate-spin text-gray-400" />
      </div>
    );
  }

  if (error) {
    return <div className="text-red-500 p-4">{error}</div>;
  }

  if (!usage) return null;

  const renderUsageCard = (
    title: string, 
    icon: React.ReactNode, 
    stats: UsageStats
  ) => {
    const percentage = stats.limit && stats.limit > 0 
      ? Math.min(100, (stats.used / stats.limit) * 100) 
      : 0;
    
    let colorClass = "bg-green-500";
    if (percentage > 90) colorClass = "bg-red-500";
    else if (percentage > 75) colorClass = "bg-yellow-500";

    return (
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">
            {title}
          </CardTitle>
          {icon}
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">
            {stats.used} <span className="text-sm font-normal text-muted-foreground">/ {stats.limit === null ? '∞' : stats.limit}</span>
          </div>
          {stats.limit !== null && (
            <div className="mt-2 h-2 w-full bg-secondary rounded-full overflow-hidden">
              <div 
                className={`h-full ${colorClass} transition-all duration-500 ease-in-out`} 
                style={{ width: `${percentage}%` }} 
              />
            </div>
          )}
          <p className="text-xs text-muted-foreground mt-1">
            {stats.limit !== null 
              ? `${percentage.toFixed(1)}% ${t('used')}` 
              : t('unlimited')}
          </p>
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="space-y-4 mb-6">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-medium text-gray-700">{t('usage_statistics') || 'Usage Statistics'}</h3>
        <Button 
          variant="outline" 
          size="sm" 
          onClick={handleSync} 
          disabled={syncing || loading}
        >
          <RefreshCw className={`h-4 w-4 mr-2 ${syncing ? 'animate-spin' : ''}`} />
          {t('sync_usage') || 'Sync Usage'}
        </Button>
      </div>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {renderUsageCard(t('forms'), <FileText className="h-4 w-4 text-muted-foreground" />, usage.forms)}
        {renderUsageCard(t('submissions'), <Send className="h-4 w-4 text-muted-foreground" />, usage.submissions)}
        {renderUsageCard(t('users'), <Users className="h-4 w-4 text-muted-foreground" />, usage.users)}
        {renderUsageCard(t('workflows'), <GitBranch className="h-4 w-4 text-muted-foreground" />, usage.workflows)}
      </div>
    </div>
  );
}
