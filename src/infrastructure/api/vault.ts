import type { ClassificationLevel } from '../../lib/classification'
import { apiDelete, apiGet, apiPatch, apiRequestBlob, apiUpload } from './client'

export type VaultAccess = 'own' | 'shared' | 'clearance'

export interface VaultRow {
  id: string
  title: string
  description: string | null
  owner_id: string
  owner_username: string
  classification: ClassificationLevel
  is_owner: boolean
  access: VaultAccess
  folder_id: string | null
  created_at: string
  updated_at: string
}

export interface VaultPage {
  documents: VaultRow[]
  total: number
  limit: number
  offset: number
}

export interface VaultBrowseParams {
  classification?: number
  owner?: string
  limit?: number
  offset?: number
}

export interface FolderSummary {
  id: string
  name: string
}

export interface FolderList {
  folders: FolderSummary[]
}

export function vaultBrowse(params: VaultBrowseParams): Promise<VaultPage> {
  const search = new URLSearchParams()
  if (params.classification !== undefined) {
    search.set('classification', String(params.classification))
  }
  if (params.owner) search.set('owner', params.owner)
  if (params.limit !== undefined) search.set('limit', String(params.limit))
  if (params.offset !== undefined) search.set('offset', String(params.offset))
  const query = search.toString()
  return apiGet<VaultPage>(`/vault${query ? `?${query}` : ''}`)
}

export function listFolders(): Promise<FolderList> {
  return apiGet<FolderList>('/folders')
}

export async function findVaultRow(id: string): Promise<VaultRow | null> {
  let offset = 0
  for (;;) {
    const page = await vaultBrowse({ limit: 100, offset })
    const hit = page.documents.find((doc) => doc.id === id)
    if (hit) return hit
    offset += page.documents.length
    if (page.documents.length === 0 || offset >= page.total) return null
  }
}

export interface DocumentMeta {
  id: string
  title: string
  description: string | null
  owner_id: string
  folder_id: string | null
  classification: ClassificationLevel
  created_at: string
  updated_at: string
}

export interface VersionMeta {
  version_number: number
  classification: ClassificationLevel
  size_bytes: number
  mime_type: string
  created_by: string
  created_at: string
  is_current: boolean
}

export interface VersionList {
  versions: VersionMeta[]
}

export const DOCUMENT_MIME_TYPES: readonly string[] = [
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/gif',
  'image/webp',
  'text/plain',
  'text/markdown',
  'text/csv',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
]

export const MAX_DOCUMENT_BYTES = 25 * 1024 * 1024
export const MAX_DOCUMENT_TITLE_LENGTH = 300
export const MAX_DOCUMENT_DESCRIPTION_LENGTH = 2000

export function listDocumentVersions(id: string): Promise<VersionList> {
  return apiGet<VersionList>(`/documents/${id}/versions`)
}

export function downloadDocumentContent(id: string) {
  return apiRequestBlob(`/documents/${id}/content`)
}

export function createDocumentVersion(
  id: string,
  input: { file: File; title?: string; description?: string },
): Promise<DocumentMeta> {
  const form = new FormData()
  form.append('file', input.file)
  if (input.title) form.append('title', input.title)
  if (input.description) form.append('description', input.description)
  return apiUpload<DocumentMeta>(`/documents/${id}/versions`, form)
}

export function moveDocument(id: string, folderId: string | null): Promise<DocumentMeta> {
  return apiPatch<DocumentMeta>(`/documents/${id}`, { folder_id: folderId })
}

export function deleteDocument(id: string): Promise<void> {
  return apiDelete<void>(`/documents/${id}`)
}
