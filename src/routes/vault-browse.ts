import type { VaultAccess } from '../infrastructure/api/vault'
import { isClassificationLevel, type ClassificationLevel } from '../lib/classification'

export type VaultView = 'my' | 'shared' | 'browse' | 'trash'
export type VaultPageSize = 25 | 50 | 100

export interface VaultBrowseState {
  view: VaultView
  classification: ClassificationLevel | null
  owner: string
  page: number
  size: VaultPageSize
}

export const VAULT_VIEWS: readonly VaultView[] = ['my', 'shared', 'browse', 'trash']
export const VAULT_PAGE_SIZES: readonly VaultPageSize[] = [25, 50, 100]

const DEFAULT_STATE: VaultBrowseState = {
  view: 'browse',
  classification: null,
  owner: '',
  page: 1,
  size: 50,
}

export function parseVaultBrowseState(params: URLSearchParams): VaultBrowseState {
  const view = params.get('view')
  const classification = Number(params.get('classification'))
  const page = Number(params.get('page'))
  const size = Number(params.get('size'))
  const owner = (params.get('owner') ?? '').trim()
  return {
    view: VAULT_VIEWS.includes(view as VaultView) ? (view as VaultView) : DEFAULT_STATE.view,
    classification:
      params.get('classification') !== null && isClassificationLevel(classification)
        ? classification
        : null,
    owner,
    page: Number.isInteger(page) && page >= 1 ? page : 1,
    size: VAULT_PAGE_SIZES.includes(size as VaultPageSize)
      ? (size as VaultPageSize)
      : DEFAULT_STATE.size,
  }
}

export function serializeVaultBrowseState(state: VaultBrowseState): URLSearchParams {
  const params = new URLSearchParams()
  if (state.view !== DEFAULT_STATE.view) params.set('view', state.view)
  if (state.classification !== null) params.set('classification', String(state.classification))
  if (state.owner) params.set('owner', state.owner)
  if (state.page !== DEFAULT_STATE.page) params.set('page', String(state.page))
  if (state.size !== DEFAULT_STATE.size) params.set('size', String(state.size))
  return params
}

export function accessLabel(access: VaultAccess): string {
  if (access === 'own') return 'Own'
  if (access === 'shared') return 'Shared'
  return 'Clearance'
}

export function formatVaultTimestamp(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return `${date.toISOString().slice(0, 16).replace('T', ' ')} UTC`
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return 'Unknown size'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

const MIME_EXTENSIONS: Record<string, string> = {
  'application/pdf': 'pdf',
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/gif': 'gif',
  'image/webp': 'webp',
  'text/plain': 'txt',
  'text/markdown': 'md',
  'text/csv': 'csv',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'pptx',
}

export function extensionForMime(mimeType: string): string {
  return MIME_EXTENSIONS[mimeType.toLowerCase()] ?? ''
}

const KNOWN_EXTENSIONS = new Set(Object.values(MIME_EXTENSIONS))

export function hasKnownExtension(filename: string): boolean {
  const match = /\.([A-Za-z0-9]{1,8})$/.exec(filename)
  return match !== null && KNOWN_EXTENSIONS.has(match[1].toLowerCase())
}
