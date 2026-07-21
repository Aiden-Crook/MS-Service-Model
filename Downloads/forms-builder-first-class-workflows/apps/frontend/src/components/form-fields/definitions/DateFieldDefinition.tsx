import { FieldDefinition } from '@/lib/field-registry-system';
import { DateField } from '@/components/form-fields/inputs/DateField';
import { Calendar, Clock } from 'lucide-react';
import { useI18n } from '@/lib/i18n-context';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

const DATE_TYPES = [
  { value: 'date', label: 'Date', icon: Calendar },
  { value: 'time', label: 'Time', icon: Clock },
  { value: 'datetime', label: 'Date & Time', icon: Clock },
] as const;

export const DateFieldDefinition: FieldDefinition = {
  type: 'date',
  label: 'Date',
  category: 'basic',
  icon: Calendar,
  component: DateField,
  defaultProperties: {
    dateType: 'date',
  },
  configComponent: ({ field, onUpdate }) => {
    const { t } = useI18n();
    const currentDateType = (field.properties?.dateType as any) || field.type || 'date';

    const handleDateTypeChange = (newType: string) => {
      onUpdate({
        properties: {
          ...field.properties,
          dateType: newType as any,
        },
      });
    };

    return (
      <div className="space-y-4">
        {/* Date Type */}
        <div className="space-y-2">
          <Label>{t('date_type') || 'Date Type'}</Label>
          <Select value={currentDateType} onValueChange={handleDateTypeChange}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {DATE_TYPES.map((type) => (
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

        <div className="space-y-2">
           <Label>{t('placeholder') || 'Placeholder'}</Label>
           <Input 
             value={field.placeholder || ''} 
             onChange={(e) => onUpdate({ 
               placeholder: e.target.value,
               watermark: e.target.value,
               properties: { ...field.properties, placeholder: e.target.value } 
             })}
           />
        </div>
      </div>
    );
  },
  validationComponent: ({ field, onUpdate }) => {
    const { t } = useI18n();
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>{t('min_date') || 'Min Date'}</Label>
            <Input 
              type="date"
              value={field.validation?.minDate || ''}
              onChange={(e) => onUpdate({ 
                validation: { ...field.validation, minDate: e.target.value } 
              })}
            />
          </div>
          <div className="space-y-2">
            <Label>{t('max_date') || 'Max Date'}</Label>
            <Input 
              type="date"
              value={field.validation?.maxDate || ''}
              onChange={(e) => onUpdate({ 
                validation: { ...field.validation, maxDate: e.target.value } 
              })}
            />
          </div>
        </div>
      </div>
    );
  }
};
