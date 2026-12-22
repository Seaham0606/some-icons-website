import { create } from 'zustand'
import { DEFAULT_ICON_SHAPE, type IconShape } from '@/lib/icon-shape'

interface ShapeState extends IconShape {
  setShape: (shape: Partial<IconShape>) => void
  reset: () => void
}

export const useShapeStore = create<ShapeState>((set) => ({
  ...DEFAULT_ICON_SHAPE,
  setShape: (shape) => set(shape),
  reset: () => set(DEFAULT_ICON_SHAPE),
}))
