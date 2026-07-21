// DataGrid Web Worker for handling large dataset operations
import { SortingState, ColumnFiltersState } from "@tanstack/react-table"

self.onmessage = (e: MessageEvent) => {
  const { data, sorting, filters, globalFilter } = e.data

  let result = [...data]

  // 1. Filtering
  if (filters && filters.length > 0) {
    result = result.filter((row) => {
      return filters.every((filter: any) => {
        const value = row[filter.id]
        const filterValue = filter.value
        if (typeof filterValue === "string") {
          return String(value).toLowerCase().includes(filterValue.toLowerCase())
        }
        return value === filterValue
      })
    })
  }

  // 2. Global Filtering
  if (globalFilter) {
    const search = String(globalFilter).toLowerCase()
    result = result.filter((row) => {
      return Object.values(row).some((val) =>
        String(val).toLowerCase().includes(search)
      )
    })
  }

  // 3. Sorting
  if (sorting && sorting.length > 0) {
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

  self.postMessage({ result })
}
