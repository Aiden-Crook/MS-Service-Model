import React from 'react';
import { useI18n } from '@/lib/i18n-context';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { FieldConfigComponentProps } from '@/lib/field-registry-system';
import { InputWithVariables } from '../InputWithVariables';
import { DataSourceBinding } from './DataSourceBinding';
import { ChoiceFieldOptions } from './ChoiceFieldOptions';

export function LookupConfiguration({ field, onUpdate, variables }: FieldConfigComponentProps) {
  const { t } = useI18n();
  const dataSource = field.properties?.dataSource || { type: 'static' };

  const updateDataSource = (updates: any) => {
    onUpdate({
      properties: {
        ...field.properties,
        dataSource: {
          ...dataSource,
          ...updates
        }
      }
    });
  };

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <Label className="text-sm font-semibold text-primary">Configuration</Label>
        
        <div className="space-y-4">
          <div className="space-y-2">
            <Label>{t('display_mode') || 'Display Mode'}</Label>
            <Select
              value={dataSource.displayMode || 'dropdown'}
              onValueChange={(value) => updateDataSource({ displayMode: value })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="dropdown">{t('mode_dropdown') || 'Dropdown'}</SelectItem>
                <SelectItem value="autocomplete">{t('mode_autocomplete') || 'Autocomplete'}</SelectItem>
                <SelectItem value="datagrid">{t('mode_datagrid') || 'Data Grid'}</SelectItem>
                <SelectItem value="radio">{t('mode_radio') || 'Radio Buttons'}</SelectItem>
                <SelectItem value="checkbox">{t('mode_checkbox') || 'Checkboxes'}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col space-y-2">
            <Label>{t('allow_multiple') || 'Allow Multiple Selection'}</Label>
            <div className="flex items-center h-10">
              <input
                type="checkbox"
                checked={!!dataSource.allowMultiple}
                onChange={(e) => updateDataSource({ allowMultiple: e.target.checked })}
                className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary"
              />
              <span className="ml-2 text-xs text-muted-foreground">Enable multi-select</span>
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-2">
        <Label>{t('data_source_type') || 'Data Source Type'}</Label>
        <Select
          value={dataSource.type || 'static'}
          onValueChange={(value) => updateDataSource({ type: value })}
        >
          <SelectTrigger>
            <SelectValue placeholder={t('select_type') || 'Select type'} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="static">{t('static_options') || 'Static Options'}</SelectItem>
            <SelectItem value="global">{t('global_data_source') || 'Global Data Source'}</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {dataSource.type === 'static' && (
        <ChoiceFieldOptions field={field} onUpdate={onUpdate} />
      )}

      {dataSource.type === 'global' && (
        <DataSourceBinding 
          config={dataSource} 
          onChange={(config) => updateDataSource(config)}
          showMapping={true}
          variables={variables}
        />
      )}

      {dataSource.type === 'api' && (
        <div className="space-y-4 border-l-2 border-blue-100 pl-4">
          <div className="space-y-2">
            <Label>{t('api_endpoint') || 'API Endpoint'}</Label>
            <InputWithVariables
              value={dataSource.endpoint || ''}
              onChange={(value) => updateDataSource({ endpoint: value })}
              placeholder="https://api.example.com/v1/items"
              variables={variables || []}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>{t('method') || 'Method'}</Label>
              <Select
                value={dataSource.method || 'GET'}
                onValueChange={(value) => updateDataSource({ method: value })}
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
               <Label>{t('results_path') || 'Results Path'}</Label>
               <Input
                  value={dataSource.resultsPath || ''}
                  onChange={(e) => updateDataSource({ resultsPath: e.target.value })}
                  placeholder="data.items"
               />
            </div>
          </div>
        </div>
      )}

      {dataSource.type === 'database' && (
        <div className="space-y-4 border-l-2 border-blue-100 pl-4">
           <div className="space-y-2">
             <Label>{t('connection_id') || 'Connection ID'}</Label>
             <Input
               value={dataSource.connectionId || ''}
               onChange={(e) => updateDataSource({ connectionId: e.target.value })}
               placeholder="UUID"
             />
           </div>
           <div className="space-y-2">
             <Label>{t('query') || 'SQL Query'}</Label>
             <InputWithVariables
               value={dataSource.query || ''}
               onChange={(value) => updateDataSource({ query: value })}
               placeholder="SELECT id, name FROM items"
               className="font-mono text-xs"
               multiline={true}
               variables={variables || []}
             />
           </div>
        </div>
      )}

      {dataSource.type !== 'static' && dataSource.type !== 'global' && (
        <div className="space-y-4 pt-2 border-t">
          <div className="space-y-4">
             <div className="space-y-2">
                <Label>{t('label_key') || 'Label Key'}</Label>
                <Input
                   value={dataSource.labelKey || ''}
                   onChange={(e) => updateDataSource({ labelKey: e.target.value })}
                   placeholder="name"
                />
                <p className="text-xs text-gray-500">Field to display</p>
             </div>
             <div className="space-y-2">
                <Label>{t('value_key') || 'Value Key'}</Label>
                <Input
                   value={dataSource.valueKey || ''}
                   onChange={(e) => updateDataSource({ valueKey: e.target.value })}
                   placeholder="id"
                />
                <p className="text-xs text-gray-500">Field to save</p>
             </div>
          </div>
        </div>
      )}
    </div>
  );
}
