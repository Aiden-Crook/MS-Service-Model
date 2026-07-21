import React from 'react';
import { FieldDefinition } from '@/lib/field-registry-system';
import { FieldComponentProps } from '@/components/form-fields/types';
import { useFieldProps } from '@/components/form-fields/useFieldProps';
import { Layout, GripVertical } from 'lucide-react';
import { useI18n } from '@/lib/i18n-context';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';

// Component for Section Field (Visual Grouping)
const SectionField: React.FC<FieldComponentProps> = (props) => {
  const { field } = props;
  const { commonProps } = useFieldProps(props);
  
  return (
    <div className={cn("py-4 border-b border-border mb-4", commonProps.className)}>
      <h3 className="text-lg font-semibold text-foreground">
        {field.label}
      </h3>
      {field.helpText && (
        <p className="text-sm text-muted-foreground mt-1">{field.helpText}</p>
      )}
    </div>
  );
};

export const SectionFieldDefinition: FieldDefinition = {
  type: 'section',
  label: 'Section (Sub-header)',
  category: 'layout',
  icon: Layout,
  component: SectionField,
  defaultProperties: {
    hideLabel: false
  },
  configComponent: ({ field, onUpdate }) => {
    const { t } = useI18n();
    return (
      <div className="space-y-4">
        <div className="space-y-2">
          <Label>{t('title') || 'Title'}</Label>
          <Input 
            value={field.label || ''}
            onChange={(e) => onUpdate({ label: e.target.value })}
          />
        </div>
        <div className="space-y-2">
           <Label>{t('description') || 'Description'}</Label>
           <Input 
             value={field.helpText || ''}
             onChange={(e) => onUpdate({ helpText: e.target.value })}
           />
        </div>
      </div>
    );
  }
};
