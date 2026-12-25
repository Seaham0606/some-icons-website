import { CDN_BASE_URL } from './constants'
import type { IconIndex } from '@/types/icon'
import type { ChangelogIndex } from '@/types/changelog'

// jsDelivr lets browsers keep a file for a week, so ask it each time whether
// the file changed.
const REVALIDATE: RequestInit = { cache: 'no-cache' }

/** A failed CDN request. Keeps the status so a rate limit is not retried. */
export class CdnError extends Error {
  readonly status: number

  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

export async function fetchIconIndex(): Promise<IconIndex> {
  const response = await fetch(`${CDN_BASE_URL}index.json`, REVALIDATE)
  if (!response.ok) {
    throw new CdnError('Failed to fetch icon index', response.status)
  }
  return response.json()
}

export async function fetchSvg(path: string): Promise<string> {
  const response = await fetch(`${CDN_BASE_URL}${path}`, REVALIDATE)
  if (!response.ok) {
    throw new CdnError(`Failed to fetch SVG: ${path}`, response.status)
  }
  return response.text()
}

export async function fetchChangelogIndex(): Promise<ChangelogIndex> {
  const response = await fetch('/assets/js/changelog-index.json', { cache: 'no-store' })
  if (!response.ok) {
    throw new Error('Failed to fetch changelog')
  }
  return response.json()
}
