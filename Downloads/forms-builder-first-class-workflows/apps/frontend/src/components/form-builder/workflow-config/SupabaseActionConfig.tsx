import React, { useState, useEffect } from 'react';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { ActionConfigProps } from './types';
import { InputWithVariables } from '../InputWithVariables';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Plus, Trash2, Code, List, AlertTriangle } from 'lucide-react';
import { useI18n } from '@/lib/i18n-context';

export function SupabaseActionConfig({ action, onChange, variables, integrations, onCreateIntegration }: ActionConfigProps) {
  const { t } = useI18n();
  const [useRawJson, setUseRawJson] = useState(!action.config.mappings || action.config.mappings.length === 0);

  const supabaseIntegrations = integrations?.filter(i => i.type === 'supabase') || [];

  const updateConfig = (key: string, value: any) => {
    onChange({
      ...action,
      config: {
        ...action.config,
        [key]: value
      }
    });
  };

  const handleActionTypeChange = (newType: string) => {
    onChange({
      ...action,
      type: newType as any,
      // Clear specific config when type changes significantly to avoid confusion
      config: {
        ...action.config,
        // Keep common credentials
        integrationId: action.config.integrationId,
        host: action.config.host,
        serviceRoleSecret: action.config.serviceRoleSecret,
        tableName: action.config.tableName,
        // Reset type-specific fields
        mappings: (newType === 'supabase_create_row' || newType === 'supabase_update_row') ? (action.config.mappings || []) : [],
        data: (newType === 'supabase_create_row' || newType === 'supabase_update_row') ? action.config.data : undefined,
        filter: (newType !== 'supabase_create_row' && newType !== 'supabase_get_many_rows') ? action.config.filter : undefined,
        select: (newType === 'supabase_get_row' || newType === 'supabase_get_many_rows') ? action.config.select : undefined,
      }
    });
  };

  const selectedIntegration = supabaseIntegrations.find(i => i.id === action.config.integrationId);

  const addMapping = () => {
    const currentMappings = action.config.mappings || [];
    updateConfig('mappings', [...currentMappings, { column: '', value: '' }]);
  };

  const removeMapping = (index: number) => {
    const currentMappings = [...(action.config.mappings || [])];
    currentMappings.splice(index, 1);
    updateConfig('mappings', currentMappings);
    
    // Update JSON after removal
    if (!useRawJson) {
      updateJsonFromMappings(currentMappings);
    }
  };

  const updateJsonFromMappings = (mappings: any[]) => {
    try {
      const jsonObj: Record<string, string> = {};
      mappings.forEach(m => {
        if (m.column) jsonObj[m.column] = m.value;
      });
      updateConfig('data', JSON.stringify(jsonObj, null, 2));
    } catch (e) {
      // Ignore JSON errors
    }
  };

  const updateMapping = (index: number, key: 'column' | 'value', val: string) => {
    const currentMappings = [...(action.config.mappings || [])];
    currentMappings[index] = { ...currentMappings[index], [key]: val };
    updateConfig('mappings', currentMappings);

    // Also update the raw JSON for backward compatibility/preview
    if (!useRawJson) {
      updateJsonFromMappings(currentMappings);
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-2">
        <Label>Action Type</Label>
        <Select value={action.type} onValueChange={handleActionTypeChange}>
          <SelectTrigger>
            <SelectValue placeholder="Select action type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="supabase_create_row">{t('action_supabase_create')}</SelectItem>
            <SelectItem value="supabase_get_row">{t('action_supabase_get')}</SelectItem>
            <SelectItem value="supabase_get_many_rows">{t('action_supabase_get_many')}</SelectItem>
            <SelectItem value="supabase_update_row">{t('action_supabase_update')}</SelectItem>
            <SelectItem value="supabase_delete_row">{t('action_supabase_delete')}</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="grid gap-2">
        <Label>Supabase Account</Label>
        <Select 
          value={action.config.integrationId || ''} 
          onValueChange={(val) => {
            if (val === '_create_new' && onCreateIntegration) {
              onCreateIntegration('supabase');
              return;
            }
            updateConfig('integrationId', val);
          }}
        >
          <SelectTrigger>
            <SelectValue placeholder="Select Supabase account..." />
          </SelectTrigger>
          <SelectContent>
            {supabaseIntegrations.map(i => (
              <SelectItem key={i.id} value={i.id}>{i.name}</SelectItem>
            ))}
            <SelectItem value="_create_new" className="text-blue-600 font-medium border-t mt-1 pt-1">+ Add New Account</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {!action.config.integrationId && (
        <div className="p-4 border border-dashed rounded-md bg-amber-50 flex flex-col items-center justify-center text-center gap-2">
          <AlertTriangle className="h-5 w-5 text-amber-600" />
          <p className="text-xs font-medium text-amber-800">Integration Required</p>
          <p className="text-[10px] text-amber-700">Please select or create a Supabase integration to use this action.</p>
          <Button 
            variant="outline" 
            size="sm" 
            className="mt-1 h-7 text-[10px] border-amber-200 hover:bg-amber-100"
            onClick={() => onCreateIntegration?.('supabase')}
          >
            Create Integration
          </Button>
        </div>
      )}

      {selectedIntegration && (
        <div className="p-2 bg-emerald-50 border border-emerald-100 rounded text-[10px] text-emerald-800 flex items-center gap-2">
          <div className="h-2 w-2 rounded-full bg-emerald-500" />
          Using managed credentials from <strong>{selectedIntegration.name}</strong>
        </div>
      )}

      <div className="grid gap-2">
        <Label>{t('supabase_table')}</Label>
        <InputWithVariables
          value={action.config.tableName || ''}
          onChange={(val) => updateConfig('tableName', val)}
          variables={variables}
          placeholder="e.g. customers"
        />
      </div>

      {(action.type === 'supabase_create_row' || action.type === 'supabase_update_row') && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <Label>{t('supabase_data')}</Label>
            <Button 
              variant="ghost" 
              size="sm" 
              className="h-7 text-[10px]"
              onClick={() => setUseRawJson(!useRawJson)}
            >
              {useRawJson ? <List className="h-3 w-3 mr-1" /> : <Code className="h-3 w-3 mr-1" />}
              {useRawJson ? "Switch to Mapping" : "Switch to JSON"}
            </Button>
          </div>
          
          {useRawJson ? (
            <InputWithVariables
              value={action.config.data || ''}
              onChange={(val) => updateConfig('data', val)}
              variables={variables}
              placeholder='{"full_name": "{{name}}", "status": "active"}'
              multiline
              className="font-mono text-xs min-h-[100px]"
            />
          ) : (
            <div className="space-y-2 border rounded-md p-3 bg-gray-50/50">
              {(action.config.mappings || []).map((mapping: any, index: number) => (
                <div key={index} className="flex gap-2 items-start">
                  <div className="flex-1">
                    <Input 
                      placeholder="Column" 
                      value={mapping.column} 
                      onChange={(e) => updateMapping(index, 'column', e.target.value)}
                      className="h-8 text-xs"
                    />
                  </div>
                  <div className="flex-[2]">
                    <InputWithVariables
                      placeholder="Value"
                      value={mapping.value}
                      onChange={(val) => updateMapping(index, 'value', val)}
                      variables={variables}
                      className="h-8 text-xs"
                    />
                  </div>
                  <Button 
                    variant="ghost" 
                    size="icon" 
                    className="h-8 w-8 text-red-500"
                    onClick={() => removeMapping(index)}
                  >
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </div>
              ))}
              <Button 
                variant="outline" 
                size="sm" 
                className="w-full h-8 text-xs dashed border-dashed"
                onClick={addMapping}
              >
                <Plus className="h-3 w-3 mr-1" /> Add Field Mapping
              </Button>
            </div>
          )}
        </div>
      )}

      {(action.type === 'supabase_update_row' || action.type === 'supabase_delete_row' || action.type === 'supabase_get_row') && (
        <div className="grid gap-2">
          <Label>{t('supabase_match')}</Label>
          <InputWithVariables
            value={action.config.filter || ''}
            onChange={(val) => updateConfig('filter', val)}
            variables={variables}
            placeholder="id=eq.{{row_id}}"
          />
          <p className="text-[10px] text-muted-foreground">PostgREST syntax: <code>column=op.value</code> (e.g. <code>id=eq.123</code>)</p>
        </div>
      )}

      {action.type === 'supabase_get_many_rows' && (
        <div className="space-y-4">
          <div className="grid gap-2">
            <Label>{t('supabase_select')}</Label>
            <InputWithVariables
              value={action.config.select || '*'}
              onChange={(val) => updateConfig('select', val)}
              variables={variables}
              placeholder="*"
            />
          </div>
          <div className="grid gap-2">
            <Label>{t('supabase_match')}</Label>
            <InputWithVariables
              value={action.config.filter || ''}
              onChange={(val) => updateConfig('filter', val)}
              variables={variables}
              placeholder="e.g. age=gt.18"
            />
          </div>
          <div className="grid gap-2">
            <Label>{t('supabase_limit')}</Label>
            <Input 
              type="number"
              value={action.config.limit || ''}
              onChange={(e) => updateConfig('limit', parseInt(e.target.value) || undefined)}
              placeholder="100"
            />
          </div>
        </div>
      )}

      {(action.type === 'supabase_get_row' || action.type === 'supabase_get_many_rows' || action.type === 'supabase_create_row' || action.type === 'supabase_update_row') && (
        <div className="grid gap-2 pt-2 border-t">
          <Label>Save Result To Variable</Label>
          <Input 
            value={action.config.responseVariable || ''}
            onChange={(e) => updateConfig('responseVariable', e.target.value)}
            placeholder="e.g. supabaseResult"
          />
          <p className="text-[10px] text-muted-foreground">
            Result will be available as <code>variables.supabaseResult</code>
          </p>
        </div>
      )}
    </div>
  );
}
