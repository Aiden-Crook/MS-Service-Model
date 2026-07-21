import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { DataGrid } from './data-grid';
import { DataGridEditableCell } from './data-grid-editable-cell';
import { ColumnDef } from '@tanstack/react-table';

// Mock data
type Person = {
  id: string;
  name: string;
  age: number;
};

const columns: ColumnDef<Person>[] = [
  { accessorKey: 'name', header: 'Name' },
  { accessorKey: 'age', header: 'Age' },
];

const editableColumns: ColumnDef<Person>[] = [
  { 
    accessorKey: 'name', 
    header: 'Name',
    cell: DataGridEditableCell,
    meta: { readOnly: true }
  },
  { 
    accessorKey: 'age', 
    header: 'Age',
    cell: DataGridEditableCell
  },
];

const data: Person[] = [
  { id: '1', name: 'John Doe', age: 30 },
  { id: '2', name: 'Jane Smith', age: 25 },
];

// Mock URL.createObjectURL and URL.revokeObjectURL for export tests
global.URL.createObjectURL = vi.fn();
global.URL.revokeObjectURL = vi.fn();

// Mock ResizeObserver
global.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};

describe('DataGrid', () => {
  it('renders correctly', () => {
    render(<DataGrid columns={columns} data={data} />);
    expect(screen.getByText('John Doe')).toBeInTheDocument();
    expect(screen.getByText('Jane Smith')).toBeInTheDocument();
  });

  it('handles single row selection', async () => {
    render(<DataGrid columns={columns} data={data} selectionMode="single" />);
    const rows = screen.getAllByRole('row');
    // rows[0] is header, rows[1] is John Doe
    fireEvent.click(rows[1]);
    
    expect(rows[1]).toHaveAttribute('data-state', 'selected');
    
    // Click another row
    fireEvent.click(rows[2]);
    expect(rows[2]).toHaveAttribute('data-state', 'selected');
    // Previous row should be deselected in single mode
    expect(rows[1]).not.toHaveAttribute('data-state', 'selected');
  });

  it('handles multiple row selection', async () => {
    render(<DataGrid columns={columns} data={data} selectionMode="multiple" />);
    // Select all checkbox
    const selectAll = screen.getByLabelText('Select all');
    fireEvent.click(selectAll);
    
    const rows = screen.getAllByRole('row');
    // Skip header
    expect(rows[1]).toHaveAttribute('data-state', 'selected');
    expect(rows[2]).toHaveAttribute('data-state', 'selected');
  });

  it('renders in read-only mode', () => {
    const { container } = render(<DataGrid columns={columns} data={data} readOnly={true} />);
    // Check for the visual cue class we added
    // Note: class matching might be tricky if other classes are present, so we check for the specific class
    // using a more robust query or just checking if the element exists
    const gridContainer = container.querySelector('.bg-muted\\/10');
    expect(gridContainer).toBeInTheDocument();
  });

  it('renders mixed read-only and editable columns', () => {
    render(<DataGrid columns={editableColumns} data={data} />);
    
    // Name column should be read-only (text + lock icon/tooltip structure)
    // The DataGridEditableCell renders a div with text-muted-foreground when read-only
    const readOnlyCells = screen.getAllByText('John Doe');
    const nameCell = readOnlyCells[0].closest('div');
    expect(nameCell).toHaveClass('text-muted-foreground');
    
    // Age column should be editable (input)
    const inputs = screen.getAllByDisplayValue('30');
    expect(inputs[0].tagName).toBe('INPUT');
  });
});
