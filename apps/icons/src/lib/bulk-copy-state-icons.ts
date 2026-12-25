import type { ButtonStateIcon } from 'design-system'

/** Idle → success strip for bulk bar copy and info-panel snippet copy. */
export const BULK_COPY_STATE_ICONS = [
  { iconName: 'copy', iconStyle: 'line' },
  {
    iconName: 'check-mark',
    iconStyle: 'line',
    color: 'var(--color-intent-success-strong)',
  },
] as const satisfies [ButtonStateIcon, ButtonStateIcon]
