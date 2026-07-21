"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import {
  ColumnDef,
  ColumnFiltersState,
  SortingState,
  VisibilityState,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  RowSelectionState,
  ColumnOrderState,
  RowData,
  Column,
  ColumnPinningState,
  GroupingState,
  ExpandedState,
  getExpandedRowModel,
  getGroupedRowModel,
} from "@tanstack/react-table"
import { useVirtualizer } from "@tanstack/react-virtual"

declare module "@tanstack/react-table" {
  interface TableMeta<TData extends RowData> {
    updateData: (rowIndex: number, columnId: string, value: unknown) => void
    readOnly?: boolean
  }
}

import { formatValue } from "@/utils/form-utils"
import { Table, TableCell, TableRow } from "@/components/ui/table"
import { Checkbox } from "@/components/ui/checkbox"
import { DataGridPagination } from "./data-grid-pagination"
import { DataGridToolbar } from "./data-grid-toolbar"
import { MobileDataGridRow } from "./mobile-data-grid-row"
import { DataGridHeaderMemo } from "./data-grid-header"
import { DataGridBody } from "./data-grid-body"
import { Skeleton } from "@/components/ui/skeleton"
import { Inbox } from "lucide-react"
import { useDataGridWorker } from "./use-data-grid-worker"

interface DataGridProps<TData, TValue> {
  columns: ColumnDef<TData, TValue>[]
  data: TData[]
  rowCount?: number
  manualPagination?: boolean
  manualSorting?: boolean
  manualFiltering?: boolean
  enableRowSelection?: boolean
  selectionMode?: "single" | "multiple" | "none"
  enableVirtualization?: boolean
  readOnly?: boolean
  onDataChange?: (data: TData[]) => void
  showSearch?: boolean
  showExport?: boolean
  showAdvancedFilters?: boolean
  showSelectionCheckbox?: boolean
  rowSelection?: RowSelectionState
  onRowSelectionChange?: (rowSelection: RowSelectionState) => void
  isLoading?: boolean
  enableWebWorker?: boolean
}

const getCommonPinningStyles = (column: Column<any>): React.CSSProperties => {
  const isPinned = column.getIsPinned()
  const isLastLeft = isPinned === "left" && column.getIsLastColumn("left")
  const isFirstRight = isPinned === "right" && column.getIsFirstColumn("right")

  return {
    boxShadow: isLastLeft
      ? "-4px 0 4px -4px gray inset"
      : isFirstRight
      ? "4px 0 4px -4px gray inset"
      : undefined,
    left: isPinned === "left" ? `${column.getStart("left")}px` : undefined,
    right: isPinned === "right" ? `${column.getAfter("right")}px` : undefined,
    opacity: isPinned ? 0.95 : 1,
    position: isPinned ? "sticky" : "relative",
    width: column.getSize(),
    zIndex: isPinned ? 1 : 0,
    backgroundColor: isPinned ? "var(--background)" : undefined,
  }
}

