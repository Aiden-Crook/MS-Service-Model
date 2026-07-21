import React, { useState, useEffect, useMemo } from 'react';
import { formatValue } from '@/utils/form-utils';
import { DataGrid as UIDataGrid } from '@/components/ui/data-grid';
import { ColumnDef } from '@tanstack/react-table';
import { Loader2, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useDataSource } from '@/hooks/useDataSource';
import DOMPurify from 'dompurify';

const sanitizeConfig = {
  ADD_TAGS: ['canvas', 'iframe', 'embed', 'object', 'script'],
  ADD_ATTR: ['allow', 'allowfullscreen', 'frameborder', 'scrolling']
};

interface DataGridProps {
  field: any;
  value?: any;
  onChange?: (value: any) => void;
  disabled?: boolean;
  readOnly?: boolean;
  submission?: Record<string, any>;
}

const EMPTY_ARRAY: any[] = [];

export function DataGrid({ field, value, onChange, disabled, readOnly, submission }: DataGridProps) {
  const [data, setData] = useState<any[]>([]);
  const [rowSelection, setRowSelection] = useState<Record<string, boolean>>({});
  const fieldProperties = field.properties || {};
  const columns = fieldProperties.columns || [];

  // Support fetching data from a data source if configured
  const { data: fetchedData, loading } = useDataSource(
    fieldProperties.dataSource,
    EMPTY_ARRAY,
    submission || {}
  );
  
  useEffect(() => {
    let newData = EMPTY_ARRAY;
    let shouldUpdateData = false;

    if (fieldProperties.dataSource && fetchedData && fetchedData.length > 0) {
      newData = fetchedData;
      shouldUpdateData = true;
    } else if (Array.isArray(value)) {
      newData = value;
      shouldUpdateData = true;
    } else if (typeof value === 'string' && value.trim() !== '') {
        try {
            const parsed = JSON.parse(value);
            if (Array.isArray(parsed)) {
                newData = parsed;
                shouldUpdateData = true;
            }
        } catch (e) {
            newData = EMPTY_ARRAY;
            shouldUpdateData = true;
        }
    } else {
      newData = EMPTY_ARRAY;
      shouldUpdateData = true;
    }

    if (shouldUpdateData) {
      setData(prev => {
        // Simple reference check first
        if (prev === newData) return prev;
        
        // If both are empty arrays, don't update
        if (prev.length === 0 && newData.length === 0) return prev;

        return newData;
      });

      // Selection state initialization
      if (Array.isArray(newData)) {
        const initialSelection: Record<string, boolean> = {};
        newData.forEach((row, index) => {
          if (row.selected || row._selected) {
            initialSelection[index.toString()] = true;
          }
        });
        
        if (Object.keys(initialSelection).length > 0) {
          setRowSelection(prev => {
            if (JSON.stringify(prev) === JSON.stringify(initialSelection)) return prev;
            return initialSelection;
          });
        }
      }
    }
  }, [value, fetchedData, fieldProperties.dataSource]);

  const uiColumns = useMemo<ColumnDef<any, any>[]>(() => {
    return columns.map((col: any) => ({
      id: col.id || col.key,
      accessorKey: col.key,
      header: col.label,
      size: col.width ? parseInt(col.width) : 150,
      cell: ({ getValue }: any) => {
        const val = formatValue(getValue());
        return (
           <div dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(val, sanitizeConfig) }} />
        );
      },
      meta: {
        headerClassName: col.headerClassName,
        className: col.className,
        ...col.meta,
      },
    }));
  }, [columns]);

  const handleDataChange = (newData: any[]) => {
    setData(newData);
    // Maintain selection when data changes if possible, or clear it if indices might have shifted
    onChange?.(newData);
  };

  const handleRowSelectionChange = (newSelection: any) => {
    const updatedSelection = typeof newSelection === 'function' ? newSelection(rowSelection) : newSelection;
    setRowSelection(updatedSelection);

    // Update the data to include selection status so it's part of the form output
    const newData = data.map((row, index) => ({
      ...row,
      selected: !!updatedSelection[index.toString()]
    }));
    
    setData(newData);
    onChange?.(newData);
  };

  const handleAddRow = () => {
    const newRow: Record<string, any> = {};
    columns.forEach((col: any) => {
      newRow[col.key] = '';
    });
    const newData = [...data, newRow];
    handleDataChange(newData);
  };

  if (loading && data.length === 0) {
    return (
      <div className="flex items-center justify-center p-8 border rounded-md bg-gray-50/50">
        <Loader2 className="h-6 w-6 animate-spin text-primary mr-2" />
        <span className="text-sm text-muted-foreground">Loading data...</span>
      </div>
    );
  }

  if (!columns.length) {
    return <div className="text-sm text-gray-500 p-4 border rounded">No columns configured for Data Grid</div>;
  }

  const isGridReadOnly = readOnly || disabled || fieldProperties.readOnly;
  const allowAddRows = !isGridReadOnly && fieldProperties.allowAddRows;

  const selectionMode = fieldProperties.selectionMode || 'multiple';
  const enableRowSelection = selectionMode !== 'none' && (fieldProperties.enableRowSelection ?? true);

  return (
    <div className="space-y-4">
      <UIDataGrid
        columns={uiColumns}
        data={data}
        onDataChange={isGridReadOnly ? undefined : handleDataChange}
        readOnly={isGridReadOnly}
        selectionMode={selectionMode as any}
        enableRowSelection={enableRowSelection}
        showSearch={fieldProperties.showSearch ?? true}
        showExport={fieldProperties.showExport ?? true}
        showAdvancedFilters={fieldProperties.showAdvancedFilters ?? true}
        showSelectionCheckbox={fieldProperties.showSelectionCheckbox ?? true}
        rowSelection={rowSelection}
        onRowSelectionChange={handleRowSelectionChange}
      />
      
      {allowAddRows && (
        <Button type="button" variant="outline" size="sm" onClick={handleAddRow} className="gap-2">
          <Plus className="h-4 w-4" /> Add Row
        </Button>
      )}
    </div>
  );
}
