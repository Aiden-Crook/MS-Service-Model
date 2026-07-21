"use client"

import * as React from "react"
import { Clock } from "lucide-react"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

export interface TimePickerProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string
}

const TimePicker = React.forwardRef<HTMLInputElement, TimePickerProps>(
  ({ className, label, ...props }, ref) => {
    return (
      <div className="grid gap-2">
        {label && <Label htmlFor={props.id}>{label}</Label>}
        <div className="relative">
          <Input
            type="time"
            className={cn("pl-10", className)}
            ref={ref}
            {...props}
          />
          <Clock className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
        </div>
      </div>
    )
  }
)
TimePicker.displayName = "TimePicker"

export { TimePicker }
