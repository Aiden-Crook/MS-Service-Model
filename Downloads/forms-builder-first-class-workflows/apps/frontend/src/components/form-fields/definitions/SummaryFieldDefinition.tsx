import { ClipboardList } from 'lucide-react';
import { SummaryField } from '../inputs/SummaryField';
import { FieldDefinition } from '@/lib/field-registry-system';

export const SummaryFieldDefinition: FieldDefinition = {
  type: 'summary',
  label: 'Form Summary',
  category: 'special',
  icon: ClipboardList,
  component: SummaryField,
  defaultProperties: {
    width: '100%',
  },
  configComponent: () => {
    return (
      <div className="p-4 bg-blue-50 border border-blue-100 rounded-lg">
        <p className="text-sm text-blue-800">
          This field displays a visual summary of all questions in the form, showing which ones have been answered and which are outstanding.
        </p>
      </div>
    );
  }
};
