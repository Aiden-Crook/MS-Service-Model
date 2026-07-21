import React from 'react';
import { FormField } from '@/types/form-builder';
import { useFormBuilder } from '@/lib/form-builder-context';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ArrowRight, Eye, GitBranch } from 'lucide-react';

interface DependenciesListProps {
  fieldId: string;
}

export function DependenciesList({ fieldId }: DependenciesListProps) {
  const { state, dispatch } = useFormBuilder();
  const schema = state.schema;

  const findDependencies = () => {
    const dependencies: { source: FormField; type: string; details: string }[] = [];

    const checkConditions = (conditions: any[] | undefined, sourceField: FormField) => {
      if (!conditions) return;
      conditions.forEach(condition => {
        // Legacy
        if (condition.fieldId === fieldId) {
            dependencies.push({
                source: sourceField,
                type: 'Legacy Condition',
                details: `${condition.type || 'Action'} when value ${condition.operator} ${condition.value}`
            });
        }
        
        // Rules based
        if (condition.rules) {
            condition.rules.forEach((rule: any) => {
                if (rule.field === fieldId) {
                     dependencies.push({
                        source: sourceField,
                        type: 'Logic Rule',
                        details: `${condition.type || 'Action'} when this field ${rule.operator} ${rule.value}`
                    });
                }
            });
        }
      });
    };

    schema.pages.forEach(page => {
      page.sections.forEach(section => {
        section.columns.forEach(column => {
          column.fields.forEach(field => {
             // Don't check the field itself (though recursive dependency shouldn't happen)
             if (field.id !== fieldId) {
                checkConditions(field.conditions, field);
             }
          });
        });
      });
    });

    return dependencies;
  };

  const dependencies = findDependencies();

  if (dependencies.length === 0) {
    return (
        <div className="p-8 text-center border-2 border-dashed rounded-lg">
            <div className="mx-auto w-12 h-12 rounded-full bg-muted flex items-center justify-center mb-3">
                <GitBranch className="h-6 w-6 text-muted-foreground" />
            </div>
            <p className="text-muted-foreground text-sm font-medium">No dependencies found</p>
            <p className="text-muted-foreground/60 text-xs mt-1">
                No other fields currently have conditions depending on this field.
            </p>
        </div>
    );
  }

  return (
    <div className="space-y-4">
        <div className="flex items-center justify-between">
            <h3 className="text-sm font-medium">Depending Fields ({dependencies.length})</h3>
        </div>
        <div className="space-y-3">
            {dependencies.map((dep, idx) => (
                <Card key={idx} className="bg-card hover:bg-accent/5 transition-colors border-muted">
                    <CardContent className="p-3">
                        <div className="flex items-center justify-between mb-2">
                            <span className="font-medium text-sm flex items-center gap-2">
                                <GitBranch className="h-3.5 w-3.5 text-primary" />
                                {dep.source.label || dep.source.name}
                            </span>
                            <Badge variant="secondary" className="text-[10px] uppercase">{dep.source.type}</Badge>
                        </div>
                        
                        <div className="text-xs text-muted-foreground pl-5.5 relative mb-3">
                            <div className="absolute left-1.5 top-0 bottom-0 w-px bg-border"></div>
                            <div className="flex items-start gap-1.5">
                                <span className="mt-0.5">•</span>
                                <span>{dep.details}</span>
                            </div>
                        </div>

                        <div className="flex justify-end pt-2 border-t border-dashed">
                             <button 
                                onClick={() => dispatch({ type: 'SELECT_ELEMENT', payload: { type: 'field', id: dep.source.id } })}
                                className="text-xs font-medium text-primary hover:text-primary/80 hover:underline flex items-center gap-1.5 transition-colors"
                             >
                                <Eye className="h-3 w-3" />
                                Jump to Field
                             </button>
                        </div>
                    </CardContent>
                </Card>
            ))}
        </div>
    </div>
  );
}
