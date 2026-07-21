"use client"

import * as React from "react"
import { flexRender, Row, Table, Cell } from "@tanstack/react-table"
import { VirtualItem, Virtualizer } from "@tanstack/react-virtual"
import { TableBody, TableCell, TableRow } from "@/components/ui/table"
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuTrigger } from "@/components/ui/context-menu"
import { ChevronRight, ChevronDown, Inbox } from "lucide-react"
import { cn } from "@/lib/utils"
import { formatValue } from "@/utils/form-utils"
import { rendererRegistry } from "./renderers/registry"
import { Skeleton } from "@/components/ui/skeleton"

interface DataGridBodyProps<TData> {
  table: Table<TData>
  rows: Row<TData>[]
  rowVirtualizer: Virtualizer<HTMLDivElement, Element>
  enableRowSelection: boolean
  selectionMode: "single" | "multiple" | "none"
  showSelectionCheckbox: boolean
  getCommonPinningStyles: (column: any) => React.CSSProperties
  isLoading?: boolean
}

/**
 * Renders a single cell, checking for custom renderers in the registry
 */
const DataGridCellRenderer = React.memo(({ cell }: { cell: Cell<any, any> }) => {
  const rendererName = (cell.column.columnDef.meta as any)?.renderer
  const CustomRenderer = rendererName ? rendererRegistry[rendererName] : null

  if (CustomRenderer) {
    return (
      <CustomRenderer
        value={cell.getValue()}
        row={cell.row}
        column={cell.column}
        table={(cell as any).column.getTable()}
      />
    )
  }

  const value = cell.getValue()
  const rendered = flexRender(cell.column.columnDef.cell, cell.getContext())

  // Safety fallback: if the value is an object and the rendered output is the default string representation
  if (
    typeof value === "object" &&
    value !== null &&
    (rendered === "[object Object]" || (typeof rendered === "string" && rendered.includes("[object Object]")))
  ) {
    return <>{formatValue(value)}</>
  }

  return <>{rendered}</>
})

DataGridCellRenderer.displayName = "DataGridCellRenderer"

export function DataGridBodyInner<TData>({
  table,
  rows,
  rowVirtualizer,
  enableRowSelection,
  selectionMode,
  showSelectionCheckbox,
  getCommonPinningStyles,
  isLoading = false,
}: DataGridBodyProps<TData>) {
  const columns = table.getVisibleFlatColumns()

  if (isLoading) {
    return (
      <TableBody className="grid w-full relative">
        {Array.from({ length: 10 }).map((_, i) => (
          <TableRow key={i} className="flex w-full border-b h-10 items-center px-4">
            {columns.map((col) => (
              <TableCell
                key={col.id}
                style={{ width: col.getSize() }}
                className="flex items-center"
              >
                <Skeleton className="h-4 w-[80%]" />
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    )
  }

  if (rows.length === 0) {
    const isFiltered = table.getState().columnFilters.length > 0 || !!table.getState().globalFilter
    return (
      <TableBody className="grid w-full relative">
        <TableRow className="flex w-full h-[400px] items-center justify-center">
          <TableCell className="flex flex-col items-center justify-center text-center p-8 text-muted-foreground">
            <Inbox className="h-12 w-12 mb-4 opacity-20" />
            <div className="text-lg font-medium text-foreground mb-1">
              {isFiltered ? "No matching results" : "No data available"}
            </div>
            <p className="max-w-[300px]">
              {isFiltered
                ? "Try adjusting your filters or search terms to find what you're looking for."
                : "There is currently no data to display in this table."}
            </p>
            {isFiltered && (
              <button
                onClick={() => table.resetColumnFilters()}
                className="mt-4 text-primary hover:underline font-medium"
              >
                Clear all filters
              </button>
            )}
          </TableCell>
        </TableRow>
      </TableBody>
    )
  }

  const displayRows = rowVirtualizer.options.enabled 
    ? rowVirtualizer.getVirtualItems().map(v => ({ row: rows[v.index], virtualRow: v }))
    : rows.map((row, index) => ({ row, virtualRow: null as any }))

  return (
    <TableBody
      className="grid w-full relative"
      style={{ height: rowVirtualizer.options.enabled ? `${rowVirtualizer.getTotalSize()}px` : "auto" }}
    >
      {displayRows.map(({ row, virtualRow }) => {
        if (!row) return null

        return (
          <ContextMenu key={row.id}>
            <ContextMenuTrigger asChild>
              <TableRow
                data-state={row.getIsSelected() && "selected"}
                className={cn(
                  rowVirtualizer.options.enabled ? "absolute flex w-full border-b" : "flex w-full border-b",
                  enableRowSelection &&
                    (selectionMode === "single" || !showSelectionCheckbox) &&
                    "cursor-pointer hover:bg-muted/50"
                )}
                onClick={() => {
                  if (enableRowSelection && (selectionMode === "single" || !showSelectionCheckbox)) {
                    row.toggleSelected(!row.getIsSelected())
                  }
                }}
                style={{
                  transform: virtualRow ? `translateY(${virtualRow.start}px)` : undefined,
                  height: virtualRow ? `${virtualRow.size}px` : "40px",
                }}
              >
                {row.getIsGrouped() ? (
                  <TableCell className="flex items-center gap-2 flex-1" style={{ width: "100%" }}>
                    <button
                      onClick={row.getToggleExpandedHandler()}
                      className="flex items-center gap-2"
                      style={{
                        cursor: row.getCanExpand() ? "pointer" : "default",
                      }}
                    >
                      {row.getIsExpanded() ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                      {(() => {
                        const cell = row.getVisibleCells().find((c) => c.column.id === row.groupingColumnId)
                        if (cell) return <DataGridCellRenderer cell={cell} />
                        return <span>{formatValue(row.getValue(row.groupingColumnId!))}</span>
                      })()}
                      <span className="text-muted-foreground">({row.subRows.length})</span>
                    </button>
                  </TableCell>
                ) : (
                  row.getVisibleCells().map((cell) => (
                    <TableCell
                      key={cell.id}
                      style={{
                        ...getCommonPinningStyles(cell.column),
                        display: "flex",
                        alignItems: "center",
                      }}
                      className="flex items-center overflow-hidden"
                    >
                      <DataGridCellRenderer cell={cell} />
                    </TableCell>
                  ))
                )}
              </TableRow>
            </ContextMenuTrigger>
            <ContextMenuContent>
              <ContextMenuItem
                onClick={() => navigator.clipboard.writeText(JSON.stringify(row.original, null, 2))}
              >
                Copy JSON
              </ContextMenuItem>
              <ContextMenuItem
                onClick={() => {
                  const values = row
                    .getVisibleCells()
                    .map((cell) => cell.getValue())
                    .join("\t")
                  navigator.clipboard.writeText(values)
                }}
              >
                Copy Row Values
              </ContextMenuItem>
            </ContextMenuContent>
          </ContextMenu>
        )
      })}
    </TableBody>
  )
}

export const DataGridBody = React.memo(DataGridBodyInner) as typeof DataGridBodyInner
