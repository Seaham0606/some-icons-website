import { create } from 'zustand'

/**
 * Theme preference. Kept in memory only, so every load (reopen or refresh) starts from `system`:
 * - `system` (default): `data-theme` follows `prefers-color-scheme` and updates when OS changes.
 * - `light` | `dark`: header control override; lasts while this page stays open.
 */
type Theme = 'light' | 'dark' | 'system'

interface UIState {
  theme: Theme
  setTheme: (theme: Theme) => void
  getEffectiveTheme: () => 'light' | 'dark'
  sidebarOpen: boolean
  setSidebarOpen: (open: boolean) => void
  toggleSidebar: () => void
}

function getSystemTheme(): 'light' | 'dark' {
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

function applyEffectiveTheme(theme: Theme) {
  const effective = theme === 'system' ? getSystemTheme() : theme
  document.documentElement.setAttribute('data-theme', effective)
}

/**
 * Theme updates apply synchronously (no `document.startViewTransition`).
 * A root-level view transition snapshots the whole DOM; on the icon grid that forces the
 * browser to capture raster for hundreds of tiles and feels laggy. Prefer instant theme flip.
 */
function runThemeUpdate(update: () => void) {
  update()
}

export const useUIStore = create<UIState>()((set, get) => ({
  theme: 'system',
  setTheme: (theme) => {
    runThemeUpdate(() => {
      set({ theme })
      applyEffectiveTheme(theme)
    })
  },
  getEffectiveTheme: () => {
    const { theme } = get()
    return theme === 'system' ? getSystemTheme() : theme
  },
  sidebarOpen: false,
  setSidebarOpen: (open) => set({ sidebarOpen: open }),
  toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),
}))

export function initTheme() {
  applyEffectiveTheme('system')

  // Listen for system theme changes when using 'system' preference
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    const currentTheme = useUIStore.getState().theme
    if (currentTheme === 'system') {
      runThemeUpdate(() => applyEffectiveTheme('system'))
    }
  })
}
