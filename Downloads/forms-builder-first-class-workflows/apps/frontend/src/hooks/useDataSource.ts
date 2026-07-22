import { useState, useMemo, useEffect, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { DataSourceConfig, FieldOption } from '@/types/form-builder';
import { integrationService } from '@/services/integration.service';
import { dataSourceService } from '@/services/data-source.service';
import { useToast } from '@/components/ui/use-toast';
import { substituteVariables, extractVariables } from '@/utils/form-utils';
import { useDebug } from '@/components/form-builder/DebugContext';

interface UseDataSourceResult {
  options: FieldOption[];
  data: any[];
  loading: boolean;
  error: string | null;
  search: (query: string) => void;
  refetch: () => Promise<any>;
}

// Helper for deep comparison memoization
function useDeepCompareMemoize<T>(value: T): T {
  const ref = useRef<T>(value);
  const signalRef = useRef<number>(0);

  // We use JSON.stringify for deep comparison as the objects are expected to be small configs
  // This avoids adding large dependencies like lodash.isEqual
  const valueJson = JSON.stringify(value);
  const refJson = JSON.stringify(ref.current);

  if (valueJson !== refJson) {
    ref.current = value;
    signalRef.current += 1;
  }

  // Return the stable reference
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => ref.current, [signalRef.current]);
}

import { useFormAccess } from '@/contexts/FormAccessContext';

const EMPTY_ARRAY: any[] = [];

