"use client"

import * as React from "react"
import { Column, flexRender, HeaderGroup, Table } from "@tanstack/react-table"
import { TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { DraggableColumnHeader } from "./draggable-column-header"
import { cn } from "@/lib/utils"

interface DataGridHeaderProps<TData> {
  table: Table<TData>
  columnOrder: string[]
}

export function DataGridHeader<TData>({ table, columnOrder }: DataGridHeaderProps<TData>) {
  return (
    <TableHeader className="grid w-full sticky top-0 z-20 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 shadow-sm">
      {table.getHeaderGroups().map((headerGroup) => (
        <TableRow key={headerGroup.id} className="flex w-full border-b transition-colors hover:bg-transparent">
          {headerGroup.headers.map((header) => (
            <DraggableColumnHeader key={header.id} header={header} />
          ))}
        </TableRow>
      ))}
    </TableHeader>
  )
}

export const DataGridHeaderMemo = React.memo(DataGridHeader) as typeof DataGridHeader
