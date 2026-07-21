'use client';

import React, { useEffect, useState } from 'react';
import { Feature } from '@/types/organization';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { useToast } from '@/components/ui/use-toast';
import { Loader2, ArrowRight, ArrowLeft, Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { useI18n } from '@/lib/i18n-context';

interface FeatureManagementProps {
  organizationId: string;
}

export function FeatureManagement({ organizationId }: FeatureManagementProps) {
  const { t } = useI18n();
  const { toast } = useToast();
  const [allFeatures, setAllFeatures] = useState<Feature[]>([]);
  const [enabledKeys, setEnabledKeys] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');

  // Transfer list state
  const [selectedLeft, setSelectedLeft] = useState<string[]>([]);
  const [selectedRight, setSelectedRight] = useState<string[]>([]);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        const [allRes, orgRes] = await Promise.all([
          api.get('/features'),
          api.get(`/features/organization/${organizationId}`)
        ]);
        setAllFeatures(allRes.data.data.features);
        setEnabledKeys(orgRes.data.data.features.map((f: any) => f.key));
      } catch (error) {
        console.error('Failed to fetch features', error);
        toast({
          title: t('error'),
          description: 'Failed to load features',
          variant: 'destructive',
        });
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [organizationId, t, toast]);

  const availableFeatures = allFeatures.filter(f => !enabledKeys.includes(f.key));
  const activeFeatures = allFeatures.filter(f => enabledKeys.includes(f.key));

  const filteredAvailable = availableFeatures.filter(f =>
    f.name.toLowerCase().includes(search.toLowerCase()) ||
    f.key.toLowerCase().includes(search.toLowerCase())
  );

  const filteredActive = activeFeatures.filter(f =>
    f.name.toLowerCase().includes(search.toLowerCase()) ||
    f.key.toLowerCase().includes(search.toLowerCase())
  );

  const handleMoveRight = () => {
    setEnabledKeys([...enabledKeys, ...selectedLeft]);
    setSelectedLeft([]);
  };

  const handleMoveLeft = () => {
    setEnabledKeys(enabledKeys.filter(key => !selectedRight.includes(key)));
    setSelectedRight([]);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await api.post(`/features/organization/${organizationId}`, {
        featureKeys: enabledKeys
      });
      toast({
        title: t('success'),
        description: 'Features updated successfully',
      });
    } catch (error) {
      console.error('Failed to update features', error);
      toast({
        title: t('error'),
        description: 'Failed to update features',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center p-8">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle>{t('feature_management') || 'Feature Management'}</CardTitle>
        <CardDescription>
          {t('feature_management_desc') || 'Enable or disable features for this organization.'}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="relative">
          <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder={t('search_features') || 'Search features...'}
            className="pl-8"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] gap-4 items-center">
          {/* Left Side: Available Features */}
          <div className="border rounded-md h-[400px] flex flex-col overflow-hidden">
            <div className="bg-muted p-2 text-sm font-medium border-b">
              {t('available_features') || 'Available Features'} ({filteredAvailable.length})
            </div>
            <div className="flex-1 overflow-y-auto p-2 space-y-1">
              {filteredAvailable.map(feature => (
                <div
                  key={feature.key}
                  className="flex items-center space-x-2 p-2 hover:bg-accent rounded-sm cursor-pointer"
                  onClick={() => {
                    setSelectedLeft(prev =>
                      prev.includes(feature.key)
                        ? prev.filter(k => k !== feature.key)
                        : [...prev, feature.key]
                    );
                  }}
                >
                  <Checkbox
                    checked={selectedLeft.includes(feature.key)}
                    onCheckedChange={() => { }} // Handled by div onClick
                  />
                  <div className="flex-1">
                    <div className="text-sm font-medium">{feature.name}</div>
                    <div className="text-xs text-muted-foreground line-clamp-1">{feature.description}</div>
                  </div>
                </div>
              ))}
              {filteredAvailable.length === 0 && (
                <div className="text-center p-8 text-muted-foreground text-sm">
                  {search ? 'No matching features' : 'All features are enabled'}
                </div>
              )}
            </div>
          </div>

          {/* Middle: Action Buttons */}
          <div className="flex flex-row md:flex-col gap-2 justify-center">
            <Button
              variant="outline"
              size="icon"
              disabled={selectedLeft.length === 0}
              onClick={handleMoveRight}
              title="Enable Selected"
            >
              <ArrowRight className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              size="icon"
              disabled={selectedRight.length === 0}
              onClick={handleMoveLeft}
              title="Disable Selected"
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </div>

          {/* Right Side: Enabled Features */}
          <div className="border rounded-md h-[400px] flex flex-col overflow-hidden">
            <div className="bg-primary/10 p-2 text-sm font-medium border-b">
              {t('enabled_features') || 'Enabled Features'} ({filteredActive.length})
            </div>
            <div className="flex-1 overflow-y-auto p-2 space-y-1">
              {filteredActive.map(feature => (
                <div
                  key={feature.key}
                  className="flex items-center space-x-2 p-2 hover:bg-accent rounded-sm cursor-pointer"
                  onClick={() => {
                    setSelectedRight(prev =>
                      prev.includes(feature.key)
                        ? prev.filter(k => k !== feature.key)
                        : [...prev, feature.key]
                    );
                  }}
                >
                  <Checkbox
                    checked={selectedRight.includes(feature.key)}
                    onCheckedChange={() => { }} // Handled by div onClick
                  />
                  <div className="flex-1">
                    <div className="text-sm font-medium">{feature.name}</div>
                    <div className="text-xs text-muted-foreground line-clamp-1">{feature.description}</div>
                  </div>
                </div>
              ))}
              {filteredActive.length === 0 && (
                <div className="text-center p-8 text-muted-foreground text-sm">
                  {search ? 'No matching features' : 'No features enabled'}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="flex justify-end pt-4">
          <Button onClick={handleSave} disabled={saving}>
            {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {t('save_changes') || 'Save Changes'}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
