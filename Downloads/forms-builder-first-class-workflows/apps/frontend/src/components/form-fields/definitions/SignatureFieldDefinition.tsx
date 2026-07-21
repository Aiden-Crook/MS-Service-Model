import React from 'react';
import { PenTool } from 'lucide-react';
import { FieldDefinition } from '@/lib/field-registry-system';
import { SignatureField } from '../inputs/SignatureField';
import { useI18n } from '@/lib/i18n-context';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export const SignatureFieldDefinition: FieldDefinition = {
  type: 'signature',
  label: 'Signature',
  category: 'advanced',
  icon: PenTool,
  component: SignatureField,
  defaultProperties: {
    width: '100%'
  },
  configComponent: ({ field, onUpdate }) => {
    const { t } = useI18n();
    return (
      <div className="space-y-4">
         <div className="space-y-2">
            <Label>{t('width') || 'Width'}</Label>
            <Input 
                value={field.properties?.width || '100%'}
                onChange={(e) => onUpdate({ properties: { ...field.properties, width: e.target.value } })}
                placeholder="100% or 400px"
            />
         </div>
      </div>
    );
  }
};
