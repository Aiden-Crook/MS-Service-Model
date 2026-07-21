import { CellRenderer, BadgeRenderer, CurrencyRenderer, DateRenderer } from "./index"

export const rendererRegistry: Record<string, CellRenderer> = {
  badge: BadgeRenderer,
  currency: CurrencyRenderer,
  date: DateRenderer,
}

/**
 * Hook to use the renderer registry
 */
export function useCellRenderer(name?: string): CellRenderer | null {
  if (!name) return null
  return rendererRegistry[name] || null
}
