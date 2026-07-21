import React from 'react';
import { FieldDefinition } from '@/lib/field-registry-system';
import { DataGrid } from '@/components/form-builder/fields/DataGrid';
import { DataGridConfiguration } from '@/components/form-builder/properties/DataGridConfiguration';
import { Table } from 'lucide-react';

export const DataGridFieldDefinition: FieldDefinition = {
  type: 'datagrid',
  label: 'Data Grid',
  category: 'advanced',
  icon: Table,
  component: DataGrid,
  defaultProperties: {
    columns: [
      { id: 'col1', label: 'Column 1', key: 'col1', type: 'text', width: '150px' },
      { id: 'col2', label: 'Column 2', key: 'col2', type: 'text', width: '150px' }
    ],
    allowAddRows: false,
    readOnly: true,
    selectionMode: 'multiple',
    enableRowSelection: true,
    showSearch: true,
    showExport: true,
    showViewOptions: true
  },
  configComponent: DataGridConfiguration as any
};
