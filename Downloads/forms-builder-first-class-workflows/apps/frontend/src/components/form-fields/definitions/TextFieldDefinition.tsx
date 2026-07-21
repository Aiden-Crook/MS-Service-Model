import { Type, Mail, Phone, Link, Lock } from 'lucide-react';
import { TextField } from '../inputs/TextField';
import { FieldDefinition } from '@/lib/field-registry-system';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useI18n } from '@/lib/i18n-context';

const INPUT_TYPES = [
  { value: 'text', label: 'Text', icon: Type, placeholder: 'Enter text...' },
  { value: 'email', label: 'Email', icon: Mail, placeholder: 'name@company.com' },
  { value: 'phone', label: 'Phone', icon: Phone, placeholder: '(555) 123-4567' },
  { value: 'url', label: 'URL', icon: Link, placeholder: 'https://www.example.com' },
  { value: 'password', label: 'Password', icon: Lock, placeholder: '••••••••' },
] as const;

export const TextFieldDefinition: FieldDefinition = {
  type: 'text',
  label: 'Text Field',
  category: 'basic',
  icon: Type,
  component: TextField,
  defaultProperties: {
    placeholder: '',
    required: false,
    minLength: undefined,
    maxLength: undefined,
    inputType: 'text',
    width: '100%',
  },
  configComponent: ({ field, onUpdate }) => {
    const { t } = useI18n();
    const currentInputType = (field.properties?.inputType as any) || field.type || 'text';

    const handleInputChange = (newType: string) => {
      const typeConfig = INPUT_TYPES.find((t) => t.value === newType);
      if (!typeConfig) return;

      const currentPlaceholder = field.properties?.placeholder || field.placeholder || '';
      const isDefaultPlaceholder = !currentPlaceholder || INPUT_TYPES.some(t => t.placeholder === currentPlaceholder);

      const updates: any = {
        properties: {
          ...field.properties,
          inputType: newType as any,
        },
      };

      if (isDefaultPlaceholder) {
        updates.placeholder = typeConfig.placeholder;
        updates.watermark = typeConfig.placeholder;
        updates.properties.placeholder = typeConfig.placeholder;
      }

      onUpdate(updates);
    };

    return (
      <div className="space-y-4">
        {/* Input Type */}
        <div className="space-y-2">
          <Label>{t('input_type') || 'Input Type'}</Label>
          <Select value={currentInputType} onValueChange={handleInputChange}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {INPUT_TYPES.map((type) => (
                <SelectItem key={type.value} value={type.value}>
                  <div className="flex items-center gap-2">
                    <type.icon className="w-4 h-4" />
                    <span>{t(type.value) || type.label}</span>
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Multi-line Toggle */}
        <div className="flex items-center justify-between p-3 border rounded-lg bg-gray-50">
          <div className="space-y-0.5">
            <Label className="text-base">{t('multi_line') || 'Multi-line'}</Label>
            <p className="text-xs text-muted-foreground">
              {t('multi_line_desc') || 'Allow multiple lines of text input'}
            </p>
          </div>
          <Switch
            checked={field.properties?.multiline === true}
            onCheckedChange={(checked) => {
              onUpdate({
                properties: {
                  ...field.properties,
                  multiline: checked,
                  textRows: checked ? (field.properties?.textRows || 3) : undefined,
                },
              });
            }}
          />
        </div>

        {/* Rows - only shown when multi-line is enabled */}
        {field.properties?.multiline && (
          <div className="space-y-2">
            <Label>{t('text_rows') || 'Rows'}</Label>
            <Input 
              type="number"
              value={field.properties?.textRows || 3}
              onChange={(e) => onUpdate({ 
                properties: { 
                  ...field.properties, 
                  textRows: e.target.value ? parseInt(e.target.value) : 3 
                } 
              })}
              min={1}
              max={20}
            />
          </div>
        )}

        {/* Placeholder */}
        <div className="space-y-2">
          <Label>{t('placeholder') || 'Placeholder'}</Label>
          <Input 
            value={field.properties?.placeholder || field.placeholder || ''} 
            onChange={(e) => onUpdate({ 
              placeholder: e.target.value,
              watermark: e.target.value,
              properties: { ...field.properties, placeholder: e.target.value } 
            })}
            placeholder={t('enter_placeholder') || 'Enter placeholder text...'} 
          />
        </div>
      </div>
    );
  },
  validationComponent: ({ field, onUpdate }) => {
    const { t } = useI18n();
    
    return (
      <div className="space-y-4">
        {/* Min Length */}
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>{t('min_length') || 'Min Length'}</Label>
            <Input 
              type="number"
              value={field.validation?.minLength || ''}
              onChange={(e) => onUpdate({ 
                validation: { 
                  ...field.validation, 
                  minLength: e.target.value ? parseInt(e.target.value) : undefined 
                } 
              })}
              min={0}
            />
          </div>

          {/* Max Length */}
          <div className="space-y-2">
            <Label>{t('max_length') || 'Max Length'}</Label>
            <Input 
              type="number"
              value={field.validation?.maxLength || ''}
              onChange={(e) => onUpdate({ 
                validation: { 
                  ...field.validation, 
                  maxLength: e.target.value ? parseInt(e.target.value) : undefined 
                } 
              })}
              min={0}
            />
          </div>
        </div>

        {/* Pattern / Regex */}
        <div className="space-y-2">
            <Label>{t('pattern_regex') || 'Regex Pattern'}</Label>
            <Input 
                value={field.validation?.pattern || ''}
                onChange={(e) => onUpdate({ 
                    validation: { ...field.validation, pattern: e.target.value } 
                })}
                placeholder="^[A-Za-z]+$"
                className="font-mono text-sm"
            />
            <p className="text-xs text-muted-foreground">
                {t('regex_pattern_desc') || 'Regular expression for validation'}
            </p>
        </div>
      </div>
    );
  }
};
