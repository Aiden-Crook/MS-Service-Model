
'use client';

import React from 'react';
import { useI18n } from '@/lib/i18n-context';
import { FormField } from '@/types/form-builder';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Plus, Trash2, GripVertical } from 'lucide-react';
import { DataSourceBinding } from '@/components/form-builder/properties/DataSourceBinding';
import {
  DndContext, 
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

import { Switch } from '@/components/ui/switch';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

interface DataGridColumn {
  id: string;
  label: string;
  key: string;
  width?: string;
  type?: 'text' | 'number' | 'date' | 'select';
  options?: string[]; // Comma separated for select
  readOnly?: boolean;
}

interface DataGridConfigurationProps {
  field: FormField;
  onUpdate: (updates: Partial<FormField>) => void;
}

function SortableColumn({ column, index, onUpdate, onDelete }: { 
  column: DataGridColumn; 
  index: number; 
  onUpdate: (index: number, updates: Partial<DataGridColumn>) => void;
  onDelete: (index: number) => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
  } = useSortable({ id: column.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div ref={setNodeRef} style={style} className="flex items-start gap-2 p-2 bg-white border rounded-md mb-2">
      <div {...attributes} {...listeners} className="mt-2 cursor-move text-gray-400 hover:text-gray-600">
        <GripVertical className="h-4 w-4" />
      </div>
      
      <div className="flex-1 space-y-2">
        <div className="flex gap-2">
          <div className="flex-1">
            <Label className="text-xs">Label</Label>
            <Input 
              value={column.label} 
              onChange={(e) => onUpdate(index, { label: e.target.value })}
              className="h-8"
              placeholder="Column Label"
            />
          </div>
          <div className="flex-1">
            <Label className="text-xs">Key</Label>
            <Input 
              value={column.key} 
              onChange={(e) => onUpdate(index, { key: e.target.value })}
              className="h-8"
              placeholder="dataKey"
            />
          </div>
        </div>
        <div className="flex gap-2">
           <div className="w-24">
            <Label className="text-xs">Width</Label>
            <Input 
              value={column.width || ''} 
              onChange={(e) => onUpdate(index, { width: e.target.value })}
              className="h-8"
              placeholder="e.g. 100px"
            />
          </div>
          <div className="flex-1">
             <Label className="text-xs">Type</Label>
             <select
                value={column.type || 'text'}
                onChange={(e) => onUpdate(index, { type: e.target.value as any })}
                className="w-full h-8 px-2 border rounded-md text-sm"
             >
                <option value="text">Text</option>
                <option value="number">Number</option>
                <option value="date">Date</option>
                <option value="select">Select</option>
             </select>
          </div>
          <div className="flex items-center pt-6">
            <Switch
              checked={column.readOnly}
              onCheckedChange={(checked) => onUpdate(index, { readOnly: checked })}
              className="scale-75 origin-left"
            />
            <Label className="text-xs ml-2">Read Only</Label>
          </div>
        </div>
        
        {column.type === 'select' && (
           <div>
             <Label className="text-xs">Options (comma separated)</Label>
             <Input 
               value={column.options as any || ''} 
               onChange={(e) => onUpdate(index, { options: e.target.value as any })}
               className="h-8"
               placeholder="Option 1, Option 2"
             />
           </div>
        )}
      </div>

      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="text-red-500 hover:text-red-700 h-8 w-8"
        onClick={() => onDelete(index)}
      >
        <Trash2 className="h-4 w-4" />
      </Button>
    </div>
  );
}

export function DataGridConfiguration({ field, onUpdate }: DataGridConfigurationProps) {
  const columns: DataGridColumn[] = field.properties?.columns || [];
  const [availableFields, setAvailableFields] = React.useState<any[]>([]);
  
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (active.id !== over?.id) {
      const oldIndex = columns.findIndex((c) => c.id === active.id);
      const newIndex = columns.findIndex((c) => c.id === over?.id);
      
      const newColumns = arrayMove(columns, oldIndex, newIndex);
      onUpdate({
        properties: {
          ...field.properties,
          columns: newColumns
        }
      });
    }
  };

  const addColumn = () => {
    const newColumn: DataGridColumn = {
      id: `col_${Date.now()}`,
      label: 'New Column',
      key: `col_${Date.now()}`,
      type: 'text',
      width: '150px'
    };
    
    onUpdate({
      properties: {
        ...field.properties,
        columns: [...columns, newColumn]
      }
    });
  };

  const handleQuickAdd = (fieldDef: any) => {
    let type: DataGridColumn['type'] = 'text';
    const fieldType = fieldDef.type?.toLowerCase() || '';
    
    if (fieldType.includes('number') || fieldType.includes('int') || fieldType.includes('float') || fieldType.includes('decimal')) {
      type = 'number';
    } else if (fieldType.includes('date') || fieldType.includes('time')) {
      type = 'date';
    }

    const newColumn: DataGridColumn = {
      id: `col_${Date.now()}`,
      label: fieldDef.label || fieldDef.name,
      key: fieldDef.name,
      type: type,
      width: '150px'
    };
    
    onUpdate({
      properties: {
        ...field.properties,
        columns: [...columns, newColumn]
      }
    });
  };

  const handleAddAllFields = () => {
    const newColumns = availableFields
      .filter(f => !columns.find(c => c.key === f.name))
      .map((f, index) => {
        let type: DataGridColumn['type'] = 'text';
        const fieldType = f.type?.toLowerCase() || '';
        
        if (fieldType.includes('number') || fieldType.includes('int') || fieldType.includes('float') || fieldType.includes('decimal')) {
          type = 'number';
        } else if (fieldType.includes('date') || fieldType.includes('time')) {
          type = 'date';
        }

        return {
          id: `col_${Date.now()}_${index}`,
          label: f.label || f.name,
          key: f.name,
          type,
          width: '150px'
        } as DataGridColumn;
      });

    if (newColumns.length === 0) return;

    onUpdate({
      properties: {
        ...field.properties,
        columns: [...columns, ...newColumns]
      }
    });
  };

  const updateColumn = (index: number, updates: Partial<DataGridColumn>) => {
    const newColumns = [...columns];
    newColumns[index] = { ...newColumns[index], ...updates };
    onUpdate({
      properties: {
        ...field.properties,
        columns: newColumns
      }
    });
  };

  const deleteColumn = (index: number) => {
    const newColumns = columns.filter((_, i) => i !== index);
    onUpdate({
      properties: {
        ...field.properties,
        columns: newColumns
      }
    });
  };

  return (
    <div className="space-y-6">
      <div className="border rounded-md p-4 bg-white">
        <Label className="mb-2 block font-medium">Data Binding</Label>
        <DataSourceBinding 
           config={field.properties?.dataSource} 
           onChange={(config) => onUpdate({ properties: { ...field.properties, dataSource: config } })}
           onFieldsChange={setAvailableFields}
        />
      </div>

      {availableFields.length > 0 && (
        <div className="border rounded-md p-4 bg-white space-y-3">
          <div className="flex justify-between items-center">
            <Label className="text-sm font-medium">Quick Add Columns</Label>
            <Button size="sm" variant="outline" onClick={handleAddAllFields} type="button">
              Add All Available
            </Button>
          </div>
          <div className="flex flex-wrap gap-2">
            {availableFields.map(f => {
              const isAdded = columns.some(c => c.key === f.name);
              if (isAdded) return null;
              return (
                <Button 
                  key={f.name} 
                  size="sm" 
                  variant="secondary" 
                  onClick={() => handleQuickAdd(f)}
                  className="text-xs h-7"
                  type="button"
                >
                  <Plus className="h-3 w-3 mr-1" />
                  {f.label || f.name}
                </Button>
              );
            })}
            {availableFields.every(f => columns.some(c => c.key === f.name)) && (
              <span className="text-xs text-muted-foreground italic">All fields added</span>
            )}
          </div>
        </div>
      )}

      <div className="space-y-4 pt-4 border-t">
        <h4 className="text-sm font-medium">Grid Behavior</h4>
        
        <div className="space-y-4">
          <div className="space-y-2">
            <Label className="text-xs">Selection Mode</Label>
            <Select
              value={field.properties?.selectionMode || 'multiple'}
              onValueChange={(value) => onUpdate({ properties: { ...field.properties, selectionMode: value as any } })}
            >
              <SelectTrigger className="h-8">
                <SelectValue placeholder="Select mode" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="multiple">Multiple Selection</SelectItem>
                <SelectItem value="single">Single Selection</SelectItem>
                <SelectItem value="none">None</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label className="text-xs">Default Mode</Label>
            <Select
              value={field.properties?.defaultMode || 'editable'}
              onValueChange={(value) => onUpdate({ properties: { ...field.properties, defaultMode: value as any } })}
            >
              <SelectTrigger className="h-8">
                <SelectValue placeholder="Select mode" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="editable">Editable</SelectItem>
                <SelectItem value="read-only">Read Only</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center justify-between">
             <Label className="text-xs">Force Read Only</Label>
             <Switch
               checked={field.properties?.readOnly === true}
               onCheckedChange={(checked) => onUpdate({ properties: { ...field.properties, readOnly: checked } })}
             />
          </div>

          <div className="flex items-center justify-between">
             <Label className="text-xs">Show Selection Checkbox</Label>
             <Switch
               checked={field.properties?.showSelectionCheckbox !== false}
               onCheckedChange={(checked) => onUpdate({ properties: { ...field.properties, showSelectionCheckbox: checked } })}
             />
          </div>

          <div className="flex items-center justify-between">
             <Label className="text-xs">Allow Add Rows</Label>
             <Switch
               checked={field.properties?.allowAddRows !== false}
               onCheckedChange={(checked) => onUpdate({ properties: { ...field.properties, allowAddRows: checked } })}
             />
          </div>

          <div className="flex items-center justify-between">
             <Label className="text-xs">Show Search</Label>
             <Switch
               checked={field.properties?.showSearch !== false}
               onCheckedChange={(checked) => onUpdate({ properties: { ...field.properties, showSearch: checked } })}
             />
          </div>

          <div className="flex items-center justify-between">
             <Label className="text-xs">Show Advanced Filters</Label>
             <Switch
               checked={field.properties?.showAdvancedFilters !== false}
               onCheckedChange={(checked) => onUpdate({ properties: { ...field.properties, showAdvancedFilters: checked } })}
             />
          </div>

          <div className="flex items-center justify-between">
             <Label className="text-xs">Show Export</Label>
             <Switch
               checked={field.properties?.showExport !== false}
               onCheckedChange={(checked) => onUpdate({ properties: { ...field.properties, showExport: checked } })}
             />
          </div>

          <div className="flex items-center justify-between">
             <Label className="text-xs">Show View Options</Label>
             <Switch
               checked={field.properties?.showViewOptions !== false}
               onCheckedChange={(checked) => onUpdate({ properties: { ...field.properties, showViewOptions: checked } })}
             />
          </div>

          <div className="flex items-center justify-between">
             <Label className="text-xs">Save Selected Only</Label>
             <Switch
               checked={field.properties?.saveSelectedOnly === true}
               onCheckedChange={(checked) => onUpdate({ properties: { ...field.properties, saveSelectedOnly: checked } })}
             />
          </div>
        </div>
      </div>

      <div className="space-y-4 border rounded-md p-4 bg-white">
        <div className="flex items-center justify-between">
          <Label className="text-sm font-medium">Grid Columns</Label>
        <Button type="button" size="sm" variant="outline" onClick={addColumn}>
          <Plus className="h-4 w-4 mr-2" />
          Add Column
        </Button>
      </div>

      {columns.length === 0 ? (
        <div className="text-center p-4 border border-dashed rounded-md text-gray-500 text-sm">
          No columns defined. Add a column to start.
        </div>
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleDragEnd}
        >
          <SortableContext
            items={columns.map(c => c.id)}
            strategy={verticalListSortingStrategy}
          >
            <div>
              {columns.map((column, index) => (
                <SortableColumn
                  key={column.id}
                  column={column}
                  index={index}
                  onUpdate={updateColumn}
                  onDelete={deleteColumn}
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>
      )}
      </div>
    </div>
  );
}