export function DataGrid<TData, TValue>({
  columns,
  data,
  rowCount,
  manualPagination = false,
  manualSorting = false,
  manualFiltering = false,
  enableRowSelection = true,
  selectionMode = "multiple",
  enableVirtualization = false,
  readOnly = false,
  onDataChange,
  showSearch = true,
  showExport = true,
  showAdvancedFilters = true,
  showSelectionCheckbox = true,
  rowSelection: controlledRowSelection,
  onRowSelectionChange: setControlledRowSelection,
  isLoading = false,
  enableWebWorker = false,
}: DataGridProps<TData, TValue>) {
  const [internalRowSelection, setInternalRowSelection] = React.useState<RowSelectionState>({})

  const rowSelection = controlledRowSelection ?? internalRowSelection
  const setRowSelection = setControlledRowSelection
    ? (updaterOrValue: any) => {
        const newValue = typeof updaterOrValue === "function" ? updaterOrValue(rowSelection) : updaterOrValue
        setControlledRowSelection(newValue)
      }
    : setInternalRowSelection

  const [columnVisibility, setColumnVisibility] = React.useState<VisibilityState>({})
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>([])
  const [sorting, setSorting] = React.useState<SortingState>([])
  const [globalFilter, setGlobalFilter] = React.useState("")

  const { processedData, isProcessing } = useDataGridWorker({
    data: data as any[],
    sorting,
    filters: columnFilters,
    globalFilter,
  })

  const displayData = enableWebWorker ? (processedData as TData[]) : data
  const gridIsLoading = isLoading || (enableWebWorker && isProcessing)

  const [columnPinning, setColumnPinning] = React.useState<ColumnPinningState>({
    left: [],
    right: [],
  })
  const [grouping, setGrouping] = React.useState<GroupingState>([])
  const [expanded, setExpanded] = React.useState<ExpandedState>({})

  const selectionColumn: ColumnDef<TData, TValue> = React.useMemo(
    () => ({
      id: "select",
      header: ({ table }) => (
        <Checkbox
          checked={table.getIsAllPageRowsSelected() || (table.getIsSomePageRowsSelected() && "indeterminate")}
          onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
          aria-label="Select all"
          className="translate-y-[2px]"
        />
      ),
      cell: ({ row }) => (
        <Checkbox
          checked={row.getIsSelected()}
          onCheckedChange={(value) => row.toggleSelected(!!value)}
          aria-label="Select row"
          className="translate-y-[2px]"
        />
      ),
      enableSorting: false,
      enableHiding: false,
      size: 40,
    }),
    []
  )

  const tableColumns = React.useMemo(() => {
    if (enableRowSelection && selectionMode === "multiple" && showSelectionCheckbox) {
      return [selectionColumn, ...columns]
    }
    return columns
  }, [columns, enableRowSelection, selectionMode, selectionColumn, showSelectionCheckbox])

  const [columnOrder, setColumnOrder] = React.useState<ColumnOrderState>(() =>
    tableColumns.map((column) => column.id! || (column as any).accessorKey!)
  )

  React.useEffect(() => {
    setColumnOrder(tableColumns.map((column) => column.id! || (column as any).accessorKey!))
  }, [tableColumns])

  const meta = React.useMemo(
    () => ({
      updateData: (rowIndex: number, columnId: string, value: unknown) => {
        if (!onDataChange) return
        const newData = data.map((row, index) => {
          if (index === rowIndex) {
            return {
              ...row,
              [columnId]: value,
            }
          }
          return row
        })
        onDataChange(newData)
      },
      readOnly,
    }),
    [data, onDataChange, readOnly]
  )

  const table = useReactTable({
    data: displayData,
    columns: tableColumns,
    defaultColumn: {
      cell: ({ getValue }) => formatValue(getValue()),
    },
    state: {
      sorting,
      columnVisibility,
      rowSelection,
      columnFilters,
      columnOrder,
      columnPinning,
      grouping,
      expanded,
      globalFilter,
    },
    meta,
    enableRowSelection: enableRowSelection && selectionMode !== "none",
    enableMultiRowSelection: selectionMode === "multiple",
    enableColumnPinning: true,
    enableGrouping: true,
    onRowSelectionChange: setRowSelection,
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    onGlobalFilterChange: setGlobalFilter,
    onColumnVisibilityChange: setColumnVisibility,
    onColumnOrderChange: setColumnOrder,
    onColumnPinningChange: setColumnPinning,
    onGroupingChange: setGrouping,
    onExpandedChange: setExpanded,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getGroupedRowModel: getGroupedRowModel(),
    getExpandedRowModel: getExpandedRowModel(),
    manualPagination,
    manualSorting: manualSorting || enableWebWorker,
    manualFiltering: manualFiltering || enableWebWorker,
    rowCount,
  })

  const tableContainerRef = React.useRef<HTMLDivElement>(null)
  const mobileContainerRef = React.useRef<HTMLDivElement>(null)

  const { rows } = table.getRowModel()

  const rowVirtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => tableContainerRef.current,
    estimateSize: () => 40,
    overscan: 5,
    enabled: enableVirtualization,
  })

  const mobileVirtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => mobileContainerRef.current,
    estimateSize: () => 100, // Cards are taller
    overscan: 5,
    enabled: true, // Always enable for mobile if data is large
  })

  const handleKeyDown = (e: React.KeyboardEvent) => {
    // Handle Save Shortcut (Cmd+S or Ctrl+S)
    if ((e.metaKey || e.ctrlKey) && e.key === "s") {
      e.preventDefault()
      if (onDataChange) {
        onDataChange(data)
        // You might want to show a toast here in a real app
        console.log("Data saved via shortcut")
      }
      return
    }

    if (selectionMode === "none" || !enableRowSelection) return

    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault()
      const allRows = table.getRowModel().rows
      if (!allRows.length) return

      const selectedRows = table.getSelectedRowModel().rows
      const lastSelectedRow = selectedRows[selectedRows.length - 1]
      const currentIndex = lastSelectedRow ? allRows.findIndex((r) => r.id === lastSelectedRow.id) : -1

      let nextIndex = 0

      if (currentIndex !== -1) {
        if (e.key === "ArrowDown") {
          nextIndex = Math.min(currentIndex + 1, allRows.length - 1)
        } else {
          nextIndex = Math.max(currentIndex - 1, 0)
        }
      }

      const row = allRows[nextIndex]
      if (row) {
        if (selectionMode === "single") {
          row.toggleSelected(true)
        } else {
          if (!e.shiftKey && !e.ctrlKey && !e.metaKey) {
            table.resetRowSelection()
          }
          row.toggleSelected(true)
        }
      }
    }
  }

  const handlePaste = (e: React.ClipboardEvent) => {
    if (readOnly) return

    const clipboardData = e.clipboardData.getData("text")
    if (!clipboardData) return

    const rows = clipboardData.split(/\r?\n/).filter((row) => row.trim() !== "")
    if (rows.length === 0) return

    const pastedData = rows.map((row) => row.split("\t"))
    const visibleColumns = table
      .getVisibleFlatColumns()
      .filter((col) => col.id !== "select" && col.id !== "actions")

    const newData = [...data]
    pastedData.forEach((rowValues, rowIndex) => {
      const targetIndex = rowIndex // In a real app, you might want to paste relative to selected cell
      if (targetIndex < newData.length) {
        const updatedRow = { ...newData[targetIndex] } as any
        rowValues.forEach((val, colIndex) => {
          if (colIndex < visibleColumns.length) {
            const colId = visibleColumns[colIndex].id
            updatedRow[colId] = val
          }
        })
        newData[targetIndex] = updatedRow
      } else {
        // Optionally add new rows if paste exceeds current length
        const newRow = {} as any
        rowValues.forEach((val, colIndex) => {
          if (colIndex < visibleColumns.length) {
            const colId = visibleColumns[colIndex].id
            newRow[colId] = val
          }
        })
        newData.push(newRow)
      }
    })

    onDataChange?.(newData)
  }

  return (
    <div className="space-y-4" onPaste={handlePaste}>
      <DataGridToolbar
        table={table}
        showSearch={showSearch}
        showExport={showExport}
        showAdvancedFilters={showAdvancedFilters}
      />

      {/* Desktop View */}
      <div className="hidden md:block">
        <div
          ref={tableContainerRef}
          className={cn(
            "rounded-md border outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors duration-200",
            enableVirtualization ? "h-[600px] overflow-auto relative w-full" : "relative w-full overflow-auto",
            readOnly && "bg-muted/10 border-dashed"
          )}
          tabIndex={0}
          onKeyDown={handleKeyDown}
        >
          {enableVirtualization ? (
            <Table className="grid w-full caption-bottom text-sm border-collapse">
              <DataGridHeaderMemo table={table} columnOrder={columnOrder} />
              <DataGridBody
                table={table}
                rows={rows}
                rowVirtualizer={rowVirtualizer}
                enableRowSelection={enableRowSelection}
                selectionMode={selectionMode}
                showSelectionCheckbox={showSelectionCheckbox}
                getCommonPinningStyles={getCommonPinningStyles}
                isLoading={gridIsLoading}
              />
            </Table>
          ) : (
            <Table>
              <DataGridHeaderMemo table={table} columnOrder={columnOrder} />
              <DataGridBody
                table={table}
                rows={rows}
                rowVirtualizer={rowVirtualizer}
                enableRowSelection={enableRowSelection}
                selectionMode={selectionMode}
                showSelectionCheckbox={showSelectionCheckbox}
                getCommonPinningStyles={getCommonPinningStyles}
                isLoading={gridIsLoading}
              />
            </Table>
          )}
        </div>
      </div>

      {/* Mobile View with Virtualization */}
      <div className="md:hidden">
        <div
          ref={mobileContainerRef}
          className="h-[500px] overflow-auto relative rounded-md border bg-muted/5"
        >
          {gridIsLoading ? (
            <div className="p-4 space-y-4">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="rounded-md border p-4 space-y-3 bg-background">
                  <Skeleton className="h-5 w-1/2" />
                  <div className="space-y-2">
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-4 w-3/4" />
                  </div>
                </div>
              ))}
            </div>
          ) : rows.length > 0 ? (
            <div
              style={{
                height: mobileVirtualizer.options.enabled ? `${mobileVirtualizer.getTotalSize()}px` : "auto",
                width: "100%",
                position: "relative",
              }}
            >
              {(mobileVirtualizer.options.enabled ? mobileVirtualizer.getVirtualItems() : rows.map((_, i) => ({ index: i, start: 0 }))).map((virtualRow) => {
                const row = rows[virtualRow.index]
                if (!row) return null
                return (
                  <MobileDataGridRow
                    key={row.id}
                    row={row}
                    selectionMode={selectionMode}
                    enableRowSelection={enableRowSelection ?? true}
                    showSelectionCheckbox={showSelectionCheckbox}
                    style={mobileVirtualizer.options.enabled ? {
                      position: "absolute",
                      top: 0,
                      left: 0,
                      width: "100%",
                      transform: `translateY(${(virtualRow as any).start}px)`,
                    } : {
                      width: "100%",
                      marginBottom: "1rem"
                    }}
                  />
                )
              })}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center text-center p-8 h-full text-muted-foreground">
              <Inbox className="h-12 w-12 mb-4 opacity-20" />
              <div className="text-lg font-medium text-foreground mb-1">
                {table.getState().columnFilters.length > 0 || !!table.getState().globalFilter
                  ? "No matching results"
                  : "No data available"}
              </div>
              <p className="text-sm max-w-[250px]">
                {table.getState().columnFilters.length > 0 || !!table.getState().globalFilter
                  ? "Try adjusting your filters or search terms."
                  : "There is currently no data to display."}
              </p>
            </div>
          )}
        </div>
      </div>

      <DataGridPagination table={table} />
    </div>
  )
}
