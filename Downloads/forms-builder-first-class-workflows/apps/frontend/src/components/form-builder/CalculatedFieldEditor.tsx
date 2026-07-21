'use client';

import { useState } from 'react';
import { FormField } from '@/types/form-builder';
import { Calculator, Plus, X } from 'lucide-react';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';

interface CalculatedFieldEditorProps {
  field: FormField;
  allFields: FormField[];
  onUpdate: (updates: Partial<FormField>) => void;
}

type CalculationType = 'formula' | 'sum' | 'average' | 'min' | 'max' | 'count' | 'concat';

const CALCULATION_TYPES: Array<{ value: CalculationType; label: string; description: string }> = [
  { value: 'formula', label: 'Custom Formula', description: 'Write a custom JavaScript expression' },
  { value: 'sum', label: 'Sum', description: 'Add multiple field values' },
  { value: 'average', label: 'Average', description: 'Calculate average of field values' },
  { value: 'min', label: 'Minimum', description: 'Find the smallest value' },
  { value: 'max', label: 'Maximum', description: 'Find the largest value' },
  { value: 'count', label: 'Count', description: 'Count non-empty fields' },
  { value: 'concat', label: 'Concatenate', description: 'Join text fields together' },
];

const OPERATORS = [
  { value: '+', label: 'Add (+)' },
  { value: '-', label: 'Subtract (-)' },
  { value: '*', label: 'Multiply (×)' },
  { value: '/', label: 'Divide (÷)' },
  { value: '%', label: 'Modulo (%)' },
];

