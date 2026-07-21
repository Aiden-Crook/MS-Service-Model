"use client"

import { Table } from "@tanstack/react-table"
import { Download, X, FileJson, FileSpreadsheet } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Filter } from "lucide-react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

interface DataGridToolbarProps<TData> {
  table: Table<TData>
  showSearch?: boolean
  showExport?: boolean
  showAdvancedFilters?: boolean
}

export function DataGridToolbar<TData>({
  table,
  showSearch = true,
  showExport = true,
  showAdvancedFilters = true,
}: DataGridToolbarProps<TData>) {
  const isFiltered = table.getState().columnFilters.length > 0
  const selectedRows = table.getFilteredSelectedRowModel().rows
  const hasSelection = selectedRows.length > 0

  const handleExport = (format: 'csv' | 'json', onlySelected: boolean) => {
    const rows = onlySelected ? selectedRows : table.getFilteredRowModel().rows
    const visibleColumns = table
      .getVisibleFlatColumns()
      .filter((col) => col.id !== "select" && col.id !== "actions")

    if (format === 'csv') {
      const headers = visibleColumns
        .map((col) => `"${col.columnDef.header?.toString() || col.id}"`)
        .join(",")

      const csvContent =
        "data:text/csv;charset=utf-8," +
        headers +
        "\n" +
        rows
          .map((row) =>
            visibleColumns
              .map((col) => {
                const value = row.getValue(col.id)
                return `"${value === null || value === undefined ? "" : value}"`
              })
              .join(",")
          )
          .join("\n")

      const encodedUri = encodeURI(csvContent)
      const link = document.createElement("a")
      link.setAttribute("href", encodedUri)
      link.setAttribute("download", `data_export_${onlySelected ? 'selected' : 'all'}.csv`)
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
    } else if (format === 'json') {
      const data = rows.map(row => {
        const obj: any = {}
        visibleColumns.forEach(col => {
          obj[col.id] = row.getValue(col.id)
        })
        return obj
      })

      const jsonContent = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(data, null, 2))
      const link = document.createElement("a")
      link.setAttribute("href", jsonContent)
      link.setAttribute("download", `data_export_${onlySelected ? 'selected' : 'all'}.json`)
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
    }
  }

  return (
    <div className="flex items-center justify-between">
      <div className="flex flex-1 items-center space-x-2">
        {showSearch && (
          <Input
            placeholder="Filter all columns..."
            value={(table.getState().globalFilter as string) ?? ""}
            onChange={(event) => table.setGlobalFilter(event.target.value)}
            className="h-8 w-[150px] sm:w-[200px] lg:w-[250px]"
          />
        )}
        {showAdvancedFilters && (
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" size="sm" className="h-8 flex" type="button">
                <Filter className="mr-2 h-4 w-4" />
                Advanced
                {isFiltered && (
                  <span className="ml-2 rounded-sm bg-primary px-1 text-[10px] text-primary-foreground">
                    {table.getState().columnFilters.length}
                  </span>
                )}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-[300px] p-4" align="start">
              <div className="space-y-4">
                <h4 className="font-medium leading-none">Column Filters</h4>
                <div className="grid gap-4 max-h-[300px] overflow-auto pr-2">
                  {table
                    .getAllColumns()
                    .filter((col) => col.getCanFilter() && col.id !== "select")
                    .map((column) => (
                      <div key={column.id} className="space-y-2">
                        <label className="text-xs font-medium capitalize">
                          {typeof column.columnDef.header === "string" ? column.columnDef.header : column.id}
                        </label>
                        <Input
                          placeholder={`Filter ${column.id}...`}
                          value={(column.getFilterValue() as string) ?? ""}
                          onChange={(event) => column.setFilterValue(event.target.value)}
                          className="h-8"
                        />
                      </div>
                    ))}
                </div>
                {isFiltered && (
                  <Button variant="ghost" onClick={() => table.resetColumnFilters()} className="h-8 w-full" type="button">
                    Reset Filters
                  </Button>
                )}
              </div>
            </PopoverContent>
          </Popover>
        )}
        {isFiltered && (
          <Button
            variant="ghost"
            onClick={() => {
              table.resetColumnFilters()
              table.setGlobalFilter("")
            }}
            className="h-8 px-2 lg:px-3"
            type="button"
          >
            Clear All
            <X className="ml-2 h-4 w-4" />
          </Button>
        )}
      </div>
      <div className="flex items-center space-x-2">
        {showExport && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                className="h-8 flex"
                type="button"
              >
                <Download className="mr-2 h-4 w-4" />
                Export
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-[200px]">
              <DropdownMenuLabel>Export Options</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => handleExport('csv', false)}>
                <FileSpreadsheet className="mr-2 h-4 w-4" />
                Export All (CSV)
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => handleExport('json', false)}>
                <FileJson className="mr-2 h-4 w-4" />
                Export All (JSON)
              </DropdownMenuItem>
              {hasSelection && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => handleExport('csv', true)}>
                    <FileSpreadsheet className="mr-2 h-4 w-4" />
                    Export Selected (CSV)
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => handleExport('json', true)}>
                    <FileJson className="mr-2 h-4 w-4" />
                    Export Selected (JSON)
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
    </div>
  )
}
