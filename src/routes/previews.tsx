import { useState } from 'react'
import { QueryClient, QueryClientProvider, type QueryFunctionContext } from '@tanstack/react-query'
import type { ClassificationLevel } from '../lib/classification'
import type { MfaEnrollStart } from '../infrastructure/api/types'
import type { VaultBrowseParams, VaultRow } from '../infrastructure/api/vault'
import { setPendingAuth } from '../infrastructure/pending-auth'
import { markAnonymous } from '../infrastructure/session'
import { EnrollPage, MfaPage } from './auth'
import { VaultDesktop } from './vault'
import { VaultDocumentPage } from './vault-document'

const PREVIEW_ENROLL: MfaEnrollStart = {
  secret: 'JBSWY3DPEHPK3PXP',
  otpauth_uri: 'otpauth://totp/AegisOS:preview?secret=JBSWY3DPEHPK3PXP',
  qr_svg:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 29 29" shape-rendering="crispEdges"><rect width="29" height="29" fill="#fff"/><path fill="#0B0F0D" d="M1 1h7v7H1zM2 2v5h5V2zM3 3h3v3H3zM21 1h7v7h-7zM22 2v5h5V2zM23 3h3v3h-3zM1 21h7v7H1zM2 22v5h5v-5zM3 23h3v3H3zM10 1h2v2h-2zM14 1h3v2h-3zM18 2h2v3h-2zM10 4h3v2h-3zM14 5h2v3h-2zM1 10h2v2H1zM5 10h3v3H5zM10 9h4v2h-4zM16 9h2v4h-2zM20 10h3v2h-3zM25 10h3v3h-3zM2 14h3v2H2zM7 14h2v3H7zM11 13h3v3h-3zM16 15h4v2h-4zM22 14h2v3h-2zM26 15h2v2h-2zM1 17h3v2H1zM6 18h3v2H6zM11 18h2v2h-2zM15 18h3v3h-3zM20 18h4v2h-4zM26 18h2v3h-2zM10 21h3v2h-3zM15 22h2v3h-2zM19 21h3v3h-3zM24 21h4v2h-4zM10 25h2v3h-2zM14 26h4v2h-4zM20 25h3v3h-3zM25 25h3v3h-3z"/></svg>',
}

export function MfaPreviewPage() {
  const [ready] = useState(() => {
    setPendingAuth('preview-token', 300)
    return true
  })
  return ready ? <MfaPage /> : null
}

export function EnrollPreviewPage() {
  return <EnrollPage previewData={PREVIEW_ENROLL} />
}

const PREVIEW_OWNERS = ['asmith', 'bjones', 'cdyer']
const PREVIEW_FOLDERS = [
  { id: 'f1', name: 'Operations' },
  { id: 'f2', name: 'Intel Reports' },
]

const PREVIEW_DOCS: VaultRow[] = Array.from({ length: 60 }, (_, i) => ({
  id: `pv${i}`,
  title: `Briefing_${String(i + 1).padStart(3, '0')}.pdf`,
  description: i % 3 === 0 ? 'Quarterly briefing notes' : null,
  owner_id: `u${i % 3}`,
  owner_username: PREVIEW_OWNERS[i % 3] as string,
  classification: ((i % 5) + 1) as ClassificationLevel,
  is_owner: i % 4 === 0,
  access: i % 4 === 0 ? 'own' : i % 3 === 0 ? 'shared' : 'clearance',
  folder_id: i % 5 === 0 ? null : i % 2 === 0 ? 'f1' : 'f2',
  created_at: '2026-12-01T10:00:00Z',
  updated_at: `2026-12-${String(1 + (i % 28)).padStart(2, '0')}T14:35:00Z`,
}))

function previewQueryFn({ queryKey }: QueryFunctionContext): Promise<unknown> {
  const [domain, , params] = queryKey
  if (domain === 'vault') {
    const p = params as VaultBrowseParams
    const limit = p.limit ?? 50
    const offset = p.offset ?? 0
    const filtered = PREVIEW_DOCS.filter(
      (d) =>
        (p.classification === undefined || d.classification === p.classification) &&
        (!p.owner || d.owner_username.toLowerCase() === p.owner.toLowerCase()),
    )
    return Promise.resolve({
      documents: filtered.slice(offset, offset + limit),
      total: filtered.length,
      limit,
      offset,
    })
  }
  if (domain === 'folders') return Promise.resolve({ folders: PREVIEW_FOLDERS })
  if (domain === 'documents') {
    return Promise.resolve({
      versions: [
        {
          version_number: 1,
          classification: 3,
          size_bytes: 245_760,
          mime_type: 'application/pdf',
          created_by: 'u0',
          created_at: '2026-12-01T10:00:00Z',
          is_current: false,
        },
        {
          version_number: 2,
          classification: 3,
          size_bytes: 251_904,
          mime_type: 'application/pdf',
          created_by: 'u0',
          created_at: '2026-12-20T14:35:00Z',
          is_current: true,
        },
      ],
    })
  }
  return Promise.reject(new Error(`No preview fixture for ${String(domain)}`))
}

function createVaultPreviewClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        queryFn: previewQueryFn,
        staleTime: Infinity,
        refetchOnWindowFocus: false,
        retry: false,
      },
    },
  })
}

export function VaultBrowsePreviewPage() {
  const [client] = useState(createVaultPreviewClient)
  return (
    <QueryClientProvider client={client}>
      <VaultDesktop operatorName="Demo Officer" clearance={3} documentPathPrefix="/__vault/doc" />
    </QueryClientProvider>
  )
}

export function VaultDocumentPreviewPage() {
  const [client] = useState(createVaultPreviewClient)
  const [ready] = useState(() => {
    markAnonymous()
    return true
  })
  if (!ready) return null
  return (
    <QueryClientProvider client={client}>
      <VaultDocumentPage documentPathPrefix="/__vault" />
    </QueryClientProvider>
  )
}
