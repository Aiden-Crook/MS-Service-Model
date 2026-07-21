import React from 'react';
import { Star } from 'lucide-react';
import { FieldDefinition } from '@/lib/field-registry-system';
import { RatingField } from '../inputs/RatingField';
import { useI18n } from '@/lib/i18n-context';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export const RatingFieldDefinition: FieldDefinition = {
  type: 'rating',
  label: 'Rating',
  category: 'advanced',
  icon: Star,
  component: RatingField,
  defaultProperties: {
    maxRating: 5
  },
  configComponent: ({ field, onUpdate }) => {
    const { t } = useI18n();
    return (
      <div className="space-y-4">
         <div className="space-y-2">
            <Label>{t('max_rating') || 'Max Rating'}</Label>
            <Input 
                type="number"
                min={1}
                max={10}
                value={field.properties?.maxRating || 5}
                onChange={(e) => {
                  const val = parseInt(e.target.value);
                  const cappedVal = isNaN(val) ? 5 : Math.max(1, Math.min(10, val));
                  onUpdate({ properties: { ...field.properties, maxRating: cappedVal } });
                }}
            />
         </div>
      </div>
    );
  }
};
