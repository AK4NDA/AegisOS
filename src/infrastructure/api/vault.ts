import type { ClassificationLevel } from '../../lib/classification'
import { apiGet } from './client'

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
