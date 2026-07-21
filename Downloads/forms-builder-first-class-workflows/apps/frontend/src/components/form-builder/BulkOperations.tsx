'use client';

import { useState, useMemo } from 'react';
import { useFormBuilder } from '@/lib/form-builder-context';
import { CheckSquare, Trash2, Copy, Move, Settings, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import { FormField } from '@/types/form-builder';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Input } from '@/components/ui/input';

interface BulkOperationsProps {
  selectedFieldIds: Set<string>;
  onClearSelection: () => void;
}

export function BulkOperations({ selectedFieldIds, onClearSelection }: BulkOperationsProps) {
  const { state, dispatch, duplicateElement, deleteElement } = useFormBuilder();
  const { toast } = useToast();
  const [showBulkEdit, setShowBulkEdit] = useState(false);
  const [bulkSettings, setBulkSettings] = useState({
    required: false,
    applyRequired: false,
    placeholder: '',
    applyPlaceholder: false,
    minLength: '',
    applyMinLength: false,
    maxLength: '',
    applyMaxLength: false,
  });

  const selectedFields = useMemo(() => {
    const fields: Array<{ field: FormField; pageId: string; sectionId: string; columnId: string }> = [];
    
    state.schema.pages.forEach(page => {
      page.sections.forEach(section => {
        section.columns.forEach(column => {
          column.fields.forEach(field => {
            if (selectedFieldIds.has(field.id)) {
              fields.push({
                field,
                pageId: page.id,
                sectionId: section.id,
                columnId: column.id,
              });
            }
          });
        });
      });
    });

    return fields;
  }, [state.schema, selectedFieldIds]);

  const handleBulkDelete = () => {
    if (!confirm(`Delete ${selectedFieldIds.size} selected fields?`)) return;

    selectedFields.forEach(({ field, pageId, sectionId, columnId }) => {
      deleteElement('field', field.id, `${pageId}:${sectionId}:${columnId}`);
    });

    toast({
      title: 'Fields deleted',
      description: `${selectedFieldIds.size} fields have been deleted`,
    });

    onClearSelection();
  };

  const handleBulkDuplicate = () => {
    selectedFields.forEach(({ field }) => {
      duplicateElement('field', field.id);
    });

    toast({
      title: 'Fields duplicated',
      description: `${selectedFieldIds.size} fields have been duplicated`,
    });

    onClearSelection();
  };

  const handleBulkEdit = () => {
    selectedFields.forEach(({ field, pageId, sectionId, columnId }) => {
      const updates: Partial<FormField> = {};

      if (bulkSettings.applyRequired) {
        updates.required = bulkSettings.required;
      }

      if (bulkSettings.applyPlaceholder && bulkSettings.placeholder) {
        updates.placeholder = bulkSettings.placeholder;
      }

      if (bulkSettings.applyMinLength && bulkSettings.minLength) {
        updates.validation = {
          ...field.validation,
          minLength: parseInt(bulkSettings.minLength),
        };
      }

      if (bulkSettings.applyMaxLength && bulkSettings.maxLength) {
        updates.validation = {
          ...field.validation,
          maxLength: parseInt(bulkSettings.maxLength),
        };
      }

      if (Object.keys(updates).length > 0) {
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
      }
    });

    toast({
      title: 'Fields updated',
      description: `${selectedFieldIds.size} fields have been updated`,
    });

    setShowBulkEdit(false);
    onClearSelection();
  };

  if (selectedFieldIds.size === 0) return null;

  return (
    <>
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 bg-white border-2 border-blue-500 rounded-lg shadow-xl z-40 px-4 py-3">
        <div className="flex items-center space-x-4">
          <div className="flex items-center space-x-2">
            <CheckSquare className="h-5 w-5 text-blue-600" />
            <span className="text-sm font-semibold text-gray-900">
              {selectedFieldIds.size} field{selectedFieldIds.size !== 1 ? 's' : ''} selected
            </span>
          </div>

          <div className="h-6 w-px bg-gray-300" />

          <div className="flex items-center space-x-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => setShowBulkEdit(true)}
              className="flex items-center space-x-1"
            >
              <Settings className="h-4 w-4" />
              <span>Edit All</span>
            </Button>

            <Button
              size="sm"
              variant="outline"
              onClick={handleBulkDuplicate}
              className="flex items-center space-x-1"
            >
              <Copy className="h-4 w-4" />
              <span>Duplicate</span>
            </Button>

            <Button
              size="sm"
              variant="outline"
              onClick={handleBulkDelete}
              className="flex items-center space-x-1 text-red-600 hover:text-red-700 hover:bg-red-50"
            >
              <Trash2 className="h-4 w-4" />
              <span>Delete</span>
            </Button>

            <Button
              size="sm"
              variant="ghost"
              onClick={onClearSelection}
              className="flex items-center space-x-1"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>

      {/* Bulk Edit Sheet */}
      <Sheet open={showBulkEdit} onOpenChange={setShowBulkEdit}>
        <SheetContent side="right" className="w-[400px] max-w-[95vw] sm:max-w-[400px]">
          <SheetHeader>
            <SheetTitle>Bulk Edit Fields</SheetTitle>
            <SheetDescription>
              Apply changes to {selectedFieldIds.size} selected field{selectedFieldIds.size !== 1 ? 's' : ''}
            </SheetDescription>
          </SheetHeader>

          <div className="space-y-4 py-4">
            {/* Required */}
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Switch
                  checked={bulkSettings.applyRequired}
                  onCheckedChange={(checked) =>
                    setBulkSettings({ ...bulkSettings, applyRequired: checked })
                  }
                />
                <Label>Set Required</Label>
              </div>
              {bulkSettings.applyRequired && (
                <Switch
                  checked={bulkSettings.required}
                  onCheckedChange={(checked) =>
                    setBulkSettings({ ...bulkSettings, required: checked })
                  }
                />
              )}
            </div>

            {/* Placeholder */}
            <div className="space-y-2">
              <div className="flex items-center space-x-2">
                <Switch
                  checked={bulkSettings.applyPlaceholder}
                  onCheckedChange={(checked) =>
                    setBulkSettings({ ...bulkSettings, applyPlaceholder: checked })
                  }
                />
                <Label>Set Placeholder</Label>
              </div>
              {bulkSettings.applyPlaceholder && (
                <Input
                  value={bulkSettings.placeholder}
                  onChange={(e) =>
                    setBulkSettings({ ...bulkSettings, placeholder: e.target.value })
                  }
                  placeholder="Enter placeholder text"
                />
              )}
            </div>

            {/* Min Length */}
            <div className="space-y-2">
              <div className="flex items-center space-x-2">
                <Switch
                  checked={bulkSettings.applyMinLength}
                  onCheckedChange={(checked) =>
                    setBulkSettings({ ...bulkSettings, applyMinLength: checked })
                  }
                />
                <Label>Set Min Length</Label>
              </div>
              {bulkSettings.applyMinLength && (
                <Input
                  type="number"
                  value={bulkSettings.minLength}
                  onChange={(e) =>
                    setBulkSettings({ ...bulkSettings, minLength: e.target.value })
                  }
                  placeholder="Minimum length"
                />
              )}
            </div>

            {/* Max Length */}
            <div className="space-y-2">
              <div className="flex items-center space-x-2">
                <Switch
                  checked={bulkSettings.applyMaxLength}
                  onCheckedChange={(checked) =>
                    setBulkSettings({ ...bulkSettings, applyMaxLength: checked })
                  }
                />
                <Label>Set Max Length</Label>
              </div>
              {bulkSettings.applyMaxLength && (
                <Input
                  type="number"
                  value={bulkSettings.maxLength}
                  onChange={(e) =>
                    setBulkSettings({ ...bulkSettings, maxLength: e.target.value })
                  }
                  placeholder="Maximum length"
                />
              )}
            </div>
          </div>

          <SheetFooter>
            <Button variant="outline" onClick={() => setShowBulkEdit(false)}>
              Cancel
            </Button>
            <Button onClick={handleBulkEdit}>Apply Changes</Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </>
  );
}
