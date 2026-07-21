import React from 'react';
import { Label } from '@/components/ui/label';
import { InputWithVariables } from '../InputWithVariables';
import { ActionConfigProps } from './types';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export function FileOperationConfig({ action, onChange, variables }: ActionConfigProps) {
  const updateConfig = (key: string, value: any) => {
    onChange({
      ...action,
      config: {
        ...action.config,
        [key]: value
      }
    });
  };

  return (
    <>
      {action.type === 'convert_to_file' && (
        <>
          <div className="grid gap-2">
            <Label>Source Content</Label>
            <InputWithVariables
              value={action.config.content || ''}
              onChange={(val) => updateConfig('content', val)}
              variables={variables}
              placeholder="Content to convert"
              multiline
            />
          </div>
          <div className="grid gap-2">
            <Label>File Name</Label>
            <InputWithVariables
              value={action.config.fileName || ''}
              onChange={(val) => updateConfig('fileName', val)}
              variables={variables}
              placeholder="document.pdf"
            />
          </div>
          <div className="grid gap-2">
            <Label>Target Format</Label>
            <Select 
              value={action.config.format || 'pdf'} 
              onValueChange={(val) => updateConfig('format', val)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="pdf">PDF</SelectItem>
                <SelectItem value="docx">DOCX</SelectItem>
                <SelectItem value="txt">TXT</SelectItem>
                <SelectItem value="csv">CSV</SelectItem>
                <SelectItem value="xlsx">Excel</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </>
      )}

      {action.type === 'extract_from_file' && (
        <>
          <div className="grid gap-2">
            <Label>File Variable</Label>
            <InputWithVariables
              value={action.config.fileVariable || ''}
              onChange={(val) => updateConfig('fileVariable', val)}
              variables={variables}
              placeholder="{{uploadedFile}}"
            />
          </div>
          <div className="grid gap-2">
            <Label>Extraction Type</Label>
            <Select 
              value={action.config.extractType || 'text'} 
              onValueChange={(val) => updateConfig('extractType', val)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="text">Full Text</SelectItem>
                <SelectItem value="metadata">Metadata</SelectItem>
                <SelectItem value="images">Images</SelectItem>
                <SelectItem value="tables">Tables</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </>
      )}

      {action.type === 'compression' && (
        <>
          <div className="grid gap-2">
            <Label>Files to Compress (Array or Single)</Label>
            <InputWithVariables
              value={action.config.files || ''}
              onChange={(val) => updateConfig('files', val)}
              variables={variables}
              placeholder="{{fileList}}"
            />
          </div>
          <div className="grid gap-2">
            <Label>Format</Label>
            <Select 
              value={action.config.format || 'zip'} 
              onValueChange={(val) => updateConfig('format', val)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="zip">ZIP</SelectItem>
                <SelectItem value="gzip">GZIP</SelectItem>
                <SelectItem value="tar">TAR</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </>
      )}

      {action.type === 'edit_image' && (
        <>
          <div className="grid gap-2">
            <Label>Image Variable</Label>
            <InputWithVariables
              value={action.config.imageVariable || ''}
              onChange={(val) => updateConfig('imageVariable', val)}
              variables={variables}
              placeholder="{{userPhoto}}"
            />
          </div>
          <div className="grid gap-2">
            <Label>Operation</Label>
            <Select 
              value={action.config.operation || 'resize'} 
              onValueChange={(val) => updateConfig('operation', val)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="resize">Resize</SelectItem>
                <SelectItem value="crop">Crop</SelectItem>
                <SelectItem value="rotate">Rotate</SelectItem>
                <SelectItem value="grayscale">Grayscale</SelectItem>
                <SelectItem value="watermark">Add Watermark</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {action.config.operation === 'resize' && (
            <div className="flex gap-2">
              <div className="grid gap-2 flex-1">
                <Label>Width</Label>
                <InputWithVariables
                  value={action.config.width || ''}
                  onChange={(val) => updateConfig('width', val)}
                  variables={variables}
                  placeholder="800"
                />
              </div>
              <div className="grid gap-2 flex-1">
                <Label>Height</Label>
                <InputWithVariables
                  value={action.config.height || ''}
                  onChange={(val) => updateConfig('height', val)}
                  variables={variables}
                  placeholder="600"
                />
              </div>
            </div>
          )}
        </>
      )}

      <div className="grid gap-2">
        <Label>Output Variable Name</Label>
        <InputWithVariables
          value={action.config.variableName || ''}
          onChange={(val) => updateConfig('variableName', val)}
          variables={variables}
          placeholder="resultFile"
        />
      </div>
    </>
  );
}
