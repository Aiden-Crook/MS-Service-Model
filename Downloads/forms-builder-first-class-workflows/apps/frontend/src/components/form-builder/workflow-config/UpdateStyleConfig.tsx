import React from 'react';
import { WorkflowAction, FormField } from '@/types/form-builder';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Trash2, Plus } from 'lucide-react';
import { Switch } from '@/components/ui/switch';

interface UpdateStyleConfigProps {
  action: WorkflowAction;
  onChange: (updates: Partial<WorkflowAction>) => void;
  fields?: FormField[];
  variables?: any[];
}

export function UpdateStyleConfig({ action, onChange, variables }: UpdateStyleConfigProps) {
  const styles = action.config.styles || [];

  const addStyle = () => {
    const newStyles = [...styles, { property: 'primaryColor', value: '#000000' }];
    onChange({ config: { ...action.config, styles: newStyles } });
  };

  const removeStyle = (index: number) => {
    const newStyles = [...styles];
    newStyles.splice(index, 1);
    onChange({ config: { ...action.config, styles: newStyles } });
  };

  const updateStyle = (index: number, key: string, value: any) => {
    const newStyles = [...styles];
    newStyles[index] = { ...newStyles[index], [key]: value };
    onChange({ config: { ...action.config, styles: newStyles } });
  };

  const styleProperties = [
    { value: 'primaryColor', label: 'Primary Color', type: 'color' },
    { value: 'backgroundColor', label: 'Background Color', type: 'color' },
    { value: 'textColor', label: 'Text Color', type: 'color' },
    { value: 'borderColor', label: 'Border Color', type: 'color' },
    { value: 'inputBackground', label: 'Input Background', type: 'color' },
    { value: 'borderRadius', label: 'Border Radius (px)', type: 'number' },
    { value: 'borderWidth', label: 'Border Width (px)', type: 'number' },
    { value: 'fontSize', label: 'Font Size (px)', type: 'number' },
    { value: 'headingScale', label: 'Heading Scale', type: 'number' },
    { value: 'padding', label: 'Padding (px)', type: 'number' },
    { value: 'fontFamily', label: 'Font Family', type: 'select', options: ['Inter', 'Lato', 'Poppins', 'Roboto', 'serif', 'monospace'] },
    { value: 'boxShadow', label: 'Box Shadow', type: 'select', options: ['none', 'sm', 'md', 'lg', 'xl', '2xl'] },
    { value: 'theme', label: 'Theme Mode', type: 'select', options: ['light', 'dark'] },
  ];

  const renderValueInput = (style: any, index: number, propDef: any) => {
    if (propDef?.type === 'color') {
      return (
        <div className="flex gap-2 flex-1">
           <div className="relative overflow-hidden w-10 h-10 rounded border border-gray-300 cursor-pointer hover:ring-2 hover:ring-blue-200 flex-shrink-0">
              <input 
                  type="color" 
                  className="absolute top-[-50%] left-[-50%] w-[200%] h-[200%] cursor-pointer p-0 m-0"
                  value={style.value || '#000000'} 
                  onChange={(e) => updateStyle(index, 'value', e.target.value)} 
              />
          </div>
          <Input 
            value={style.value || ''}
            onChange={(e) => updateStyle(index, 'value', e.target.value)}
            className="flex-1 font-mono"
            placeholder="#000000"
          />
        </div>
      );
    }

    if (propDef?.type === 'select') {
      return (
        <Select value={style.value} onValueChange={(val) => updateStyle(index, 'value', val)}>
          <SelectTrigger className="flex-1">
            <SelectValue placeholder="Select value" />
          </SelectTrigger>
          <SelectContent>
            {propDef.options.map((opt: string) => (
              <SelectItem key={opt} value={opt}>{opt}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      );
    }

    if (propDef?.type === 'number') {
        return (
             <Input 
                type="number"
                value={style.value || ''}
                onChange={(e) => updateStyle(index, 'value', e.target.value)}
                className="flex-1"
                placeholder="0"
              />
        );
    }

    return (
      <Input 
        value={style.value || ''}
        onChange={(e) => updateStyle(index, 'value', e.target.value)}
        className="flex-1"
        placeholder="Value"
      />
    );
  };

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <Label className="text-base font-medium">Style Updates</Label>
          <Button onClick={addStyle} variant="outline" size="sm" className="h-8">
            <Plus className="w-4 h-4 mr-2" />
            Add Change
          </Button>
        </div>

        {styles.length === 0 && (
           <div className="text-center p-8 border-2 border-dashed rounded-lg text-gray-500 bg-gray-50/50">
               No style changes configured. Click "Add Change" to start.
           </div>
        )}

        <div className="space-y-3">
          {styles.map((style: any, index: number) => {
            const propDef = styleProperties.find(p => p.value === style.property);
            
            return (
              <div key={index} className="flex items-start gap-3 p-3 bg-gray-50 rounded-md border border-gray-200 group">
                <div className="flex-1 space-y-3">
                    <div className="flex gap-3">
                        <div className="w-1/3">
                            <Select 
                                value={style.property} 
                                onValueChange={(val) => updateStyle(index, 'property', val)}
                            >
                                <SelectTrigger>
                                    <SelectValue placeholder="Property" />
                                </SelectTrigger>
                                <SelectContent>
                                    {styleProperties.map(p => (
                                        <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="flex-1">
                            {renderValueInput(style, index, propDef)}
                        </div>
                    </div>
                </div>
                
                <Button 
                    variant="ghost" 
                    size="icon" 
                    onClick={() => removeStyle(index)}
                    className="text-gray-400 hover:text-red-500 h-10 w-10"
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
