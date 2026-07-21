import React, { useState, useEffect } from 'react';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CheckCircle, AlertTriangle, Loader2 } from 'lucide-react';
import { InputWithVariables } from '../InputWithVariables';
import { ActionConfigProps } from './types';
import { api } from '@/lib/api';
import { SalesforceMapping } from './SalesforceMapping';

export function IntegrationConfig({ action, onChange, variables, integrations, onCreateIntegration }: ActionConfigProps) {
  const [validationResult, setValidationResult] = useState<{ success: boolean; message: string } | null>(null);
  const [objects, setObjects] = useState<any[]>([]);
  const [loadingObjects, setLoadingObjects] = useState(false);

  const updateConfig = (key: string, value: any) => {
    onChange({
      ...action,
      config: {
        ...action.config,
        [key]: value
      }
    });
    if (key === 'data' || key === 'payload') {
        setValidationResult(null);
    }
  };

  const validateJson = (json: string) => {
    if (!json.trim()) {
        setValidationResult(null);
        return;
    }
    try {
        JSON.parse(json);
        setValidationResult({ success: true, message: 'Valid JSON.' });
    } catch (e) {
        setValidationResult({ success: false, message: 'Invalid JSON: ' + (e as Error).message });
    }
  };

  // Determine integration type based on action type
  const getIntegrationType = () => {
    switch (action.type) {
      case 'create_salesforce_record': return 'salesforce';
      case 'create_dynamics_record': return 'dynamics';
      case 'send_slack': return 'slack';
      case 'send_discord': return 'discord';
      case 'send_teams': return 'teams';
      case 'ftp_upload': return 'ftp';
      default: return 'unknown';
    }
  };

  const integrationType = getIntegrationType();
  const isSalesforce = integrationType === 'salesforce';
  const isCrm = ['salesforce', 'dynamics'].includes(integrationType);
  const isMessaging = ['slack', 'discord', 'teams'].includes(integrationType);
  const isFtp = integrationType === 'ftp';

  useEffect(() => {
    if (isSalesforce && action.config.integrationId && action.config.integrationId !== '_create_new') {
      setLoadingObjects(true);
      api.get(`/integrations/${action.config.integrationId}/objects`)
        .then(res => setObjects(res.data))
        .catch(console.error)
        .finally(() => setLoadingObjects(false));
    }
  }, [action.config.integrationId, isSalesforce]);

  return (
    <div className="space-y-4">
      <div className="grid gap-2">
        <Label>Select Integration</Label>
        <Select 
          value={action.config.integrationId || ''}
          onValueChange={(val) => {
            if (val === '_create_new' && onCreateIntegration) {
              onCreateIntegration(integrationType);
              return;
            }
            updateConfig('integrationId', val);
          }}
        >
          <SelectTrigger>
            <SelectValue placeholder={`Select ${integrationType} connection...`} />
          </SelectTrigger>
          <SelectContent>
            {integrations?.filter(i => i.type === integrationType).map(i => (
              <SelectItem key={i.id} value={i.id}>{i.name}</SelectItem>
            ))}
            <SelectItem value="_create_new" className="text-blue-600 font-medium border-t mt-1 pt-1">
              + Create New Integration
            </SelectItem>
          </SelectContent>
        </Select>
      </div>

      {isCrm && (
        <div className="space-y-4">
          <div className="grid gap-2">
            <Label>Operation</Label>
            <Select 
              value={action.config.operation || 'create'}
              onValueChange={(val) => updateConfig('operation', val)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="create">Create Record</SelectItem>
                <SelectItem value="update">Update Record</SelectItem>
                <SelectItem value="upsert">Upsert Record</SelectItem>
                <SelectItem value="delete">Delete Record</SelectItem>
                <SelectItem value="get">Get Record</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-2">
            <Label>Object / Entity Name</Label>
            {isSalesforce && objects.length > 0 ? (
              <div className="relative">
                 <Select 
                  value={action.config.objectName || ''}
                  onValueChange={(val) => updateConfig('objectName', val)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select Salesforce Object" />
                  </SelectTrigger>
                  <SelectContent>
                    {objects.map(obj => (
                      <SelectItem key={obj.name} value={obj.name}>{obj.label} ({obj.name})</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {loadingObjects && <Loader2 className="absolute right-8 top-2.5 h-4 w-4 animate-spin text-slate-400" />}
              </div>
            ) : (
              <InputWithVariables
                value={action.config.objectName || ''}
                onChange={(val) => updateConfig('objectName', val)}
                variables={variables}
                placeholder="e.g. Lead, Contact, Account"
              />
            )}
          </div>

          {(action.config.operation === 'update' || action.config.operation === 'delete' || action.config.operation === 'get') && (
             <div className="grid gap-2">
               <Label>Record ID</Label>
               <InputWithVariables
                 value={action.config.recordId || ''}
                 onChange={(val) => updateConfig('recordId', val)}
                 variables={variables}
                 placeholder="e.g. {{leadId}}"
               />
             </div>
          )}

          {action.config.operation === 'upsert' && (
             <>
               <div className="grid gap-2">
                 <Label>External ID Field</Label>
                 <InputWithVariables
                   value={action.config.externalIdField || ''}
                   onChange={(val) => updateConfig('externalIdField', val)}
                   variables={variables}
                   placeholder="e.g. Email"
                 />
               </div>
               <div className="grid gap-2">
                 <Label>External ID Value</Label>
                 <InputWithVariables
                   value={action.config.externalIdValue || ''}
                   onChange={(val) => updateConfig('externalIdValue', val)}
                   variables={variables}
                   placeholder="e.g. {{email}}"
                 />
               </div>
             </>
          )}
        </div>
      )}

      {isFtp && (
        <div className="grid gap-2">
           <Label>Remote Path</Label>
           <InputWithVariables
            value={action.config.remotePath || ''}
            onChange={(val) => updateConfig('remotePath', val)}
            variables={variables}
            placeholder="/uploads/file.txt"
          />
        </div>
      )}

      {(!isCrm || (isCrm && action.config.operation !== 'delete' && action.config.operation !== 'get')) && (
      <div className="grid gap-2">
        <div className="flex items-center justify-between">
          <Label>{isMessaging ? 'Message Payload (JSON)' : 'Data Fields'}</Label>
          {!isSalesforce && (
            <Button 
                variant="outline" 
                size="sm" 
                className="h-6 text-[10px] gap-1 px-2"
                onClick={() => validateJson(action.config.data || '')}
            >
                Validate JSON
            </Button>
          )}
        </div>
        
        {isSalesforce && action.config.objectName ? (
          <SalesforceMapping
            integrationId={action.config.integrationId}
            objectName={action.config.objectName}
            value={action.config.data || ''}
            onChange={(val) => updateConfig('data', val)}
            variables={variables}
          />
        ) : (
          <>
            <InputWithVariables
              value={action.config.data || ''}
              onChange={(val) => updateConfig('data', val)}
              variables={variables}
              placeholder={isMessaging ? '{"text": "Hello world"}' : '{"FirstName": "{{name}}", "Email": "{{email}}"}'}
              multiline
              className={`font-mono text-xs ${validationResult ? (validationResult.success ? 'border-green-500' : 'border-red-500') : ''}`}
            />
             {validationResult && (
                  <div className={`text-[10px] flex items-center gap-1.5 p-1.5 rounded border ${validationResult.success ? 'bg-green-50 border-green-200 text-green-700' : 'bg-red-50 border-red-200 text-red-700'}`}>
                      {validationResult.success ? <CheckCircle className="h-3 w-3" /> : <AlertTriangle className="h-3 w-3" />}
                      <span>{validationResult.message}</span>
                  </div>
             )}
          </>
        )}
      </div>
      )}

      <div className="grid gap-2">
        <Label>Save Response To Variable (Optional)</Label>
        <Input 
          value={action.config.responseVariable || ''}
          onChange={(e) => updateConfig('responseVariable', e.target.value)}
          placeholder="e.g. recordId"
        />
      </div>
    </div>
  );
}