export function useDataSource(
  config: DataSourceConfig | undefined,
  staticOptions: FieldOption[] = [],
  formData: Record<string, any> = {}
): UseDataSourceResult {
  const { toast } = useToast();
  const { addLog, isEnabled } = useDebug();
  const { formId, versionId, password } = useFormAccess();
  const [searchQuery, setSearchQuery] = useState('');

  // Create a stable config object to prevent unnecessary re-runs
  const stableConfig = useDeepCompareMemoize(config);
  const stableStaticOptions = useDeepCompareMemoize(staticOptions);

  // Calculate relevant form data to avoid unnecessary re-fetches
  const relevantFormData = useMemo(() => {
    if (!stableConfig || stableConfig.type === 'static') return {};
    
    const vars = new Set<string>();
    
    // Helper to add variables from text
    const addVars = (text: string | undefined) => {
      if (!text) return;
      extractVariables(text).forEach(v => vars.add(v));
    };

    addVars(stableConfig.endpoint);
    addVars(stableConfig.query);
    addVars(stableConfig.body);
    
    if (stableConfig.filters && Array.isArray(stableConfig.filters)) {
      stableConfig.filters.forEach((f: any) => {
        if (typeof f.value === 'string') addVars(f.value);
      });
    }

    const data: Record<string, any> = {};
    vars.forEach(key => {
      data[key] = formData[key];
    });
    
    return data;
  }, [stableConfig, formData]);

  // Use deep comparison for relevantFormData as well to ensure queryKey stability
  const stableRelevantFormData = useDeepCompareMemoize(relevantFormData);

  const queryKey = useMemo(() => {
    // Create a stable key based on config content and relevant form data
    // We include staticOptions only if type is static or undefined
    // We rely on the stable references we created
    return ['dataSource', stableConfig, stableConfig?.type === 'static' ? stableStaticOptions : null, stableRelevantFormData];
  }, [stableConfig, stableStaticOptions, stableRelevantFormData]);

  const { data: queryResult, isLoading, error, refetch } = useQuery({
    queryKey,
    queryFn: async () => {
      // If no config or static type, return static options immediately
      // Note: useQuery will still run this async, but it's fast.
      if (!stableConfig || stableConfig.type === 'static') {
        return { options: stableStaticOptions, raw: stableStaticOptions };
      }

      // Prepare config with variable substitution
      const processedConfig = { ...stableConfig };

      // Substitute variables in endpoint
      if (processedConfig.endpoint) {
        processedConfig.endpoint = substituteVariables(processedConfig.endpoint, formData);
      }

      // Substitute variables in query
      if (processedConfig.query) {
        processedConfig.query = substituteVariables(processedConfig.query, formData);
      }

      // Substitute variables in body
      if (processedConfig.body) {
         processedConfig.body = substituteVariables(processedConfig.body, formData);
      }

      // Substitute variables in filters
      if (processedConfig.filters && Array.isArray(processedConfig.filters)) {
        processedConfig.filters = processedConfig.filters.map((filter: any) => ({
          ...filter,
          value: typeof filter.value === 'string' ? substituteVariables(filter.value, formData) : filter.value
        }));
      }

      if (isEnabled) {
        addLog('data-source', `Fetch: ${stableConfig.type || 'unknown'}`, 'Starting data fetch', { config: processedConfig });
      }

      // Helper to map items using config
      const mapItem = (item: any) => {
        // 1. Try config.mapping (preferred from DataSourceBinding)
        if (stableConfig.mapping) {
          const labelKey = stableConfig.mapping.label;
          const valueKey = stableConfig.mapping.value;
          
          if (labelKey && valueKey) {
             const label = item[labelKey];
             const value = item[valueKey];
             
             // Only return if we found the values, otherwise fall through to auto-detect
             // This allows for partial mapping or fallback
             if (label !== undefined && value !== undefined) {
               return { label: String(label), value: String(value) };
             }
          }
        }

        // 2. Try legacy keys (labelKey, valueKey)
        if (stableConfig.labelKey || stableConfig.valueKey) {
           const label = stableConfig.labelKey ? item[stableConfig.labelKey] : (item.label || item.name || Object.values(item)[0]);
           const value = stableConfig.valueKey ? item[stableConfig.valueKey] : (item.value || item.id || Object.values(item)[0]);
           return { label: String(label), value: String(value) };
        }

        // 3. Auto-detect
        if (item && typeof item === 'object') {
           if ('label' in item && 'value' in item) {
              return { label: String(item.label), value: String(item.value) };
           }
           
           const label = item.label || item.name || item.title || Object.values(item)[0];
           const value = item.value || item.id || item.key || item.uuid || Object.values(item)[0];
           return { label: String(label), value: String(value) };
        }

        // 4. Primitive
        return { label: String(item), value: String(item) };
      };

      try {
        let rawData: any[] = [];

        if (stableConfig.type === 'global' || (!stableConfig.type && stableConfig.dataSourceId)) {
          if (!stableConfig.dataSourceId) return { options: [], raw: [] };
          
          // Verify if data source exists to avoid 500 errors for imported schemas
          // Only check if we are in builder mode (no formId)
          if (!formId) {
            try {
               // Pass skipAuthRedirect to prevent redirection on public forms if this runs unexpectedly
               const allSources = await dataSourceService.getAll(false, { skipAuthRedirect: true });
               const exists = allSources.find(ds => ds.id === stableConfig.dataSourceId);
               if (!exists) {
                   console.warn(`Data source ${stableConfig.dataSourceId} not found. Skipping fetch.`);
                   return { options: [], raw: [] };
               }
            } catch (e) {
               // If getAll fails (e.g. 401), we ignore it and proceed to execute
               // This is important because in public forms, getAll will fail, but execute might succeed with public access
               console.warn("Failed to check data source existence (likely public form)", e);
            }
          }

          const data = await dataSourceService.execute(stableConfig.dataSourceId, {
             filters: processedConfig.filters,
             distinct: processedConfig.distinct,
             limit: processedConfig.limit,
             objectName: stableConfig.objectName,
             tableName: stableConfig.tableName,
             ...(processedConfig.query ? { query: processedConfig.query } : {}),
             _formId: formId,
             _versionId: versionId,
             _password: password
          }, { skipAuthRedirect: true });
          
          if (!Array.isArray(data)) {
            throw new Error('Global data source response is not an array');
          }
          rawData = data;
        } else if (stableConfig.type === 'csv' || stableConfig.type === 'database') {
          if (!stableConfig.connectionId) return { options: [], raw: [] };
          
          // Use integrationService directly but pass config for backend filtering
          const params: any = {
             query: processedConfig.query,
             _formId: formId,
             _versionId: versionId,
             _password: password
          };

          if (processedConfig.filters) params.filters = processedConfig.filters;
          if (processedConfig.distinct) params.distinct = processedConfig.distinct;
          if (processedConfig.limit) params.limit = processedConfig.limit;

          const data = await integrationService.fetchData(stableConfig.connectionId, params, { skipAuthRedirect: true });
          
          if (!Array.isArray(data)) {
            throw new Error('Response data is not an array');
          }
          rawData = data;
        } else if (stableConfig.type === 'api' && processedConfig.endpoint) {
          const method = stableConfig.method || 'GET';
          const headers = stableConfig.headers ? JSON.parse(stableConfig.headers) : {};
          
          const response = await fetch(processedConfig.endpoint, {
            method,
            headers: {
              'Content-Type': 'application/json',
              ...headers
            },
            body: method === 'POST' && processedConfig.body ? processedConfig.body : undefined
          });

          if (!response.ok) {
            throw new Error(`API Error: ${response.statusText}`);
          }

          const data = await response.json();
          
          let arrayData = data;
          if (stableConfig.responseKey) {
            const keys = stableConfig.responseKey.split('.');
            for (const key of keys) {
              if (arrayData && typeof arrayData === 'object') {
                arrayData = arrayData[key];
              } else {
                break;
              }
            }
          }

          if (!Array.isArray(arrayData)) {
            throw new Error('Response data is not an array');
          }
          rawData = arrayData;
        }

        const mapped = rawData.map(mapItem);
        if (isEnabled) addLog('data-source', `Fetch: ${stableConfig.type || 'unknown'}`, 'Success', { count: mapped.length, data: mapped });
        
        return { options: mapped, raw: rawData };

      } catch (err) {
        if (isEnabled) {
           addLog('data-source', `Fetch: ${stableConfig.type || 'unknown'}`, 'Error', { error: (err as Error).message });
        }
        throw err;
      }
    },
    staleTime: 1000 * 60 * 5, // 5 minutes cache
    retry: 1,
    enabled: true 
  });

  // Effect for error toast
  const lastErrorRef = useRef<string | null>(null);
  useEffect(() => {
    if (error) {
      const message = (error as any).response?.data?.message || (error as Error).message || 'Failed to fetch data';
      
      // Only show toast if error message changed to prevent loops
      if (message !== lastErrorRef.current) {
        lastErrorRef.current = message;
        console.error('Data Source Fetch Error:', error);
        toast({
          variant: "destructive",
          title: "Data Source Error",
          description: message,
        });
      }
    } else {
      lastErrorRef.current = null;
    }
  }, [error, toast]);

  const rawOptions = queryResult?.options || stableStaticOptions || EMPTY_ARRAY;
  const rawData = queryResult?.raw || EMPTY_ARRAY;

  const options = useMemo(() => {
    if (!searchQuery) return rawOptions;
    return rawOptions.filter(o => o.label.toLowerCase().includes(searchQuery.toLowerCase()));
  }, [rawOptions, searchQuery]);

  return useMemo(() => ({
    options,
    data: rawData,
    loading: isLoading,
    error: error ? (error as Error).message : null,
    search: setSearchQuery,
    refetch
  }), [options, rawData, isLoading, error, refetch]);
}
