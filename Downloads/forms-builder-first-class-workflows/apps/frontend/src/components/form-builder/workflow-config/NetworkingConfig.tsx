import React from 'react';
import { Label } from '@/components/ui/label';
import { InputWithVariables } from '../InputWithVariables';
import { ActionConfigProps } from './types';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AlertTriangle, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function NetworkingConfig({ action, onChange, variables, integrations, onCreateIntegration }: ActionConfigProps) {
  const updateConfig = (key: string, value: any) => {
    onChange({
      ...action,
      config: {
        ...action.config,
        [key]: value
      }
    });
  };

  const isFtp = action.type === 'ftp_operation';
  const isSftp = action.type === 'sftp_operation';
  const integrationType = isFtp ? 'ftp_upload' : 'sftp_upload';
  
  const filteredIntegrations = integrations?.filter(i => i.type === integrationType) || [];
  const selectedIntegration = filteredIntegrations.find(i => i.id === action.config.integrationId);

  return (
    <>
      {(action.type === 'http_request' || action.type === 'webhook') && (
        <Tabs defaultValue="basic" className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="basic">Basic</TabsTrigger>
            <TabsTrigger value="advanced">Advanced</TabsTrigger>
          </TabsList>
          <TabsContent value="basic" className="space-y-4 pt-4">
            <div className="grid gap-2">
              <Label>Method</Label>
              <Select 
                value={action.config.method || 'GET'} 
                onValueChange={(val) => updateConfig('method', val)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="GET">GET</SelectItem>
                  <SelectItem value="POST">POST</SelectItem>
                  <SelectItem value="PUT">PUT</SelectItem>
                  <SelectItem value="PATCH">PATCH</SelectItem>
                  <SelectItem value="DELETE">DELETE</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label>URL</Label>
              <InputWithVariables
                value={action.config.url || ''}
                onChange={(val) => updateConfig('url', val)}
                variables={variables}
                placeholder="https://api.example.com/v1/resource"
              />
            </div>
            {(action.config.method !== 'GET' && action.config.method !== 'DELETE') && (
              <div className="grid gap-2">
                <Label>Body</Label>
                <InputWithVariables
                  value={action.config.body || ''}
                  onChange={(val) => updateConfig('body', val)}
                  variables={variables}
                  placeholder='{"key": "value"}'
                  multiline
                />
              </div>
            )}
          </TabsContent>
          <TabsContent value="advanced" className="space-y-4 pt-4">
            <div className="grid gap-2">
              <Label>Headers (JSON)</Label>
              <InputWithVariables
                value={action.config.headers || ''}
                onChange={(val) => updateConfig('headers', val)}
                variables={variables}
                placeholder='{"Authorization": "Bearer token"}'
                multiline
              />
            </div>
            <div className="grid gap-2">
              <Label>Timeout (ms)</Label>
              <InputWithVariables
                value={action.config.timeout || ''}
                onChange={(val) => updateConfig('timeout', val)}
                variables={variables}
                placeholder="30000"
              />
            </div>
          </TabsContent>
        </Tabs>
      )}

      {action.type === 'respond_to_webhook' && (
        <>
          <div className="grid gap-2">
            <Label>Status Code</Label>
            <InputWithVariables
              value={action.config.statusCode || '200'}
              onChange={(val) => updateConfig('statusCode', val)}
              variables={variables}
              placeholder="200"
            />
          </div>
          <div className="grid gap-2">
            <Label>Response Body</Label>
            <InputWithVariables
              value={action.config.body || ''}
              onChange={(val) => updateConfig('body', val)}
              variables={variables}
              placeholder='{"status": "success"}'
              multiline
            />
          </div>
        </>
      )}

      {(isFtp || isSftp) && (
        <div className="space-y-4">
          <div className="grid gap-2">
            <Label>Select {isFtp ? 'FTP' : 'SFTP'} Account</Label>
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
                <SelectValue placeholder={`Select ${isFtp ? 'FTP' : 'SFTP'} account...`} />
              </SelectTrigger>
              <SelectContent>
                {filteredIntegrations.map(i => (
                  <SelectItem key={i.id} value={i.id}>{i.name}</SelectItem>
                ))}
                <SelectItem value="_create_new" className="text-blue-600 font-medium border-t mt-1 pt-1">+ Add New Account</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {!selectedIntegration && (
            <div className="p-4 bg-amber-50 border border-amber-200 rounded-md flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-amber-600 mt-0.5" />
              <div className="space-y-1">
                <p className="text-sm font-medium text-amber-800">Integration Required</p>
                <p className="text-xs text-amber-700">
                  Please select or create an integration to securely manage your {isFtp ? 'FTP' : 'SFTP'} credentials.
                </p>
                <Button 
                  variant="outline" 
                  size="sm" 
                  className="mt-2 h-7 text-xs border-amber-300 hover:bg-amber-100"
                  onClick={() => onCreateIntegration?.(integrationType)}
                >
                  <Plus className="h-3 w-3 mr-1" />
                  Connect Account
                </Button>
              </div>
            </div>
          )}

          {selectedIntegration && (
            <div className="p-2 bg-emerald-50 border border-emerald-100 rounded text-[10px] text-emerald-800 flex items-center gap-2">
              <div className="h-2 w-2 rounded-full bg-emerald-500" />
              Connected to <strong>{selectedIntegration.name}</strong> ({selectedIntegration.config.host})
            </div>
          )}

          <div className="grid gap-2">
            <Label>Operation</Label>
            <Select 
              value={action.config.operation || 'upload'} 
              onValueChange={(val) => updateConfig('operation', val)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="upload">Upload File</SelectItem>
                <SelectItem value="download">Download File</SelectItem>
                <SelectItem value="list">List Directory</SelectItem>
                <SelectItem value="delete">Delete File</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-2">
            <Label>Remote Path</Label>
            <InputWithVariables
              value={action.config.remotePath || ''}
              onChange={(val) => updateConfig('remotePath', val)}
              variables={variables}
              placeholder="/uploads/file.txt"
            />
          </div>
        </div>
      )}

      <div className="grid gap-2">
        <Label>Output Variable Name</Label>
        <InputWithVariables
          value={action.config.variableName || ''}
          onChange={(val) => updateConfig('variableName', val)}
          variables={variables}
          placeholder="apiResponse"
        />
      </div>
    </>
  );
}
