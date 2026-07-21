import * as React from "react"
import { Row, Column, Table } from "@tanstack/react-table"
import { Badge } from "@/components/ui/badge"
import { formatValue } from "@/utils/form-utils"

export interface CellRendererProps<TData = any> {
  value: any
  row: Row<TData>
  column: Column<TData, unknown>
  table: Table<TData>
}

export type CellRenderer<TData = any> = React.ComponentType<CellRendererProps<TData>>

export const BadgeRenderer: CellRenderer = ({ value }) => {
  if (value === undefined || value === null) return null
  return <Badge variant="secondary">{formatValue(value)}</Badge>
}

export const CurrencyRenderer: CellRenderer = ({ value }) => {
  const amount = parseFloat(value)
  if (isNaN(amount)) return <span>{formatValue(value)}</span>
  return (
    <span className="font-mono font-medium">
      {new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
      }).format(amount)}
    </span>
  )
}

export const DateRenderer: CellRenderer = ({ value }) => {
  if (!value) return null
  const date = new Date(value)
  if (isNaN(date.getTime())) return <span>{formatValue(value)}</span>
  return (
    <span className="text-muted-foreground">
      {new Intl.DateTimeFormat("en-US", {
        dateStyle: "medium",
      }).format(date)}
    </span>
  )
}
