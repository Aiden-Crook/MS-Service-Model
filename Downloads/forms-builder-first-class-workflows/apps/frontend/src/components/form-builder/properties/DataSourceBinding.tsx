import React, { useEffect, useState } from 'react';
import { useI18n } from '@/lib/i18n-context';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { dataSourceService, DataSource } from '@/services/data-source.service';
import { Loader2, Play, Plus, Trash } from 'lucide-react';
import { DataSourceConfig, DataSourceFilter } from '@/types/form-builder';

import { InputWithVariables } from '../InputWithVariables';

interface DataSourceBindingProps {
  config?: DataSourceConfig;
  onChange: (config: DataSourceConfig) => void;
  showMapping?: boolean; // Whether to show label/value mapping fields
  variables?: any[];
  onFieldsChange?: (fields: any[]) => void;
}

export function DataSourceBinding({ config, onChange, showMapping = false, variables, onFieldsChange }: DataSourceBindingProps) {
  const { t } = useI18n();
  const [dataSources, setDataSources] = useState<DataSource[]>([]);
  const [loading, setLoading] = useState(false);
  const [dynamicFields, setDynamicFields] = useState<any[]>([]);
  const [testingConnection, setTestingConnection] = useState(false);

  useEffect(() => {
    loadDataSources();
  }, []);

  const loadDataSources = async () => {
    setLoading(true);
    try {
      const data = await dataSourceService.getAll();
      setDataSources(data);
    } catch (error) {
      console.error('Failed to load data sources', error);
    } finally {
      setLoading(false);
    }
  };

  const selectedDataSource = dataSources.find(ds => ds.id === config?.dataSourceId);
  const dataSourceType = selectedDataSource?.config?.type;
  
  // Get available entities from the data source schema
  const entities = selectedDataSource?.entities || [];
  
  // Get fields for the currently selected entity OR dynamically fetched fields
  const currentEntity = entities.find((e: any) => e.name === config?.objectName);
  const availableFields = dynamicFields.length > 0 ? dynamicFields : (currentEntity?.fields || []);

  useEffect(() => {
    if (onFieldsChange) {
      onFieldsChange(availableFields);
    }
  }, [JSON.stringify(availableFields), onFieldsChange]);

  const updateConfig = (updates: Partial<DataSourceConfig>) => {
    onChange({ ...config, ...updates });
  };

  const handleFetchFields = async () => {
    if (!config?.dataSourceId) return;
    
    setTestingConnection(true);
    setDynamicFields([]);
    
    try {
      // Execute the query/endpoint to get sample data
      const params: any = {};
      
      if (config.mode === 'query') {
        params.query = config.query;
      } else if (config.mode === 'table' || config.mode === 'file') {
        params.objectName = config.objectName;
        params.tableName = config.tableName;
      } else if (config.mode === 'api_endpoint') {
        params.query = config.endpoint;
      } else if (config.mode === 'rpc') {
        params.rpcName = config.rpcName;
      }
        
      const data = await dataSourceService.execute(config.dataSourceId, params);
      
      if (data && data.length > 0) {
        const firstRow = data[0];
        const fields = Object.keys(firstRow).map(key => ({
          name: key,
          label: key,
          type: typeof firstRow[key]
        }));
        setDynamicFields(fields);
        
        // Auto-select smart defaults
        const labelField = fields.find(f => ['name', 'title', 'label', 'email'].includes(f.name.toLowerCase()))?.name || fields.find(f => f.type === 'string')?.name || fields[0].name;
        const valueField = fields.find(f => ['id', 'uuid', 'key', 'code'].includes(f.name.toLowerCase()))?.name || fields[0].name;
        
        onChange({
             ...config,
             mapping: {
               label: labelField,
               value: valueField
             }
        });
      }
    } catch (error) {
      console.error('Failed to fetch fields', error);
    } finally {
      setTestingConnection(false);
    }
  };

  const updateMapping = (key: string, value: any) => {
    onChange({
      ...config,
      mapping: {
        ...(config?.mapping || {}),
        [key]: value
      }
    });
  };

  const addAdditionalMapping = () => {
    const currentMappings = config?.mapping?.additionalMappings || [];
    onChange({
      ...config,
      mapping: {
        ...(config?.mapping || {}),
        additionalMappings: [...currentMappings, { source: '' }]
      }
    });
  };

  const updateAdditionalMapping = (index: number, updates: { source?: string }) => {
    const currentMappings = [...(config?.mapping?.additionalMappings || [])];
    currentMappings[index] = { ...currentMappings[index], ...updates };
    onChange({
      ...config,
      mapping: {
        ...(config?.mapping || {}),
        additionalMappings: currentMappings
      }
    });
  };

  const removeAdditionalMapping = (index: number) => {
    const currentMappings = [...(config?.mapping?.additionalMappings || [])];
    currentMappings.splice(index, 1);
    onChange({
      ...config,
      mapping: {
        ...(config?.mapping || {}),
        additionalMappings: currentMappings
      }
    });
  };

  // Auto-select defaults when entity changes
  const handleEntityChange = (entityName: string, currentConfig: DataSourceConfig = config!) => {
    const entity = entities.find((e: any) => e.name === entityName);
    
    let updates: Partial<DataSourceConfig> = { objectName: entityName };

    if (entity && entity.fields?.length > 0) {
       // Try to find smart defaults
       const labelField = entity.fields.find((f: any) => ['name', 'title', 'label', 'email', 'fullname'].includes(f.name.toLowerCase()))?.name || entity.fields.find((f: any) => f.type === 'string')?.name || entity.fields[0].name;
       const valueField = entity.fields.find((f: any) => ['id', 'uuid', 'key', 'code'].includes(f.name.toLowerCase()))?.name || entity.fields[0].name;
       
       updates.mapping = {
         label: labelField,
         value: valueField
       };
    }
    
    onChange({ ...currentConfig, ...updates });
  };

  const handleModeChange = (newMode: string) => {
    const newConfig = { ...config, mode: newMode as any };
    
    // Auto-select first entity if available for table/file modes
    if ((newMode === 'table' || newMode === 'file') && entities.length > 0) {
      // If only one entity (common for files), select it automatically
      if (entities.length === 1) {
         handleEntityChange(entities[0].name, newConfig);
         return;
      }
    }
    
    onChange(newConfig);
  };

  const addFilter = () => {
    const newFilter: DataSourceFilter = {
      id: `filter-${Date.now()}`,
      field: availableFields[0]?.name || '',
      operator: 'equals',
      value: ''
    };
    onChange({
      ...config,
      filters: [...(config?.filters || []), newFilter]
    });
  };

  const removeFilter = (index: number) => {
    const newFilters = [...(config?.filters || [])];
    newFilters.splice(index, 1);
    onChange({
      ...config,
      filters: newFilters
    });
  };

  const updateFilter = (index: number, updates: Partial<DataSourceFilter>) => {
    const newFilters = [...(config?.filters || [])];
    newFilters[index] = { ...newFilters[index], ...updates };
    onChange({
      ...config,
      filters: newFilters
    });
  };

  return (
    <div className="space-y-4 p-4 border rounded-md bg-gray-50/50">
      <h4 className="text-sm font-semibold flex items-center gap-2">
        {loading && <Loader2 className="h-3 w-3 animate-spin" />}
        Form Data Source Binding
      </h4>

      {/* Step 1: Select Data Source */}
      <div className="space-y-2">
        <Label>Form Data Source</Label>
        <Select 
          value={config?.dataSourceId || ''} 
          onValueChange={(val) => updateConfig({ dataSourceId: val, type: 'global', mode: undefined })}
        >
          <SelectTrigger>
            <SelectValue placeholder="Select Form Data Source" />
          </SelectTrigger>
          <SelectContent>
            {dataSources.map(ds => (
              <SelectItem key={ds.id} value={ds.id}>{ds.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {selectedDataSource && (
        <>
          {/* Step 2: Pick Mode */}
          <div className="space-y-2">
            <Label>Mode</Label>
            <Select 
              value={config?.mode || ''} 
              onValueChange={handleModeChange}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select Mode" />
              </SelectTrigger>
              <SelectContent>
                {dataSourceType === 'database' && (
                  <>
                    <SelectItem value="table">{t('source_database')}</SelectItem>
                    <SelectItem value="query">{t('database_query')}</SelectItem>
                    <SelectItem value="stored_procedure">Stored Procedure</SelectItem>
                  </>
                )}
                {dataSourceType === 'api' && (
                  <SelectItem value="api_endpoint">{t('api_endpoint')}</SelectItem>
                )}
                {dataSourceType === 'supabase' && (
                  <>
                    <SelectItem value="table">{t('source_supabase_table')}</SelectItem>
                    <SelectItem value="rpc">{t('source_supabase_rpc')}</SelectItem>
                  </>
                )}
                {dataSourceType === 'file' && (
                  <SelectItem value="file">File Source</SelectItem>
                )}
              </SelectContent>
            </Select>
          </div>

          {/* Step 3: Bind/Configure */}
          {(config?.mode === 'table' || config?.mode === 'file') && (
            <div className="space-y-2">
              <Label>{config.mode === 'file' ? 'File / Sheet' : 'Table / Entity'}</Label>
              {entities.length > 0 ? (
                <Select 
                  value={config?.objectName || ''} 
                  onValueChange={(val) => handleEntityChange(val)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder={config.mode === 'file' ? "Select File" : "Select Table"} />
                  </SelectTrigger>
                  <SelectContent>
                    {entities.map((entity: any) => (
                      <SelectItem key={entity.name} value={entity.name}>
                        {entity.label || entity.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <>
                  <Input 
                    value={config?.objectName || ''} 
                    onChange={(e) => updateConfig({ objectName: e.target.value })} 
                    placeholder={config.mode === 'file' ? "e.g. main" : "e.g. Users"}
                  />
                  <p className="text-xs text-yellow-600">
                    No schema found. Please configure the data source schema in settings.
                  </p>
                </>
              )}
            </div>
          )}

          {config?.mode === 'rpc' && (
            <div className="space-y-2">
              <Label>Function Name (RPC)</Label>
              <Input 
                value={config?.rpcName || ''} 
                onChange={(e) => updateConfig({ rpcName: e.target.value })} 
                placeholder="e.g. get_customer_details"
              />
            </div>
          )}

          {config?.mode === 'stored_procedure' && (
            <div className="space-y-2">
              <Label>Procedure Name</Label>
              <Input 
                value={config?.objectName || ''} 
                onChange={(e) => updateConfig({ objectName: e.target.value })} 
                placeholder="e.g. sp_GetUsers"
              />
            </div>
          )}

          {config?.mode === 'query' && (
            <div className="space-y-2">
              <Label>SQL Query</Label>
              <Textarea 
                value={config?.query || ''} 
                onChange={(e) => updateConfig({ query: e.target.value })} 
                placeholder="SELECT * FROM Users WHERE..."
                className="font-mono text-xs"
              />
              <Button 
                variant="outline" 
                size="sm" 
                className="w-full" 
                onClick={handleFetchFields}
                disabled={testingConnection || !config.query}
              >
                {testingConnection ? <Loader2 className="h-3 w-3 animate-spin mr-2" /> : <Play className="h-3 w-3 mr-2" />}
                Test & Fetch Fields
              </Button>
            </div>
          )}

          {config?.mode === 'api_endpoint' && (
            <div className="space-y-2">
              <Label>Endpoint Path</Label>
              <Input 
                value={config?.endpoint || ''} 
                onChange={(e) => updateConfig({ endpoint: e.target.value })} 
                placeholder="/search?query={input}"
              />
              <p className="text-xs text-muted-foreground">Appended to Base URL</p>
              <Button 
                variant="outline" 
                size="sm" 
                className="w-full" 
                onClick={handleFetchFields}
                disabled={testingConnection}
              >
                {testingConnection ? <Loader2 className="h-3 w-3 animate-spin mr-2" /> : <Play className="h-3 w-3 mr-2" />}
                Test & Fetch Fields
              </Button>
            </div>
          )}

          {showMapping && (
            <div className="space-y-2 pt-2 border-t">
              <Label className="text-xs font-semibold text-muted-foreground">Field Mapping</Label>
              <div className="space-y-3">
                <div className="space-y-1">
                  <Label className="text-xs">Label Field</Label>
                  {availableFields.length > 0 ? (
                    <Select 
                      value={config?.mapping?.label || ''} 
                      onValueChange={(val) => updateMapping('label', val)}
                    >
                      <SelectTrigger className="h-8">
                        <SelectValue placeholder="Label" />
                      </SelectTrigger>
                      <SelectContent>
                        {availableFields.map((field: any) => (
                          <SelectItem key={field.name} value={field.name}>
                            {field.label || field.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : (
                    <Input 
                      value={config?.mapping?.label || ''} 
                      onChange={(e) => updateMapping('label', e.target.value)} 
                      placeholder="name"
                      className="h-8"
                    />
                  )}
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Value Field</Label>
                  {availableFields.length > 0 ? (
                     <Select 
                       value={config?.mapping?.value || ''} 
                       onValueChange={(val) => updateMapping('value', val)}
                     >
                       <SelectTrigger className="h-8">
                         <SelectValue placeholder="Value" />
                       </SelectTrigger>
                       <SelectContent>
                         {availableFields.map((field: any) => (
                           <SelectItem key={field.name} value={field.name}>
                             {field.label || field.name}
                           </SelectItem>
                         ))}
                       </SelectContent>
                     </Select>
                  ) : (
                    <Input 
                      value={config?.mapping?.value || ''} 
                      onChange={(e) => updateMapping('value', e.target.value)} 
                      placeholder="id"
                      className="h-8"
                    />
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between pt-2">
                <div className="space-y-0.5">
                  <Label className="text-xs">Store Whole Object</Label>
                  <p className="text-[10px] text-muted-foreground">Save entire record as field value</p>
                </div>
                <Switch 
                  checked={!!config?.mapping?.storeWholeObject}
                  onCheckedChange={(checked) => updateMapping('storeWholeObject', checked)}
                />
              </div>

              {/* Lookup Answers */}
              <div className="space-y-2 pt-2 border-t mt-2">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Lookup Answers</Label>
                    <p className="text-[9px] text-muted-foreground italic">Select columns to include as answers</p>
                  </div>
                  <Button 
                    variant="ghost" 
                    size="icon" 
                    className="h-5 w-5" 
                    onClick={addAdditionalMapping}
                  >
                    <Plus className="h-3 w-3" />
                  </Button>
                </div>
                
                <div className="space-y-2">
                  {(config?.mapping?.additionalMappings || []).map((mapping, index) => (
                    <div key={index} className="flex gap-2 items-center group">
                      <div className="flex-1">
                        {availableFields.length > 0 ? (
                          <Select 
                            value={mapping.source || ''} 
                            onValueChange={(val) => updateAdditionalMapping(index, { source: val })}
                          >
                            <SelectTrigger className="h-7 text-[10px]">
                              <SelectValue placeholder="Select Source Column" />
                            </SelectTrigger>
                            <SelectContent>
                              {availableFields.map((field: any) => (
                                <SelectItem key={field.name} value={field.name} className="text-[10px]">
                                  {field.label || field.name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        ) : (
                          <Input 
                            value={mapping.source || ''} 
                            onChange={(e) => updateAdditionalMapping(index, { source: e.target.value })}
                            placeholder="Source Column"
                            className="h-7 text-[10px]"
                          />
                        )}
                      </div>
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        className="h-7 w-7 opacity-0 group-hover:opacity-100" 
                        onClick={() => removeAdditionalMapping(index)}
                      >
                        <Trash className="h-3.5 w-3.5 text-destructive" />
                      </Button>
                    </div>
                  ))}
                  {(config?.mapping?.additionalMappings || []).length === 0 && (
                    <p className="text-[10px] text-muted-foreground italic text-center py-1">
                      No additional mappings defined
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Step 4: Advanced Options */}
          <div className="space-y-4 pt-4 border-t">
            <Label className="text-xs font-semibold text-muted-foreground">Advanced Options</Label>
            
            <div className="flex items-center justify-between">
              <Label htmlFor="distinct-mode" className="text-sm font-normal">Distinct / Unique Values</Label>
              <Switch 
                id="distinct-mode"
                checked={!!config?.distinct}
                onCheckedChange={(checked) => updateConfig({ distinct: checked })}
              />
            </div>
            
            {!!config?.distinct && availableFields.length > 0 && (
                <div className="space-y-1 pl-2 border-l-2 border-blue-200">
                    <Label className="text-xs text-gray-500">Distinct Field (Optional)</Label>
                    <Select 
                      value={typeof config.distinct === 'string' ? config.distinct : 'default'} 
                      onValueChange={(val) => updateConfig({ distinct: val === 'default' ? true : val })}
                    >
                      <SelectTrigger className="h-8">
                        <SelectValue placeholder="Default (Based on Value Mapping)" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="default">Default (Based on Value Mapping)</SelectItem>
                        {availableFields.map((f: any) => (
                           <SelectItem key={f.name} value={f.name}>{f.label || f.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <p className="text-[10px] text-gray-400">
                      If set to default, uniqueness is determined by the mapped value field.
                    </p>
                </div>
            )}

            <div className="space-y-2">
              <Label className="text-sm font-normal">Max Results</Label>
              <Input 
                type="number"
                min={1}
                value={config?.limit || ''}
                onChange={(e) => updateConfig({ limit: parseInt(e.target.value) || undefined })}
                placeholder="No limit"
              />
            </div>

            {/* Filters */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-sm font-normal">Filters</Label>
                <Button variant="ghost" size="sm" onClick={addFilter} type="button">
                  <Plus className="h-3 w-3 mr-1" /> Add Filter
                </Button>
              </div>
              
              {config?.filters?.map((filter, index) => (
                <div key={filter.id || index} className="flex gap-2 items-start p-2 bg-white rounded border">
                  <div className="grid grid-cols-1 gap-2 flex-1">
                    {availableFields.length > 0 ? (
                      <Select 
                        value={filter.field} 
                        onValueChange={(val) => updateFilter(index, { field: val })}
                      >
                        <SelectTrigger className="h-8">
                          <SelectValue placeholder="Field" />
                        </SelectTrigger>
                        <SelectContent>
                          {availableFields.map((f: any) => (
                            <SelectItem key={f.name} value={f.name}>{f.label || f.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    ) : (
                      <Input 
                        value={filter.field} 
                        onChange={(e) => updateFilter(index, { field: e.target.value })}
                        placeholder="Field Name"
                        className="h-8"
                      />
                    )}

                    <Select 
                      value={filter.operator} 
                      onValueChange={(val: any) => updateFilter(index, { operator: val })}
                    >
                      <SelectTrigger className="h-8">
                        <SelectValue placeholder="Operator" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="equals">Equals</SelectItem>
                        <SelectItem value="not_equals">Not Equals</SelectItem>
                        <SelectItem value="contains">Contains</SelectItem>
                        <SelectItem value="starts_with">Starts With</SelectItem>
                        <SelectItem value="ends_with">Ends With</SelectItem>
                        <SelectItem value="greater_than">Greater Than</SelectItem>
                        <SelectItem value="less_than">Less Than</SelectItem>
                        <SelectItem value="is_empty">Is Empty</SelectItem>
                        <SelectItem value="is_not_empty">Is Not Empty</SelectItem>
                      </SelectContent>
                    </Select>

                    <InputWithVariables 
                      value={filter.value} 
                      onChange={(val) => updateFilter(index, { value: val })}
                      placeholder="Value"
                      className="h-8 bg-white"
                      variables={variables || []}
                    />
                  </div>
                  <Button 
                    variant="ghost" 
                    size="icon" 
                    className="h-8 w-8 text-red-500 hover:text-red-600 hover:bg-red-50"
                    onClick={() => removeFilter(index)}
                  >
                    <Trash className="h-3 w-3" />
                  </Button>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
