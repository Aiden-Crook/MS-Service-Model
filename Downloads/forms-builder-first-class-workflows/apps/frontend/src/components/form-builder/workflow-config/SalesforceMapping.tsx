import React, { useState, useEffect } from 'react';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { InputWithVariables } from '../InputWithVariables';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Loader2, Plus, Trash2 } from 'lucide-react';
import { FormVariable } from '@/types/form-builder';
import { api } from '@/lib/api';

interface SalesforceMappingProps {
  integrationId: string;
  objectName: string;
  value: string; // JSON string of mapping
  onChange: (value: string) => void;
  variables: FormVariable[];
}

interface Field {
  name: string;
  label: string;
  type: string;
  required: boolean;
}

interface MappingRow {
  id: string;
  field: string;
  value: string;
}

export function SalesforceMapping({ integrationId, objectName, value, onChange, variables }: SalesforceMappingProps) {
  const [fields, setFields] = useState<Field[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [mappings, setMappings] = useState<MappingRow[]>([]);
  const [error, setError] = useState<string | null>(null);

  // Load fields when object changes
  useEffect(() => {
    if (!integrationId || !objectName) return;

    const fetchFields = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const response = await api.get(`/integrations/${integrationId}/objects/${objectName}/fields`);
        setFields(response.data);
      } catch (err: any) {
        console.error('Failed to fetch fields:', err);
        setError('Failed to load fields');
      } finally {
        setIsLoading(false);
      }
    };

    fetchFields();
  }, [integrationId, objectName]);

  // Parse initial value
  useEffect(() => {
    try {
      if (!value) {
        setMappings([]);
        return;
      }
      const parsed = JSON.parse(value);
      const newMappings = Object.entries(parsed).map(([field, val]) => ({
        id: Math.random().toString(36).substr(2, 9),
        field,
        value: val as string
      }));
      setMappings(newMappings);
    } catch (e) {
      console.error('Failed to parse mapping JSON', e);
      setMappings([]);
    }
  }, [value]); // Only run when value prop genuinely changes from outside (usually on mount or reset)
  // Note: We need to be careful not to create an infinite loop if we update parent, which updates prop, which updates state...
  // To avoid this, we can just rely on internal state for the UI and only call onChange when user interacts.
  // However, the parent might be the source of truth.
  // Let's check if the prop value matches our current state to avoid re-parsing.
  // Actually, let's NOT listen to `value` in useEffect after mount, or only if it's drastically different.
  // A better pattern: Initialize state from prop, then only update prop on change. 
  // If prop changes externally (e.g. undo/redo), we need to update state.
  // We can do deep comparison or just trust the parent sends the latest.
  
  // Let's use a ref to track if the update is coming from us
  const isInternalUpdate = React.useRef(false);

  useEffect(() => {
    if (isInternalUpdate.current) {
      isInternalUpdate.current = false;
      return;
    }

    try {
      if (!value) {
        setMappings([]);
        return;
      }
      const parsed = JSON.parse(value);
      const currentJson = JSON.stringify(mappings.reduce((acc, row) => ({ ...acc, [row.field]: row.value }), {}));
      
      // specific check to avoid re-rendering if logically equivalent
      if (JSON.stringify(parsed) === currentJson) return;

      const newMappings = Object.entries(parsed).map(([field, val]) => ({
        id: Math.random().toString(36).substr(2, 9),
        field,
        value: val as string
      }));
      setMappings(newMappings);
    } catch (e) {
      // If invalid JSON, maybe just ignore or clear
    }
  }, [value]);


  const updateParent = (newMappings: MappingRow[]) => {
    isInternalUpdate.current = true;
    const mappingObject = newMappings.reduce((acc, row) => {
      if (row.field) {
        acc[row.field] = row.value;
      }
      return acc;
    }, {} as Record<string, string>);
    onChange(JSON.stringify(mappingObject, null, 2));
  };

  const addRow = () => {
    const newRow = { id: Math.random().toString(36).substr(2, 9), field: '', value: '' };
    const newMappings = [...mappings, newRow];
    setMappings(newMappings);
    // Don't update parent yet until they select something, or maybe we should?
    // If we update parent with empty field, it might be ignored by reduce above.
  };

  const removeRow = (id: string) => {
    const newMappings = mappings.filter(m => m.id !== id);
    setMappings(newMappings);
    updateParent(newMappings);
  };

  const updateRow = (id: string, key: 'field' | 'value', val: string) => {
    const newMappings = mappings.map(m => 
      m.id === id ? { ...m, [key]: val } : m
    );
    setMappings(newMappings);
    updateParent(newMappings);
  };

  if (!objectName) return null;

  return (
    <div className="space-y-3 border rounded-md p-4 bg-slate-50">
      <div className="flex items-center justify-between">
        <Label className="text-sm font-medium">Field Mapping</Label>
        {isLoading && <Loader2 className="h-4 w-4 animate-spin text-slate-500" />}
      </div>
      
      {error && <div className="text-red-500 text-xs">{error}</div>}

      <div className="space-y-2">
        {mappings.map((row) => (
          <div key={row.id} className="flex gap-2 items-start">
            <div className="w-1/3 min-w-[150px]">
              <Select 
                value={row.field} 
                onValueChange={(val) => updateRow(row.id, 'field', val)}
              >
                <SelectTrigger className="bg-white">
                  <SelectValue placeholder="Select Field" />
                </SelectTrigger>
                <SelectContent>
                  {fields.map(f => (
                    <SelectItem key={f.name} value={f.name}>
                      {f.label} {f.required && '*'}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex-1">
              <InputWithVariables
                value={row.value}
                onChange={(val) => updateRow(row.id, 'value', val)}
                variables={variables}
                placeholder="Value"
                className="bg-white"
              />
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="text-slate-400 hover:text-red-500"
              onClick={() => removeRow(row.id)}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        ))}
      </div>

      <Button
        variant="outline"
        size="sm"
        onClick={addRow}
        className="w-full border-dashed gap-2 text-slate-600"
      >
        <Plus className="h-4 w-4" /> Add Field
      </Button>
    </div>
  );
}
