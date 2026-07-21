import { useState, useEffect, useCallback } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { Feature } from '@/types/organization';

/**
 * Hook to manage and check feature flags for the current organization.
 */
export function useFeatures() {
  const { user, tenant, organization } = useAuth();
  const [features, setFeatures] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const organizationId = user?.organizationId;

  const fetchFeatures = useCallback(async () => {
    if (!organizationId) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      console.log('Fetching features for org:', organizationId);
      const response = await api.get(`/features/organization/${organizationId}`);
      console.log('Features API response:', response.data);

      // Handle standardized API response format { status, data: { features: [] } }
      const featureList: Feature[] = response.data?.data?.features || [];

      const featureMap = featureList.reduce((acc: Record<string, boolean>, f: Feature) => {
        acc[f.key] = f.isEnabled ?? false;
        return acc;
      }, {});

      console.log('Parsed features map:', featureMap);
      setFeatures(featureMap);
      setError(null);
    } catch (err) {
      console.error('Failed to fetch features:', err);
      setError(err instanceof Error ? err : new Error('Failed to fetch features'));
    } finally {
      setLoading(false);
    }
  }, [organizationId]);

  useEffect(() => {
    fetchFeatures();
  }, [fetchFeatures]);

  /**
   * Checks if a feature is enabled for the current organization.
   * @param featureKey The unique key of the feature
   */
  const isEnabled = useCallback((featureKey: string): boolean => {
    // 1. Check Tenant level JSON (override)
    if (tenant?.features && typeof tenant.features[featureKey] === 'boolean') {
      return tenant.features[featureKey];
    }

    // 2. Check Organization level JSON (legacy)
    if (organization?.features && typeof organization.features[featureKey] === 'boolean') {
      return organization.features[featureKey];
    }

    // 3. Check Structured Organization Features (from this hook's state)
    if (features[featureKey] !== undefined) {
      return features[featureKey];
    }

    // 4. Check Structured Organization Features (from auth context as backup)
    if (organization?.enabledFeatures && Array.isArray(organization.enabledFeatures)) {
      const found = organization.enabledFeatures.find(f => f.key === featureKey);
      if (found) {
        return found.isEnabled !== false; // Default to true if in enabledFeatures list
      }
    }

    // Default to false for specific sensitive features if not explicitly enabled
    const restrictedFeatures = ['standaloneWorkflows', 'aiGeneration', 'advancedAnalytics', 'plugins'];
    if (restrictedFeatures.includes(featureKey)) {
      return false;
    }

    // Fallback for essential features: if API failed or features map is incomplete,
    // we default these to TRUE to avoid UI regression, because they should be enabled for standard plans.
    // If they were explicitly disabled in step 3, they would have been caught there.
    const essentialFeatures = ['approvals', 'data-sources', 'workflow-integrations', 'forms'];
    if (essentialFeatures.includes(featureKey)) {
      console.warn(`Feature ${featureKey} not found in map, defaulting to true.`);
      return true;
    }

    // Default to false for unknown features to be safe, unless it's a known core feature
    // In this system, we want to respect the management UI.
    return false;
  }, [features, tenant, organization]);

  /**
   * Logs usage of a specific feature.
   * @param featureKey The unique key of the feature
   * @param action Optional action performed (e.g., 'click', 'generate')
   * @param metadata Optional additional context
   */
  const logUsage = async (featureKey: string, action?: string, metadata?: Record<string, any>) => {
    try {
      await api.post('/features/log-usage', {
        featureKey,
        action,
        metadata,
        organizationId: organization?.id,
        userId: user?.id,
      });
    } catch (err) {
      console.error('Failed to log feature usage:', err);
    }
  };

  return {
    isEnabled,
    logUsage,
    loading,
    error,
    refreshFeatures: fetchFeatures,
  };
}
