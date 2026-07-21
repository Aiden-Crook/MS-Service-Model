import { useEffect, useState, useCallback } from "react"
import { Column, Row, Table } from "@tanstack/react-table"
import { formatValue } from "@/utils/form-utils"
import { Input } from "@/components/ui/input"
import { Lock, AlertCircle } from "lucide-react"
import { z } from "zod"
import { cn } from "@/lib/utils"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"

interface DataGridEditableCellProps<TData> {
  getValue: () => any
  row: Row<TData>
  column: Column<TData, unknown>
  table: Table<TData>
}

export function DataGridEditableCell<TData>({
  getValue,
  row,
  column,
  table,
}: DataGridEditableCellProps<TData>) {
  const initialValue = getValue()
  const [value, setValue] = useState(initialValue)
  const [error, setError] = useState<string | null>(null)

  // Check read-only status from table meta or column meta
  const isGlobalReadOnly = (table.options.meta as any)?.readOnly;
  const isColumnReadOnly = (column.columnDef.meta as any)?.readOnly;
  const isReadOnly = isGlobalReadOnly || isColumnReadOnly;

  // Get validation schema from column meta if provided
  const schema = (column.columnDef.meta as any)?.schema as z.ZodTypeAny | undefined

  useEffect(() => {
    setValue(initialValue)
    setError(null)
  }, [initialValue])

  const validate = useCallback((val: any) => {
    if (!schema) return true
    try {
      schema.parse(val)
      setError(null)
      return true
    } catch (e) {
      if (e instanceof z.ZodError) {
        setError(e.issues[0].message)
      } else {
        setError("Invalid input")
      }
      return false
    }
  }, [schema])

  const onBlur = () => {
    if (validate(value)) {
      // @ts-ignore
      table.options.meta?.updateData(row.index, column.id, value)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      onBlur()
      // @ts-ignore
      e.target.blur()
    }
    if (e.key === 'Escape') {
      setValue(initialValue)
      setError(null)
      // @ts-ignore
      e.target.blur()
    }
  }

  if (isReadOnly) {
    return (
      <div className="flex items-center h-8 w-full px-2 text-muted-foreground bg-muted/20 rounded-sm">
        <span className="truncate flex-1">{formatValue(value)}</span>
      </div>
    )
  }

  return (
    <div className="relative flex items-center w-full group">
      <Input
        value={typeof value === 'object' ? formatValue(value) : value}
        onChange={(e) => {
          setValue(e.target.value)
          if (error) validate(e.target.value)
        }}
        onBlur={onBlur}
        onKeyDown={handleKeyDown}
        className={cn(
          "h-8 w-full border-0 bg-transparent p-0 focus-visible:ring-0 focus-visible:ring-offset-0 px-2 rounded-sm transition-all",
          "hover:bg-muted/30 hover:ring-1 hover:ring-ring/20 focus:bg-background",
          error ? "ring-1 ring-destructive focus:ring-destructive" : ""
        )}
      />
      {error && (
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <AlertCircle className="absolute right-2 h-4 w-4 text-destructive" />
            </TooltipTrigger>
            <TooltipContent className="bg-destructive text-destructive-foreground border-destructive">
              <p>{error}</p>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      )}
    </div>
  )
}