export function CalculatedFieldEditor({ field, allFields, onUpdate }: CalculatedFieldEditorProps) {
  const calculation = field.properties?.calculation || { enabled: false, type: 'formula' as CalculationType };
  const [calculationType, setCalculationType] = useState<CalculationType>(
    calculation.type || 'formula'
  );
  const [formula, setFormula] = useState(calculation.formula || '');
  const [selectedFields, setSelectedFields] = useState<string[]>(calculation.fields || []);
  const [separator, setSeparator] = useState(calculation.separator || ' ');

  // Filter numeric fields for mathematical operations
  const numericFields = allFields.filter(f => 
    ['numeric', 'number'].includes(f.type) || f.dataType === 'number'
  );

  const textFields = allFields.filter(f => 
    ['text', 'email', 'url', 'textarea'].includes(f.type)
  );

  const handleSave = () => {
    const calculationConfig: any = {
      type: calculationType,
      enabled: true,
    };

    if (calculationType === 'formula') {
      calculationConfig.formula = formula;
    } else if (calculationType === 'concat') {
      calculationConfig.fields = selectedFields;
      calculationConfig.separator = separator;
    } else {
      calculationConfig.fields = selectedFields;
    }

    onUpdate({
      properties: {
        ...field.properties,
        calculation: calculationConfig,
        readOnly: true, // Calculated fields should be read-only
      },
    });
  };

  const handleAddField = (fieldName: string) => {
    if (!selectedFields.includes(fieldName)) {
      setSelectedFields([...selectedFields, fieldName]);
    }
  };

  const handleRemoveField = (fieldName: string) => {
    setSelectedFields(selectedFields.filter(f => f !== fieldName));
  };

  const insertFieldIntoFormula = (fieldName: string) => {
    setFormula(formula + `{{${fieldName}}}`);
  };

  const generateFormulaPreview = () => {
    switch (calculationType) {
      case 'sum':
        return selectedFields.map(f => `{{${f}}}`).join(' + ');
      case 'average':
        return `(${selectedFields.map(f => `{{${f}}}`).join(' + ')}) / ${selectedFields.length}`;
      case 'min':
        return `Math.min(${selectedFields.map(f => `{{${f}}}`).join(', ')})`;
      case 'max':
        return `Math.max(${selectedFields.map(f => `{{${f}}}`).join(', ')})`;
      case 'count':
        return `[${selectedFields.map(f => `{{${f}}}`).join(', ')}].filter(v => v).length`;
      case 'concat':
        return selectedFields.map(f => `{{${f}}}`).join(` "${separator}" `);
      default:
        return formula;
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center space-x-2 text-blue-600">
        <Calculator className="h-5 w-5" />
        <h3 className="font-semibold">Calculated Field</h3>
      </div>

      {/* Calculation Type */}
      <div className="space-y-2">
        <Label>Calculation Type</Label>
        <Select value={calculationType} onValueChange={(v) => setCalculationType(v as CalculationType)}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {CALCULATION_TYPES.map((type) => (
              <SelectItem key={type.value} value={type.value}>
                <div>
                  <div className="font-medium">{type.label}</div>
                  <div className="text-xs text-gray-500">{type.description}</div>
                </div>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Custom Formula */}
      {calculationType === 'formula' && (
        <div className="space-y-2">
          <Label>Formula</Label>
          <Textarea
            value={formula}
            onChange={(e) => setFormula(e.target.value)}
            placeholder="e.g., {{price}} * {{quantity}} * 1.1"
            rows={3}
            className="font-mono text-sm"
          />
          <div className="text-xs text-gray-500">
            Use {'{{'} fieldName {'}}'}  to reference other fields. Supports JavaScript expressions.
          </div>
          
          {/* Quick Insert Fields */}
          <div className="flex flex-wrap gap-1">
            {numericFields.map((f) => (
              <button
                key={f.id}
                onClick={() => insertFieldIntoFormula(f.name)}
                className="text-xs px-2 py-1 bg-gray-100 hover:bg-gray-200 rounded border border-gray-300"
              >
                + {f.label || f.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Field Selection for other types */}
      {calculationType !== 'formula' && (
        <div className="space-y-2">
          <Label>Select Fields</Label>
          <Select onValueChange={handleAddField}>
            <SelectTrigger>
              <SelectValue placeholder="Add a field..." />
            </SelectTrigger>
            <SelectContent>
              {(calculationType === 'concat' ? textFields : numericFields).map((f) => (
                <SelectItem key={f.id} value={f.name} disabled={selectedFields.includes(f.name)}>
                  {f.label || f.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Selected Fields */}
          {selectedFields.length > 0 && (
            <div className="space-y-1">
              {selectedFields.map((fieldName, index) => {
                const fieldInfo = allFields.find(f => f.name === fieldName);
                return (
                  <div
                    key={fieldName}
                    className="flex items-center justify-between p-2 bg-gray-50 rounded border border-gray-200"
                  >
                    <span className="text-sm">
                      {index + 1}. {fieldInfo?.label || fieldName}
                    </span>
                    <button
                      onClick={() => handleRemoveField(fieldName)}
                      className="text-red-600 hover:text-red-700"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Separator for concatenation */}
      {calculationType === 'concat' && (
        <div className="space-y-2">
          <Label>Separator</Label>
          <Input
            value={separator}
            onChange={(e) => setSeparator(e.target.value)}
            placeholder="e.g., space, comma, dash"
          />
        </div>
      )}

      {/* Formula Preview */}
      {(selectedFields.length > 0 || formula) && (
        <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg">
          <Label className="text-xs text-blue-700 mb-1 block">Formula Preview</Label>
          <code className="text-sm text-blue-900 font-mono break-all">
            {generateFormulaPreview()}
          </code>
        </div>
      )}

      {/* Save Button */}
      <Button onClick={handleSave} className="w-full">
        Save Calculation
      </Button>

      {/* Help Text */}
      <div className="text-xs text-gray-500 space-y-1">
        <p><strong>Examples:</strong></p>
        <ul className="list-disc list-inside space-y-1 ml-2">
          <li>Sum: Add price + tax + shipping</li>
          <li>Formula: {'{{'} price {'}}'}  * {'{{'} quantity {'}}'} * 1.1</li>
          <li>Concat: Combine firstName + " " + lastName</li>
        </ul>
      </div>
    </div>
  );
}
