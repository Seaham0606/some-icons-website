import { create } from 'zustand'
import type { VariableSettings } from '@/lib/variable-icon'

export const VARIABLE_DEFAULTS: VariableSettings = {
  roundness: 100,
  squircle: false,
  smoothing: 60,
  stroke: 100,
}

interface VariableState extends VariableSettings {
  set: (settings: Partial<VariableSettings>) => void
  reset: () => void
}

export const useVariableStore = create<VariableState>((set) => ({
  ...VARIABLE_DEFAULTS,
  set: (settings) => set(settings),
  reset: () => set(VARIABLE_DEFAULTS),
}))
