import React, { useMemo } from 'react';
import { FormSchema, FormPage, FormSection, FormColumn, FormField } from '@/types/form-builder';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { ArrowRight, Plus, Minus, Edit2 } from 'lucide-react';

interface SchemaDiffViewerProps {
  oldSchema?: FormSchema;
  newSchema: FormSchema;
  className?: string;
}

type ChangeType = 'added' | 'removed' | 'modified';

interface DiffItem {
  type: ChangeType;
  path: string;
  label: string;
  oldValue?: any;
  newValue?: any;
  description: string;
}

export function SchemaDiffViewer({ oldSchema, newSchema, className }: SchemaDiffViewerProps) {
  const changes = useMemo(() => {
    if (!oldSchema) return [];
    return calculateDiff(oldSchema, newSchema);
  }, [oldSchema, newSchema]);

  if (!oldSchema) {
    return (
      <div className="p-4 text-center text-gray-500 bg-gray-50 rounded-lg border border-dashed">
        <p className="font-medium">Initial Version</p>
        <p className="text-xs mt-1">This is the first version of the form.</p>
      </div>
    );
  }

  if (changes.length === 0) {
    return (
      <div className="p-4 text-center text-gray-500">
        No changes detected between these versions.
      </div>
    );
  }

  return (
    <ScrollArea className={cn("h-[400px] pr-4", className)}>
      <div className="space-y-3">
        {changes.map((change, index) => (
          <Card key={index} className="p-3 text-sm border-l-4" style={{ 
            borderLeftColor: change.type === 'added' ? '#22c55e' : 
                           change.type === 'removed' ? '#ef4444' : '#eab308' 
          }}>
            <div className="flex items-start justify-between">
              <div className="space-y-1">
                <div className="flex items-center space-x-2">
                  <Badge variant={
                    change.type === 'added' ? 'default' : 
                    change.type === 'removed' ? 'destructive' : 'secondary'
                  } className={cn(
                    change.type === 'added' && "bg-green-600 hover:bg-green-700",
                    change.type === 'modified' && "bg-yellow-500 hover:bg-yellow-600 text-white"
                  )}>
                    {change.type === 'added' && <Plus className="h-3 w-3 mr-1" />}
                    {change.type === 'removed' && <Minus className="h-3 w-3 mr-1" />}
                    {change.type === 'modified' && <Edit2 className="h-3 w-3 mr-1" />}
                    {change.type.toUpperCase()}
                  </Badge>
                  <span className="font-medium text-gray-900">{change.label}</span>
                </div>
                <p className="text-gray-600">{change.description}</p>
                
                {change.type === 'modified' && (
                   <div className="mt-2 flex items-center space-x-2 text-xs bg-gray-50 p-2 rounded">
                     <span className="text-red-600 line-through truncate max-w-[150px]">
                       {formatValue(change.oldValue)}
                     </span>
                     <ArrowRight className="h-3 w-3 text-gray-400 flex-shrink-0" />
                     <span className="text-green-600 font-medium truncate max-w-[150px]">
                       {formatValue(change.newValue)}
                     </span>
                   </div>
                )}
              </div>
            </div>
          </Card>
        ))}
      </div>
    </ScrollArea>
  );
}

function formatValue(value: any): string {
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'object') return JSON.stringify(value);
  if (value === undefined || value === null) return 'Empty';
  return String(value);
}

function calculateDiff(oldSchema: FormSchema, newSchema: FormSchema): DiffItem[] {
  const changes: DiffItem[] = [];

  // Compare Pages
  const oldPages = oldSchema.pages || [];
  const newPages = newSchema.pages || [];

  // Check for removed pages
  oldPages.forEach(oldPage => {
    if (!newPages.find(p => p.id === oldPage.id)) {
      changes.push({
        type: 'removed',
        path: `pages[${oldPage.id}]`,
        label: `Page: ${oldPage.name || 'Untitled'}`,
        description: 'Page was removed'
      });
    }
  });

  // Check for added and modified pages
  newPages.forEach(newPage => {
    const oldPage = oldPages.find(p => p.id === newPage.id);
    
    if (!oldPage) {
      changes.push({
        type: 'added',
        path: `pages[${newPage.id}]`,
        label: `Page: ${newPage.name || 'Untitled'}`,
        description: 'Page was added'
      });
    } else {
      // Compare Page Properties
      if (oldPage.name !== newPage.name) {
        changes.push({
          type: 'modified',
          path: `pages[${newPage.id}].name`,
          label: `Page: ${newPage.name}`,
          description: 'Name changed',
          oldValue: oldPage.name,
          newValue: newPage.name
        });
      }

      // Compare Sections within Page
      compareSections(oldPage.sections || [], newPage.sections || [], newPage.name, changes);
    }
  });

  // Compare Form Settings
  if (JSON.stringify(oldSchema.settings) !== JSON.stringify(newSchema.settings)) {
    // Simplification: just report settings changed
    // We could go deeper here if needed
     changes.push({
        type: 'modified',
        path: 'settings',
        label: 'Form Settings',
        description: 'Global form settings were updated',
        oldValue: 'Previous Settings',
        newValue: 'New Settings'
      });
  }

  return changes;
}

