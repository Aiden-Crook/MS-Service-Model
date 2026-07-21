'use client';

import { useState } from 'react';
import { FormSection } from '@/types/form-builder';
import { Repeat, Plus, Minus } from 'lucide-react';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Button } from '@/components/ui/button';

interface RepeatableSectionConfigProps {
  section: FormSection;
  onUpdate: (updates: Partial<FormSection>) => void;
}

export function RepeatableSectionConfig({ section, onUpdate }: RepeatableSectionConfigProps) {
  const repeatConfig = section.repeatConfig || {
    enabled: false,
    minInstances: 1,
    maxInstances: 10,
    addButtonText: 'Add Another',
    removeButtonText: 'Remove',
    showInstanceNumber: true,
  };

  const [config, setConfig] = useState(repeatConfig);

  const handleSave = () => {
    onUpdate({
      repeatConfig: config,
    });
  };

  const handleToggle = (enabled: boolean) => {
    const newConfig = { ...config, enabled };
    setConfig(newConfig);
    onUpdate({ repeatConfig: newConfig });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <Repeat className="h-5 w-5 text-purple-600" />
          <h3 className="font-semibold">Repeatable Section</h3>
        </div>
        <Switch
          checked={config.enabled}
          onCheckedChange={handleToggle}
        />
      </div>

      {config.enabled && (
        <>
          <div className="p-3 bg-purple-50 border border-purple-200 rounded-lg text-sm text-purple-800">
            Users can add multiple instances of this section (e.g., multiple addresses, phone numbers, etc.)
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Minimum Instances</Label>
              <Input
                type="number"
                min={1}
                value={config.minInstances}
                onChange={(e) => setConfig({ ...config, minInstances: parseInt(e.target.value) || 1 })}
              />
              <p className="text-xs text-gray-500">At least this many must exist</p>
            </div>

            <div className="space-y-2">
              <Label>Maximum Instances</Label>
              <Input
                type="number"
                min={config.minInstances}
                value={config.maxInstances}
                onChange={(e) => setConfig({ ...config, maxInstances: parseInt(e.target.value) || 10 })}
              />
              <p className="text-xs text-gray-500">Users can add up to this many</p>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Add Button Text</Label>
            <Input
              value={config.addButtonText}
              onChange={(e) => setConfig({ ...config, addButtonText: e.target.value })}
              placeholder="e.g., Add Another Address"
            />
          </div>

          <div className="space-y-2">
            <Label>Remove Button Text</Label>
            <Input
              value={config.removeButtonText}
              onChange={(e) => setConfig({ ...config, removeButtonText: e.target.value })}
              placeholder="e.g., Remove"
            />
          </div>

          <div className="flex items-center justify-between">
            <Label>Show Instance Number</Label>
            <Switch
              checked={config.showInstanceNumber}
              onCheckedChange={(checked) => setConfig({ ...config, showInstanceNumber: checked })}
            />
          </div>

          <Button onClick={handleSave} className="w-full">
            Save Configuration
          </Button>

          {/* Preview */}
          <div className="p-4 bg-gray-50 border border-gray-200 rounded-lg space-y-3">
            <Label className="text-xs text-gray-500">Preview</Label>
            
            <div className="space-y-2">
              {[1, 2].map((num) => (
                <div key={num} className="p-3 bg-white border border-gray-300 rounded relative">
                  {config.showInstanceNumber && (
                    <div className="absolute -top-2 -left-2 w-6 h-6 bg-purple-600 text-white rounded-full flex items-center justify-center text-xs font-bold">
                      {num}
                    </div>
                  )}
                  <div className="text-sm text-gray-600">
                    {section.title || section.name} #{num}
                  </div>
                  {num > config.minInstances && (
                    <button className="absolute top-2 right-2 text-red-600 text-xs flex items-center space-x-1">
                      <Minus className="h-3 w-3" />
                      <span>{config.removeButtonText}</span>
                    </button>
                  )}
                </div>
              ))}
            </div>

            <button className="w-full py-2 border-2 border-dashed border-purple-300 text-purple-600 rounded hover:bg-purple-50 transition-colors flex items-center justify-center space-x-2">
              <Plus className="h-4 w-4" />
              <span>{config.addButtonText}</span>
            </button>
          </div>
        </>
      )}
    </div>
  );
}
