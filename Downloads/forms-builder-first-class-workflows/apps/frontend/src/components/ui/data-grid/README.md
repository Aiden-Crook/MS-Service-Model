# DataGrid Component

A powerful, feature-rich data grid component built with TanStack Table, DndKit, and Shadcn UI.

## Features

- **Sorting**: Multi-column sorting.
- **Filtering**: Column filters and global search.
- **Pagination**: Client-side and server-side support.
- **Virtualization**: Efficient rendering for large datasets.
- **Column Resizing**: Drag to resize columns.
- **Column Reordering**: Drag and drop headers to reorder.
- **Column Pinning**: Pin columns to left or right.
- **Row Grouping**: Group rows by column values.
- **Row Selection**: Checkbox selection for rows.
- **Cell Editing**: Inline editing support.
- **Context Menus**: Right-click actions for rows.
- **Export**: Export data to CSV.

## Usage

### Basic Usage

```tsx
import { DataGrid } from "@/components/ui/data-grid"
import { columns } from "./columns"
import { data } from "./data"

export default function Demo() {
  return <DataGrid columns={columns} data={data} />
}
```

### Advanced Usage (Virtualization, Editing, Server-side)

```tsx
import { DataGrid, DataGridColumnHeader, DataGridEditableCell } from "@/components/ui/data-grid"

const columns = [
  {
    accessorKey: "title",
    header: ({ column }) => (
      <DataGridColumnHeader column={column} title="Title" />
    ),
    cell: ({ row, getValue, column, table }) => (
      <DataGridEditableCell
        row={row}
        getValue={getValue}
        column={column}
        table={table}
      />
    ),
  },
  // ...
]

export default function AdvancedDemo() {
  const [data, setData] = useState([])

  return (
    <DataGrid
      columns={columns}
      data={data}
      enableVirtualization
      onDataChange={setData}
    />
  )
}
```

## Props

| Prop | Type | Description |
| h | h | h |
| `columns` | `ColumnDef[]` | Column definitions. |
| `data` | `TData[]` | Array of data objects. |
| `rowCount` | `number` | Total row count (for server-side pagination). |
| `manualPagination` | `boolean` | Enable manual pagination. |
| `manualSorting` | `boolean` | Enable manual sorting. |
| `manualFiltering` | `boolean` | Enable manual filtering. |
| `enableRowSelection` | `boolean` | Enable row selection functionality (default: true). |
| `selectionMode` | `'single' \| 'multiple' \| 'none'` | Selection mode (default: 'multiple'). |
| `enableVirtualization` | `boolean` | Enable virtual scrolling (default: false). |
| `readOnly` | `boolean` | Set grid to read-only mode (default: false). |
| `onDataChange` | `(data: TData[]) => void` | Callback for data updates (editing). |

## New Features

### Selection Modes
- **Single**: Click a row to select it. Only one row can be selected at a time.
- **Multiple**: Use checkboxes to select multiple rows.
- **None**: Selection is disabled.

### Keyboard Navigation
- Use `ArrowUp` and `ArrowDown` to navigate through rows and change selection (in Single/Multiple modes).

### Read-Only Support
- When `readOnly` is true, all cells using `DataGridEditableCell` will display in read-only mode.
- Read-only cells show a lock icon and a tooltip explaining the state.
- Selection is still possible in read-only mode (unless `selectionMode` is 'none').

## Dependencies

- `@tanstack/react-table`
- `@tanstack/react-virtual`
- `@dnd-kit/core`, `@dnd-kit/sortable`, `@dnd-kit/utilities`
- `lucide-react`
- `@radix-ui/react-context-menu`
