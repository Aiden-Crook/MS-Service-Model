import React, { useEffect, useState } from 'react';
import { FormField } from '@/types/form-builder';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useI18n } from '@/lib/i18n-context';
import { integrationService, Integration } from '@/services/integration.service';
import { dataSourceService, DataSource } from '@/services/data-source.service';
import { Loader2 } from 'lucide-react';

interface DataSourceSettingsProps {
  field: FormField;
  onChange: (updates: Partial<FormField>) => void;
}

export const DataSourceSettings: React.FC<DataSourceSettingsProps> = ({
  field,
  onChange
}) => {
  const { t } = useI18n();
  const [integrations, setIntegrations] = useState<Integration[]>([]);
  const [dataSources, setDataSources] = useState<DataSource[]>([]);
  const [loadingIntegrations, setLoadingIntegrations] = useState(false);
  const [loadingDataSources, setLoadingDataSources] = useState(false);
  
  const dataSource = field.properties.dataSource || { type: 'static', displayMode: 'dropdown' };

  useEffect(() => {
    const loadIntegrations = async () => {
      setLoadingIntegrations(true);
      try {
        const data = await integrationService.getIntegrations();
        setIntegrations(data);
      } catch (error) {
        console.error('Failed to load integrations', error);
      } finally {
        setLoadingIntegrations(false);
      }
    };
    loadIntegrations();
  }, []);

  useEffect(() => {
    if (dataSource.type === 'global') {
      const loadDataSources = async () => {
        setLoadingDataSources(true);
        try {
          const data = await dataSourceService.getAll();
          setDataSources(data);
        } catch (error) {
          console.error('Failed to load data sources', error);
        } finally {
          setLoadingDataSources(false);
        }
      };
      loadDataSources();
    }
  }, [dataSource.type]);

  const updateDataSource = (updates: any) => {
    onChange({
      properties: {
        ...field.properties,
        dataSource: {
          ...dataSource,
          ...updates
        }
      }
    });
  };

  const getFilteredIntegrations = () => {
    if (dataSource.type === 'csv') {
      return integrations.filter(i => i.type === 'csv');
    }
    if (dataSource.type === 'database') {
      return integrations.filter(i => ['postgres', 'mysql', 'mssql'].includes(i.type));
    }
    return [];
  };

  const filteredIntegrations = getFilteredIntegrations();

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label>{t('data_source_type')}</Label>
        <Select 
          value={dataSource.type} 
          onValueChange={(val: any) => updateDataSource({ type: val })}
        >
          <SelectTrigger>
            <SelectValue placeholder={t('select_type_placeholder')} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="static">{t('source_static')}</SelectItem>
            <SelectItem value="global">Global Form Data Source</SelectItem>
            <SelectItem value="csv">{t('source_csv')}</SelectItem>
            <SelectItem value="supabase">Supabase</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <Label>{t('display_mode')}</Label>
        <Select 
          value={dataSource.displayMode} 
          onValueChange={(val: any) => updateDataSource({ displayMode: val })}
        >
          <SelectTrigger>
            <SelectValue placeholder={t('select_mode_placeholder')} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="dropdown">{t('mode_dropdown')}</SelectItem>
            <SelectItem value="radio">{t('mode_radio')}</SelectItem>
            <SelectItem value="checkbox">{t('mode_checkbox')}</SelectItem>
            <SelectItem value="listbox">{t('mode_listbox')}</SelectItem>
            <SelectItem value="autocomplete">{t('mode_autocomplete')}</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {(dataSource.type === 'global') && (
        <div className="space-y-4 pt-4 border-t border-gray-200">
           <div className="space-y-2">
            <Label>Select Form Data Source</Label>
            {loadingDataSources ? (
              <div className="flex items-center text-sm text-gray-500">
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                {t('loading') || 'Loading...'}
              </div>
            ) : (
              <Select 
                value={dataSource.dataSourceId || ''} 
                onValueChange={(val) => updateDataSource({ dataSourceId: val })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Choose a form data source..." />
                </SelectTrigger>
                <SelectContent>
                  {dataSources.map(ds => (
                    <SelectItem key={ds.id} value={ds.id}>
                      {ds.name}
                    </SelectItem>
                  ))}
                  {dataSources.length === 0 && (
                    <div className="p-2 text-sm text-gray-500 text-center">
                      No global form data sources found
                    </div>
                  )}
                </SelectContent>
              </Select>
            )}
            {dataSources.length === 0 && !loadingDataSources && (
              <p className="text-xs text-yellow-600 mt-1">
                Please create a form data source in Form Data Sources settings first.
              </p>
            )}
          </div>
          
          {dataSource.dataSourceId && (
            <div className="text-sm text-gray-500 bg-gray-50 p-3 rounded border">
              <p>Using global form data source configuration.</p>
            </div>
          )}
        </div>
      )}

      {(dataSource.type === 'database' || dataSource.type === 'csv') && (
        <div className="space-y-4 pt-4 border-t border-gray-200">
           <div className="space-y-2">
            <Label>{t('select_integration') || 'Select Integration'}</Label>
            {loadingIntegrations ? (
              <div className="flex items-center text-sm text-gray-500">
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                {t('loading') || 'Loading...'}
              </div>
            ) : (
              <Select 
                value={dataSource.connectionId || ''} 
                onValueChange={(val) => updateDataSource({ connectionId: val })}
              >
                <SelectTrigger>
                  <SelectValue placeholder={t('select_integration_placeholder') || 'Choose an integration...'} />
                </SelectTrigger>
                <SelectContent>
                  {filteredIntegrations.map(integration => (
                    <SelectItem key={integration.id} value={integration.id}>
                      {integration.name}
                    </SelectItem>
                  ))}
                  {filteredIntegrations.length === 0 && (
                    <div className="p-2 text-sm text-gray-500 text-center">
                      {t('no_integrations_found') || 'No integrations found'}
                    </div>
                  )}
                </SelectContent>
              </Select>
            )}
            {filteredIntegrations.length === 0 && !loadingIntegrations && (
              <p className="text-xs text-yellow-600 mt-1">
                {t('create_integration_hint') || 'Please create an integration in settings first.'}
              </p>
            )}
          </div>
        </div>
      )}

      {dataSource.type === 'database' && dataSource.connectionId && (
        <div className="space-y-4 pt-4 border-t border-gray-200">
           <div className="space-y-2">
             <Label>{t('query_or_table') || 'Query or Table'}</Label>
             <Input 
               value={dataSource.query || ''}
               onChange={(e) => updateDataSource({ query: e.target.value })}
               placeholder="SELECT * FROM users"
             />
             <p className="text-xs text-gray-500">Enter a SQL query or table name</p>
           </div>
        </div>
      )}
      
      {dataSource.type === 'csv' && dataSource.connectionId && (
        <div className="space-y-4 pt-4 border-t border-gray-200">
           <div className="space-y-2">
             <Label>{t('csv_options') || 'CSV Options'}</Label>
             <p className="text-xs text-gray-500">
               {t('csv_integration_selected') || 'Using configured CSV integration settings.'}
             </p>
           </div>
        </div>
      )}

      {(dataSource.type === 'database' || dataSource.type === 'csv') && dataSource.connectionId && (
          <div className="grid grid-cols-2 gap-4 pt-4 border-t border-gray-200">
            <div className="space-y-2">
              <Label>{t('label_key') || 'Label Column'}</Label>
              <Input 
                value={dataSource.labelKey || ''} 
                onChange={(e) => updateDataSource({ labelKey: e.target.value })}
                placeholder="e.g. name"
              />
            </div>
            <div className="space-y-2">
              <Label>{t('value_key') || 'Value Column'}</Label>
              <Input 
                value={dataSource.valueKey || ''} 
                onChange={(e) => updateDataSource({ valueKey: e.target.value })}
                placeholder="e.g. id"
              />
            </div>
          </div>
      )}

      {dataSource.type === 'api' && (
        <div className="space-y-4 pt-4 border-t border-gray-200">
          <div className="space-y-2">
            <Label>API Endpoint URL</Label>
            <Input 
              value={dataSource.endpoint || ''} 
              onChange={(e) => updateDataSource({ endpoint: e.target.value })}
              placeholder="https://api.example.com/data"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Method</Label>
              <Select 
                value={dataSource.method || 'GET'} 
                onValueChange={(val: any) => updateDataSource({ method: val })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="GET">GET</SelectItem>
                  <SelectItem value="POST">POST</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Response Array Key</Label>
              <Input 
                value={dataSource.responseKey || ''} 
                onChange={(e) => updateDataSource({ responseKey: e.target.value })}
                placeholder="e.g. data.items"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Label Key</Label>
              <Input 
                value={dataSource.labelKey || ''} 
                onChange={(e) => updateDataSource({ labelKey: e.target.value })}
                placeholder="e.g. name"
              />
            </div>
            <div className="space-y-2">
              <Label>Value Key</Label>
              <Input 
                value={dataSource.valueKey || ''} 
                onChange={(e) => updateDataSource({ valueKey: e.target.value })}
                placeholder="e.g. id"
              />
            </div>
          </div>
          
          <div className="space-y-2">
            <Label>Headers (JSON)</Label>
            <Input 
              value={dataSource.headers || ''} 
              onChange={(e) => updateDataSource({ headers: e.target.value })}
              placeholder='{"Authorization": "Bearer..."}'
            />
          </div>
        </div>
      )}
      
      {dataSource.type === 'supabase' && (
        <div className="space-y-4 pt-4 border-t border-gray-200">
          <div className="space-y-2">
            <Label>Mode</Label>
            <Select 
              value={dataSource.mode || 'table'} 
              onValueChange={(val: any) => updateDataSource({ mode: val })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="table">{t('source_supabase_table')}</SelectItem>
                <SelectItem value="rpc">{t('source_supabase_rpc')}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>{t('supabase_host')}</Label>
            <Input 
              value={dataSource.host || ''} 
              onChange={(e) => updateDataSource({ host: e.target.value })}
              placeholder="https://xyz.supabase.co"
            />
          </div>

          <div className="space-y-2">
            <Label>{t('supabase_service_role')}</Label>
            <Input 
              type="password"
              value={dataSource.serviceRoleSecret || ''} 
              onChange={(e) => updateDataSource({ serviceRoleSecret: e.target.value })}
              placeholder="Service Role Secret"
            />
          </div>

          {dataSource.mode === 'rpc' ? (
            <div className="space-y-2">
              <Label>{t('supabase_rpc_name')}</Label>
              <Input 
                value={dataSource.rpcName || ''} 
                onChange={(e) => updateDataSource({ rpcName: e.target.value })}
                placeholder="function_name"
              />
            </div>
          ) : (
            <div className="space-y-2">
              <Label>{t('supabase_table')}</Label>
              <Input 
                value={dataSource.table || ''} 
                onChange={(e) => updateDataSource({ table: e.target.value })}
                placeholder="table_name"
              />
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>{t('label_key')}</Label>
              <Input 
                value={dataSource.labelKey || ''} 
                onChange={(e) => updateDataSource({ labelKey: e.target.value })}
                placeholder="e.g. name"
              />
            </div>
            <div className="space-y-2">
              <Label>{t('value_key')}</Label>
              <Input 
                value={dataSource.valueKey || ''} 
                onChange={(e) => updateDataSource({ valueKey: e.target.value })}
                placeholder="e.g. id"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>{t('supabase_select')}</Label>
            <Input 
              value={dataSource.select || '*'} 
              onChange={(e) => updateDataSource({ select: e.target.value })}
              placeholder="*"
            />
          </div>

          <div className="space-y-2">
            <Label>{t('supabase_match')}</Label>
            <Input 
              value={dataSource.filter || ''} 
              onChange={(e) => updateDataSource({ filter: e.target.value })}
              placeholder="e.g. status=eq.active"
            />
            <p className="text-[10px] text-muted-foreground">PostgREST syntax (e.g. <code>id=eq.123</code>)</p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>{t('supabase_limit')}</Label>
              <Input 
                type="number"
                value={dataSource.limit || ''} 
                onChange={(e) => updateDataSource({ limit: parseInt(e.target.value) || undefined })}
                placeholder="100"
              />
            </div>
            <div className="space-y-2">
              <Label>{t('supabase_order')}</Label>
              <Input 
                value={dataSource.order || ''} 
                onChange={(e) => updateDataSource({ order: e.target.value })}
                placeholder="e.g. created_at.desc"
              />
            </div>
          </div>
        </div>
      )}
      
      {/* Additional settings can be added here */}
    </div>
  );
};
