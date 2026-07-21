import React from 'react';
import { WorkflowAction } from '@/types/form-builder';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

interface GotoConfigProps {
  action: WorkflowAction;
  onChange: (updates: Partial<WorkflowAction>) => void;
  allActions?: WorkflowAction[];
}

export function GotoConfig({ action, onChange, allActions = [] }: GotoConfigProps) {
  const targetStepId = action.config.targetStepId;

  // Flatten actions to get a list of selectable steps
  const flattenActions = (actions: WorkflowAction[]): WorkflowAction[] => {
    let result: WorkflowAction[] = [];
    actions.forEach(a => {
      result.push(a);
      if (a.children) result = [...result, ...flattenActions(a.children)];
      if (a.elseChildren) result = [...result, ...flattenActions(a.elseChildren)];
    });
    return result;
  };

  const allSteps = flattenActions(allActions).filter(a => a.id !== action.id);

  return (
    <div className="space-y-4">
      <div>
        <Label>Target Step</Label>
        <Select
          value={targetStepId || ''}
          onValueChange={(value) => onChange({ config: { ...action.config, targetStepId: value } })}
        >
          <SelectTrigger>
            <SelectValue placeholder="Select a step to go to" />
          </SelectTrigger>
          <SelectContent>
            {allSteps.map(step => (
              <SelectItem key={step.id} value={step.id}>
                <div className="flex items-center gap-2">
                  <span className="font-medium">{step.config.title || step.type.replace(/_/g, ' ')}</span>
                  <span className="text-xs text-gray-400">({step.id})</span>
                </div>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="text-xs text-gray-500 mt-1">
          Select the step where the workflow should jump to. Usually used to go back to a previous step.
        </p>
      </div>
    </div>
  );
}