function compareSections(oldSections: FormSection[], newSections: FormSection[], pageName: string, changes: DiffItem[]) {
  // Check removed
  oldSections.forEach(oldSec => {
    if (!newSections.find(s => s.id === oldSec.id)) {
      changes.push({
        type: 'removed',
        path: `sections[${oldSec.id}]`,
        label: `Section: ${oldSec.title || 'Untitled'}`,
        description: `Removed from page "${pageName}"`
      });
    }
  });

  // Check added/modified
  newSections.forEach(newSec => {
    const oldSec = oldSections.find(s => s.id === newSec.id);
    
    if (!oldSec) {
      changes.push({
        type: 'added',
        path: `sections[${newSec.id}]`,
        label: `Section: ${newSec.title || 'Untitled'}`,
        description: `Added to page "${pageName}"`
      });
    } else {
      if (oldSec.title !== newSec.title) {
        changes.push({
          type: 'modified',
          path: `sections[${newSec.id}].title`,
          label: `Section: ${newSec.title}`,
          description: 'Title changed',
          oldValue: oldSec.title,
          newValue: newSec.title
        });
      }

      // Compare Fields (flatter structure for simplicity, iterating through columns)
      const oldFields = getAllFields(oldSec);
      const newFields = getAllFields(newSec);
      compareFields(oldFields, newFields, newSec.title, changes);
    }
  });
}

function getAllFields(section: FormSection): FormField[] {
  const fields: FormField[] = [];
  section.columns?.forEach(col => {
    if (col.fields) {
      fields.push(...col.fields);
    }
  });
  return fields;
}

function compareFields(oldFields: FormField[], newFields: FormField[], sectionName: string, changes: DiffItem[]) {
  // Removed fields
  oldFields.forEach(oldField => {
    if (!newFields.find(f => f.id === oldField.id)) {
      changes.push({
        type: 'removed',
        path: `fields[${oldField.id}]`,
        label: `Field: ${oldField.label || oldField.name}`,
        description: `Removed from section "${sectionName}"`
      });
    }
  });

  // Added/Modified fields
  newFields.forEach(newField => {
    const oldField = oldFields.find(f => f.id === newField.id);
    
    if (!oldField) {
      changes.push({
        type: 'added',
        path: `fields[${newField.id}]`,
        label: `Field: ${newField.label || newField.name}`,
        description: `Added to section "${sectionName}"`
      });
    } else {
      // Compare common important properties
      const propsToCompare: (keyof FormField)[] = ['label', 'required', 'type', 'placeholder', 'helpText'];
      
      propsToCompare.forEach(prop => {
        if (oldField[prop] !== newField[prop]) {
           changes.push({
            type: 'modified',
            path: `fields[${newField.id}].${prop}`,
            label: `Field: ${newField.label}`,
            description: `${prop} changed`,
            oldValue: oldField[prop],
            newValue: newField[prop]
          });
        }
      });

      // Compare validation rules count
      /*
      if ((oldField.validation?.rules?.length || 0) !== (newField.validation?.rules?.length || 0)) {
         changes.push({
            type: 'modified',
            path: `fields[${newField.id}].validation`,
            label: `Field: ${newField.label}`,
            description: 'Validation rules updated',
            oldValue: `${oldField.validation?.rules?.length || 0} rules`,
            newValue: `${newField.validation?.rules?.length || 0} rules`
          });
      }
      */
    }
  });
}
