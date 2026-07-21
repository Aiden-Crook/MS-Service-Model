import React from 'react';
import { GitBranch } from 'lucide-react';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { FormCondition } from '@/types/form-builder';

interface ConditionIndicatorProps {
  conditions: FormCondition[];
}

export function ConditionIndicator({ conditions }: ConditionIndicatorProps) {
  if (!conditions || conditions.length === 0) return null;

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <div className="cursor-help text-amber-500 hover:text-amber-600 p-1 rounded hover:bg-amber-50 mr-1 border-r border-gray-100 flex items-center justify-center">
            <GitBranch className="h-4 w-4" />
          </div>
        </TooltipTrigger>
        <TooltipContent side="bottom" className="max-w-xs bg-popover text-popover-foreground border shadow-md">
          <div className="text-xs">
            <div className="font-semibold mb-2 pb-1 border-b">Conditions ({conditions.length})</div>
            <ul className="space-y-2">
              {conditions.map((condition, idx) => (
                <li key={idx} className="flex flex-col gap-0.5">
                  <div className="font-medium text-primary">
                    {condition.type ? condition.type.toUpperCase() : 'ACTION'}
                  </div>
                  <div className="text-muted-foreground pl-2 border-l-2 border-muted">
                    {condition.rules?.length || 0} rule(s) match
                    {condition.rules && condition.rules.length > 0 && (
                        <div className="mt-1 opacity-80">
                            {condition.rules.slice(0, 3).map((rule, rIdx) => (
                                <div key={rIdx} className="truncate">
                                    • {rule.field} {rule.operator} {String(rule.value)}
                                </div>
                            ))}
                            {condition.rules.length > 3 && <div>...</div>}
                        </div>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
