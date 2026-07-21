import { useState, useEffect, useRef, useCallback } from "react"
import { SortingState, ColumnFiltersState } from "@tanstack/react-table"

interface WorkerParams {
  data: any[]
  sorting: SortingState
  filters: ColumnFiltersState
  globalFilter: string
}

export function useDataGridWorker({ data, sorting, filters, globalFilter }: WorkerParams) {
  const [processedData, setProcessedData] = useState(data)
  const [isProcessing, setIsProcessing] = useState(false)
  const workerRef = useRef<Worker | null>(null)

  useEffect(() => {
    // Initialize worker
    workerRef.current = new Worker(
      new URL("./data-grid.worker.ts", import.meta.url),
      { type: "module" }
    )

    workerRef.current.onmessage = (e) => {
      setProcessedData(e.data.result)
      setIsProcessing(false)
    }

    return () => {
      workerRef.current?.terminate()
    }
  }, [])

  useEffect(() => {
    if (!workerRef.current || data.length < 1000) {
      // For small datasets, perform filtering/sorting locally to avoid worker overhead
      let result = [...data]

      // Filtering
      if (filters.length > 0) {
        result = result.filter((row) => {
          return filters.every((filter) => {
            const value = row[filter.id]
            const filterValue = filter.value
            if (typeof filterValue === "string") {
              return String(value).toLowerCase().includes(filterValue.toLowerCase())
            }
            return value === filterValue
          })
        })
      }

      // Global Filtering
      if (globalFilter) {
        const search = globalFilter.toLowerCase()
        result = result.filter((row) => {
          return Object.values(row).some((val) =>
            String(val).toLowerCase().includes(search)
          )
        })
      }

      // Sorting
      if (sorting.length > 0) {
        const { id, desc } = sorting[0]
        result.sort((a, b) => {
          const valA = a[id]
          const valB = b[id]
          if (valA === valB) return 0
          if (valA === null || valA === undefined) return 1
          if (valB === null || valB === undefined) return -1
          const comparison = valA < valB ? -1 : 1
          return desc ? -comparison : comparison
        })
      }

      setProcessedData(result)
      setIsProcessing(false)
      return
    }

    setIsProcessing(true)
    workerRef.current.postMessage({
      data,
      sorting,
      filters,
      globalFilter,
    })
  }, [data, sorting, filters, globalFilter])

  return { processedData, isProcessing }
}
