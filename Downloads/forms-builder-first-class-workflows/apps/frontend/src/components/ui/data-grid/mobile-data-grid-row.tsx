"use client"

import * as React from "react"
import { flexRender, Row, Cell } from "@tanstack/react-table"
import { ChevronRight, ChevronDown } from "lucide-react"
import { cn } from "@/lib/utils"
import { Card, CardContent } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Button } from "@/components/ui/button"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from "@/components/ui/context-menu"
import { rendererRegistry } from "./renderers/registry"
import { formatValue } from "@/utils/form-utils"

interface MobileDataGridRowProps<TData> {
  row: Row<TData>
  selectionMode: string
  enableRowSelection: boolean
  showSelectionCheckbox: boolean
  style?: React.CSSProperties
}

/**
 * Renders a single cell for mobile, checking for custom renderers
 */
const MobileCellRenderer = React.memo(({ cell }: { cell: Cell<any, any> }) => {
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

MobileCellRenderer.displayName = "MobileCellRenderer"

function MobileDataGridRowInner<TData>({
  row,
  selectionMode,
  enableRowSelection,
  showSelectionCheckbox,
  style
}: MobileDataGridRowProps<TData>) {
  const [isOpen, setIsOpen] = React.useState(false)

  const cells = row.getVisibleCells()
  const contentCells = cells.filter((cell) => cell.column.id !== "select")

  if (contentCells.length === 0) return null

  const primaryCell = contentCells[0]
  const otherCells = contentCells.slice(1)

  return (
    <div style={style} className="p-2">
      <ContextMenu>
        <ContextMenuTrigger asChild>
          <Card
            className={cn(
              row.getIsSelected() && "border-primary",
              (selectionMode === "single" || (selectionMode === "multiple" && !showSelectionCheckbox)) &&
                "cursor-pointer active:bg-muted/50"
            )}
          >
            <CardContent className="p-4 space-y-0">
              <Collapsible open={isOpen} onOpenChange={setIsOpen}>
                <div className="flex items-center gap-3">
                  {enableRowSelection && selectionMode === "multiple" && showSelectionCheckbox && (
                    <Checkbox
                      checked={row.getIsSelected()}
                      onCheckedChange={(value) => row.toggleSelected(!!value)}
                      aria-label="Select row"
                    />
                  )}

                  <div
                    className="flex-1 font-medium truncate"
                    onClick={() => {
                      if (selectionMode === "single" || (selectionMode === "multiple" && !showSelectionCheckbox)) {
                        row.toggleSelected(!row.getIsSelected())
                      } else {
                        setIsOpen(!isOpen)
                      }
                    }}
                  >
                    <MobileCellRenderer cell={primaryCell} />
                  </div>

                  <CollapsibleTrigger asChild>
                    <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                      {isOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                      <span className="sr-only">Toggle details</span>
                    </Button>
                  </CollapsibleTrigger>
                </div>

                <CollapsibleContent className="pt-4 space-y-3">
                  {otherCells.map((cell) => (
                    <div key={cell.id} className="grid grid-cols-2 gap-2 text-sm border-b pb-2 last:border-0 last:pb-0">
                      <span className="font-medium text-muted-foreground break-words">
                        {typeof cell.column.columnDef.header === "string"
                          ? cell.column.columnDef.header
                          : cell.column.id}
                      </span>
                      <div className="break-words">
                        <MobileCellRenderer cell={cell} />
                      </div>
                    </div>
                  ))}
                </CollapsibleContent>
              </Collapsible>
            </CardContent>
          </Card>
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
    </div>
  )
}

export const MobileDataGridRow = React.memo(MobileDataGridRowInner) as typeof MobileDataGridRowInner
