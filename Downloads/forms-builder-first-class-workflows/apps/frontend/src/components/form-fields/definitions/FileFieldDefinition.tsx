import React from 'react';
import { FileUp } from 'lucide-react';
import { FieldDefinition } from '@/lib/field-registry-system';
import { FileField } from '../inputs/FileField';
import { useI18n } from '@/lib/i18n-context';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';

export const FileFieldDefinition: FieldDefinition = {
  type: 'file',
  label: 'File Upload',
  category: 'advanced',
  icon: FileUp,
  component: FileField,
  defaultProperties: {
    multiple: false,
    accept: undefined
  },
  configComponent: ({ field, onUpdate }) => {
    const { t } = useI18n();
    return (
      <div className="space-y-4">
         <div className="space-y-2">
            <Label>{t('accepted_types') || 'Accepted File Types'}</Label>
            <Input 
                value={field.properties?.accept || ''}
                onChange={(e) => onUpdate({ properties: { ...field.properties, accept: e.target.value } })}
                placeholder=".pdf,.doc,.docx,image/*"
            />
            <p className="text-xs text-muted-foreground">Comma-separated list of file extensions or MIME types</p>
         </div>

         <div className="flex items-center justify-between">
            <Label>{t('allow_multiple') || 'Allow Multiple Files'}</Label>
            <Switch 
                checked={field.properties?.multiple || false}
                onCheckedChange={(checked) => onUpdate({ properties: { ...field.properties, multiple: checked } })}
            />
         </div>
      </div>
    );
  },
  validationComponent: undefined
};
