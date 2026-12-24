import { create } from 'zustand'
import type { IconStyle } from '@/types/icon'
import { useSelectionStore } from '@/stores/selectionStore'

interface FilterState {
  searchQuery: string
  category: string
  style: IconStyle
  /** The style the grid draws. It trails `style` so the controls can finish moving first. */
  gridStyle: IconStyle
  setSearchQuery: (query: string) => void
  setCategory: (category: string) => void
  setStyle: (style: IconStyle) => void
  reset: () => void
}

/** A little over the sliding thumb's run: redrawing the grid holds up any animation still going. */
const GRID_DELAY_MS = 300
let gridTimer: ReturnType<typeof setTimeout> | undefined

export const useFilterStore = create<FilterState>((set) => ({
  searchQuery: '',
  category: 'all',
  style: 'outline',
  gridStyle: 'outline',
  setSearchQuery: (query) => set({ searchQuery: query }),
  setCategory: (category) =>
    set((state) => {
      if (state.category === category) return state
      if (useSelectionStore.getState().count > 0) {
        useSelectionStore.getState().clear()
      }
      return { category }
    }),
  setStyle: (style) => {
    set({ style })
    clearTimeout(gridTimer)
    gridTimer = setTimeout(() => set({ gridStyle: style }), GRID_DELAY_MS)
  },
  reset: () => {
    clearTimeout(gridTimer)
    set({ searchQuery: '', category: 'all', style: 'outline', gridStyle: 'outline' })
  },
}))
