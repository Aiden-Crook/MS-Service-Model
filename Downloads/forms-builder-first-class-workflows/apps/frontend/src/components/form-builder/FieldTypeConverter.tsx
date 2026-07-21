'use client';

import { useState } from 'react';
import { FormField, FieldType } from '@/types/form-builder';
import { useFormBuilder } from '@/lib/form-builder-context';
import { useToast } from '@/components/ui/use-toast';
import { fieldRegistrySystem } from '@/lib/field-registry-system';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { AlertTriangle, ArrowRight } from 'lucide-react';

interface FieldTypeConverterProps {
  field: FormField;
  pageId: string;
  sectionId: string;
  columnId: string;
  isOpen: boolean;
  onClose: () => void;
}

// Compatible field type conversions
const CONVERSION_MAP: Partial<Record<FieldType, FieldType[]>> = {
  text: ['email', 'url', 'phone', 'password', 'textarea', 'numeric'],
  email: ['text', 'url'],
  url: ['text', 'email'],
  phone: ['text', 'numeric'],
  password: ['text'],
  textarea: ['text'],
  numeric: ['text', 'phone'],
  select: ['radio', 'multiselect'],
  multiselect: ['select', 'checkbox'],
  radio: ['select', 'checkbox'],
  checkbox: ['multiselect', 'radio'],
  date: ['text'],
  file: ['image'],
  image: ['file'],
  // Add more conversions as needed
};

export function FieldTypeConverter({
  field,
  pageId,
  sectionId,
  columnId,
  isOpen,
  onClose,
}: FieldTypeConverterProps) {
  const { dispatch } = useFormBuilder();
  const { toast } = useToast();
  const [selectedType, setSelectedType] = useState<FieldType | null>(null);

  const compatibleTypes = CONVERSION_MAP[field.type] || [];
  const allFieldTypes = fieldRegistrySystem.getAll();

  const handleConvert = () => {
    if (!selectedType) return;

    // Preserve compatible properties
    const updates: Partial<FormField> = {
      type: selectedType,
    };

    // Handle special conversions
    if (field.type === 'select' && selectedType === 'radio') {
      // Options are preserved automatically
    } else if (field.type === 'multiselect' && selectedType === 'checkbox') {
      // Options are preserved automatically
    } else if (['text', 'email', 'url', 'phone'].includes(field.type) && selectedType === 'textarea') {
      // Preserve validation
    } else if (field.type === 'textarea' && ['text', 'email', 'url'].includes(selectedType)) {
      // May need to adjust validation
      if (updates.validation && updates.validation.maxLength && updates.validation.maxLength > 500) {
        updates.validation = { ...updates.validation, maxLength: 500 };
      }
    }

    // Clear incompatible properties
    if (!['select', 'multiselect', 'radio', 'checkbox'].includes(selectedType)) {
      updates.properties = { ...field.properties, options: undefined };
    }

    dispatch({
      type: 'UPDATE_FIELD',
      payload: {
        pageId,
        sectionId,
        columnId,
        fieldId: field.id,
        updates,
      },
    });

    toast({
      title: 'Field type converted',
      description: `Changed from ${field.type} to ${selectedType}`,
    });

    onClose();
  };

  const getFieldIcon = (type: FieldType) => {
    const fieldDef = allFieldTypes.find(f => f.type === type);
    if (fieldDef && fieldDef.icon) {
      const Icon = fieldDef.icon;
      return <Icon className="h-4 w-4" />;
    }
    return null;
  };

  const getFieldLabel = (type: FieldType) => {
    const fieldDef = allFieldTypes.find(f => f.type === type);
    return fieldDef?.label || type;
  };

  return (
    <Sheet open={isOpen} onOpenChange={onClose}>
      <SheetContent side="right" className="w-[500px] max-w-[95vw] sm:max-w-[500px]">
        <SheetHeader>
          <SheetTitle>Convert Field Type</SheetTitle>
          <SheetDescription>
            Convert "{field.label || field.name}" to a different field type
          </SheetDescription>
        </SheetHeader>

        <div className="py-4">
          {/* Current Type */}
          <div className="mb-4 p-3 bg-gray-50 rounded-lg border border-gray-200">
            <Label className="text-xs text-gray-500 mb-1 block">Current Type</Label>
            <div className="flex items-center space-x-2">
              {getFieldIcon(field.type)}
              <span className="font-medium capitalize">{getFieldLabel(field.type)}</span>
            </div>
          </div>

          <div className="flex items-center justify-center my-4">
            <ArrowRight className="h-5 w-5 text-gray-400" />
          </div>

          {/* Compatible Types */}
          <div>
            <Label className="text-xs text-gray-500 mb-2 block">Convert To</Label>
            {compatibleTypes.length > 0 ? (
              <div className="grid grid-cols-2 gap-2">
                {compatibleTypes.map((type) => (
                  <button
                    key={type}
                    onClick={() => setSelectedType(type)}
                    className={`p-3 border-2 rounded-lg transition-all text-left ${
                      selectedType === type
                        ? 'border-blue-500 bg-blue-50'
                        : 'border-gray-200 hover:border-blue-300 hover:bg-gray-50'
                    }`}
                  >
                    <div className="flex items-center space-x-2">
                      {getFieldIcon(type)}
                      <span className="text-sm font-medium capitalize">{getFieldLabel(type)}</span>
                    </div>
                  </button>
                ))}
              </div>
            ) : (
              <div className="p-4 bg-yellow-50 border border-yellow-200 rounded-lg flex items-start space-x-2">
                <AlertTriangle className="h-5 w-5 text-yellow-600 flex-shrink-0 mt-0.5" />
                <div className="text-sm text-yellow-800">
                  <p className="font-medium mb-1">No compatible conversions</p>
                  <p className="text-xs">
                    This field type cannot be automatically converted. You may need to create a new field instead.
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Warning */}
          {selectedType && (
            <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
              <p className="text-xs text-blue-800">
                <strong>Note:</strong> Some properties may be lost or adjusted during conversion. Review the field after converting.
              </p>
            </div>
          )}
        </div>

        <SheetFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={handleConvert} disabled={!selectedType}>
            Convert Field
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
