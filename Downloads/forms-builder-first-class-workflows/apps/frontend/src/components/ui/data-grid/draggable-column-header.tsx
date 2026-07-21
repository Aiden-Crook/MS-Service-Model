import { Header, flexRender } from "@tanstack/react-table"
import { TableHead } from "@/components/ui/table"
import { CSSProperties } from "react"
import { cn } from "@/lib/utils"

interface DraggableColumnHeaderProps<TData, TValue> {
  header: Header<TData, TValue>
}

export function DraggableColumnHeader<TData, TValue>({
  header,
}: DraggableColumnHeaderProps<TData, TValue>) {
  const column = header.column
  const isPinned = column.getIsPinned()
  const isLastLeft = isPinned === "left" && column.getIsLastColumn("left")
  const isFirstRight = isPinned === "right" && column.getIsFirstColumn("right")
  const headerMeta = column.columnDef.meta as any

  const style: CSSProperties = {
    position: isPinned ? "sticky" : "relative",
    width: header.getSize(),
    zIndex: isPinned ? 1 : 0,
    left: isPinned === "left" ? `${column.getStart("left")}px` : undefined,
    right: isPinned === "right" ? `${column.getAfter("right")}px` : undefined,
    boxShadow: isLastLeft
      ? "-4px 0 4px -4px gray inset"
      : isFirstRight
      ? "4px 0 4px -4px gray inset"
      : undefined,
    backgroundColor: isPinned ? "var(--background)" : undefined,
  }

  return (
    <TableHead
      style={style}
      className={cn(
        "bg-muted/50 font-semibold text-foreground transition-colors",
        headerMeta?.headerClassName
      )}
    >
      <div className="flex items-center space-x-2 py-2 px-1">
        {header.isPlaceholder
          ? null
          : flexRender(header.column.columnDef.header, header.getContext())}
      </div>
    </TableHead>
  )
}
