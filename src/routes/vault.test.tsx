// @vitest-environment jsdom
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { MemoryRouter, Route, Routes, useLocation, type InitialEntry } from 'react-router'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { createQueryClient } from '../infrastructure/query-client'
import type { VaultRow, VersionMeta } from '../infrastructure/api/vault'
import { createDocumentVersion, MAX_DOCUMENT_BYTES } from '../infrastructure/api/vault'
import { ApiError } from '../infrastructure/api/types'
import { VaultDesktop } from './vault'
import { VaultDocumentPage } from './vault-document'

vi.mock('../infrastructure/api/vault', async (importOriginal) => {
  const mod = await importOriginal<typeof import('../infrastructure/api/vault')>()
  return { ...mod, createDocumentVersion: vi.fn() }
})

const BASE = 'http://localhost:3000'
const server = setupServer()

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
;(globalThis as Record<string, unknown>).ResizeObserver ??= ResizeObserverStub

const proto = window.HTMLElement.prototype as unknown as Record<string, unknown>
proto.hasPointerCapture ??= () => false
proto.setPointerCapture ??= () => {}
proto.releasePointerCapture ??= () => {}
proto.scrollIntoView ??= () => {}

function vaultRow(overrides: Partial<VaultRow> = {}): VaultRow {
  return {
    id: 'v1',
    title: 'Quarterly_Brief.pdf',
    description: 'Quarterly briefing notes',
    owner_id: 'u2',
    owner_username: 'asmith',
    classification: 3,
    is_owner: false,
    access: 'clearance',
    folder_id: null,
    created_at: '2026-12-01T10:00:00Z',
    updated_at: '2026-12-20T14:35:42Z',
    ...overrides,
  }
}

let vaultCalls = 0
let folderCalls = 0
let vaultRequestUrls: string[] = []

function useVaultHandlers(
  documents: VaultRow[] = [],
  total = documents.length,
  folders: { id: string; name: string }[] = [],
) {
  vaultCalls = 0
  folderCalls = 0
  vaultRequestUrls = []
  server.use(
    http.get(`${BASE}/v1/vault`, ({ request }) => {
      vaultCalls += 1
      vaultRequestUrls.push(request.url)
      const url = new URL(request.url)
      const limit = Number(url.searchParams.get('limit') ?? 50)
      const offset = Number(url.searchParams.get('offset') ?? 0)
      const classification = url.searchParams.get('classification')
      const owner = url.searchParams.get('owner')
      const filtered = documents.filter((d) => {
        if (classification && d.classification !== Number(classification)) return false
        if (owner && d.owner_username.toLowerCase() !== owner.toLowerCase()) return false
        return true
      })
      return HttpResponse.json({
        documents: filtered.slice(offset, offset + limit),
        total: classification || owner ? filtered.length : total,
        limit,
        offset,
      })
    }),
    http.get(`${BASE}/v1/folders`, () => {
      folderCalls += 1
      return HttpResponse.json({ folders })
    }),
    http.get(`${BASE}/v1/auth/me`, () =>
      HttpResponse.json({
        id: 'u1',
        username: 'officer',
        email: 'officer@example.com',
        display_name: 'Test Officer',
        role: 'user',
        clearance: 3,
        is_active: true,
        mfa_enrolled: true,
        created_at: '2026-01-01T00:00:00Z',
      }),
    ),
  )
}

let versionCalls = 0
let contentCalls = 0
let patchCalls = 0
let patchBodies: unknown[] = []
let deleteCalls = 0

const DEFAULT_VERSION: VersionMeta = {
  version_number: 1,
  classification: 3,
  size_bytes: 2048,
  mime_type: 'application/pdf',
  created_by: 'u2',
  created_at: '2026-12-01T10:00:00Z',
  is_current: true,
}

function documentMeta(row: VaultRow) {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    owner_id: row.owner_id,
    folder_id: row.folder_id,
    classification: row.classification,
    created_at: row.created_at,
    updated_at: row.updated_at,
  }
}

function useDocumentHandlers(
  row: VaultRow,
  options: {
    versions?: VersionMeta[]
    versionsStatus?: number
    contentStatus?: number
    contentDetail?: unknown
    patchStatus?: number
    patchDetail?: unknown
    deleteStatus?: number
  } = {},
) {
  versionCalls = 0
  contentCalls = 0
  patchCalls = 0
  patchBodies = []
  deleteCalls = 0
  server.use(
    http.get(`${BASE}/v1/documents/${row.id}/versions`, () => {
      versionCalls += 1
      if (options.versionsStatus) {
        return HttpResponse.json({ detail: 'nope' }, { status: options.versionsStatus })
      }
      return HttpResponse.json({ versions: options.versions ?? [DEFAULT_VERSION] })
    }),
    http.get(`${BASE}/v1/documents/${row.id}/content`, () => {
      contentCalls += 1
      if (options.contentStatus) {
        return HttpResponse.json(
          { detail: options.contentDetail ?? 'denied' },
          { status: options.contentStatus },
        )
      }
      return new HttpResponse('PDF-BYTES', {
        headers: { 'content-type': 'application/pdf' },
      })
    }),
    http.patch(`${BASE}/v1/documents/${row.id}`, async ({ request }) => {
      patchCalls += 1
      patchBodies.push(await request.json())
      if (options.patchStatus) {
        return HttpResponse.json(
          { detail: options.patchDetail ?? 'patch failed' },
          { status: options.patchStatus },
        )
      }
      return HttpResponse.json(documentMeta(row))
    }),
    http.delete(`${BASE}/v1/documents/${row.id}`, () => {
      deleteCalls += 1
      if (options.deleteStatus) {
        return HttpResponse.json({ detail: 'delete failed' }, { status: options.deleteStatus })
      }
      return new HttpResponse(null, { status: 204 })
    }),
  )
}

function LocationProbe() {
  const location = useLocation()
  return <output data-testid="location">{location.pathname + location.search}</output>
}

function renderVault(entry: InitialEntry = '/vault?view=my', ui?: React.ReactElement) {
  return render(
    <QueryClientProvider client={createQueryClient()}>
      <MemoryRouter initialEntries={[entry]}>
        <Routes>
          <Route
            path="/vault"
            element={
              ui ?? (
                <>
                  <VaultDesktop />
                  <LocationProbe />
                </>
              )
            }
          />
          <Route
            path="/vault/:id"
            element={
              <>
                <VaultDocumentPage />
                <LocationProbe />
              </>
            }
          />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeAll(() => {
  vi.stubEnv('VITE_API_BASE_URL', `${BASE}/v1`)
  server.listen({ onUnhandledFrame: 'error' })
})
afterEach(() => {
  cleanup()
  server.resetHandlers()
})
afterAll(() => {
  server.close()
  vi.unstubAllEnvs()
})

describe('VaultDesktop mock views', () => {
  it('renders the taskbar, explorer window, and dock', () => {
    renderVault()
    expect(screen.getByText('AegisOS')).toBeTruthy()
    expect(screen.getByLabelText('File Explorer Window')).toBeTruthy()
    expect(screen.getByText('AES-256 ENCRYPTED VOLUME · 42.8 GB / 100 GB')).toBeTruthy()
    expect(screen.getByText('AUDIT: ON · 2026-12-19 17:51 UTC')).toBeTruthy()
  })

  it('lists owned documents and shows the inspector', async () => {
    const user_ = userEvent.setup()
    renderVault()
    expect(screen.getAllByText('My Documents').length).toBeGreaterThan(0)
    await user_.click(screen.getAllByText('Border_Checkpoint_Memo.txt')[0] as HTMLElement)
    expect(screen.getAllByText('Border_Checkpoint_Memo.txt').length).toBeGreaterThan(0)
    expect(screen.getByText('Document Metadata')).toBeTruthy()
  })

  it('filters the document list through the taskbar search', async () => {
    const user_ = userEvent.setup()
    renderVault()
    await user_.type(screen.getByPlaceholderText(/search dossiers/i), 'Field_Relay')
    expect(screen.getAllByText('Field_Relay_Notes_Q4.txt').length).toBeGreaterThan(0)
    expect(screen.queryByText('Border_Checkpoint_Memo.txt')).toBeNull()
  })

  it('hides documents above the session clearance level', () => {
    render(
      <QueryClientProvider client={createQueryClient()}>
        <MemoryRouter initialEntries={['/vault?view=my']}>
          <VaultDesktop clearance={2} />
        </MemoryRouter>
      </QueryClientProvider>,
    )
    expect(screen.getAllByText('Border_Checkpoint_Memo.txt').length).toBeGreaterThan(0)
    expect(screen.queryByText('Field_Relay_Notes_Q4.txt')).toBeNull()
    expect(screen.queryByText('Asset_Vetting_Dossier.docx')).toBeNull()
    expect(screen.getByText(/CLEARANCE: LVL 2 · RESTRICTED/)).toBeTruthy()
  })

  it('shows the trash view from the URL and gates it by clearance', () => {
    renderVault('/vault?view=trash')
    expect(screen.getAllByText('Draft_Wiretap_Log_04.pdf').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Vendor_NDA_Old.pdf').length).toBeGreaterThan(0)
    expect(screen.queryByText('Nightwatch_Annex_Draft.pdf')).toBeNull()
    expect(
      screen.getAllByRole('button', { name: 'Purge Permanently' }).length,
    ).toBeGreaterThanOrEqual(2)
  })

  it('issues no vault API calls in mock views', () => {
    useVaultHandlers()
    renderVault('/vault?view=my')
    expect(vaultCalls).toBe(0)
    expect(folderCalls).toBe(0)
  })

  it('offers a sign out control when the session provides one', async () => {
    const user_ = userEvent.setup()
    const onSignOut = vi.fn()
    render(
      <QueryClientProvider client={createQueryClient()}>
        <MemoryRouter initialEntries={['/vault?view=my']}>
          <VaultDesktop onSignOut={onSignOut} />
        </MemoryRouter>
      </QueryClientProvider>,
    )
    await user_.click(screen.getByRole('button', { name: 'Log out' }))
    expect(onSignOut).toHaveBeenCalledTimes(1)
  })

  it('purges a trashed document after confirmation', async () => {
    const user_ = userEvent.setup()
    renderVault('/vault?view=trash')
    await user_.click(
      screen.getAllByRole('button', { name: 'Purge Permanently' })[0] as HTMLElement,
    )

    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText('Purge Permanently?')).toBeTruthy()
    await user_.click(within(dialog).getByRole('button', { name: 'Purge Permanently' }))

    expect(screen.queryByText('Draft_Wiretap_Log_04.pdf')).toBeNull()
    expect(screen.getAllByText('Vendor_NDA_Old.pdf').length).toBeGreaterThan(0)
  })
})

describe('VaultDesktop browse view', () => {
  it('is the default view and lists rows from GET /v1/vault', async () => {
    useVaultHandlers(
      [
        vaultRow({ id: 'v1', title: 'Quarterly_Brief.pdf' }),
        vaultRow({
          id: 'v2',
          title: 'Shared_Memo.pdf',
          owner_username: 'bsmith',
          access: 'shared',
          is_owner: false,
        }),
      ],
      2,
      [{ id: 'f1', name: 'Ops' }],
    )
    renderVault('/vault')
    expect(await screen.findByText('Quarterly_Brief.pdf')).toBeTruthy()
    expect(screen.getByText('Shared_Memo.pdf')).toBeTruthy()
    expect(screen.getAllByText('CONFIDENTIAL').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Clearance').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Shared').length).toBeGreaterThan(0)
    expect(screen.getByText(/Showing 1–2 of 2/)).toBeTruthy()
    expect(vaultCalls).toBeGreaterThan(0)
  })

  it('joins folder names and shows Unfiled for missing folders', async () => {
    useVaultHandlers(
      [
        vaultRow({ id: 'v1', folder_id: 'f1' }),
        vaultRow({ id: 'v2', title: 'Loose.pdf', folder_id: 'gone' }),
        vaultRow({ id: 'v3', title: 'Root.pdf', folder_id: null }),
      ],
      3,
      [{ id: 'f1', name: 'Ops' }],
    )
    renderVault('/vault')
    expect(await screen.findByText('Quarterly_Brief.pdf')).toBeTruthy()
    expect(screen.getAllByText(/Ops/).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Unfiled/).length).toBeGreaterThanOrEqual(2)
  })

  it('shows You for own documents', async () => {
    useVaultHandlers([vaultRow({ is_owner: true, access: 'own', owner_username: 'me' })], 1)
    renderVault('/vault')
    expect(await screen.findByText('Quarterly_Brief.pdf')).toBeTruthy()
    expect(screen.getByText(/You · Unfiled/)).toBeTruthy()
    expect(screen.getAllByText('Own').length).toBeGreaterThan(0)
  })

  it('sends classification and owner filters to the API and reflects them in the URL', async () => {
    const user_ = userEvent.setup()
    useVaultHandlers(
      [
        vaultRow(),
        vaultRow({
          id: 'v2',
          title: 'Other.pdf',
          owner_username: 'bjones',
          classification: 1,
        }),
      ],
      2,
    )
    renderVault('/vault')
    expect(await screen.findByText('Quarterly_Brief.pdf')).toBeTruthy()
    expect(screen.getByText('Other.pdf')).toBeTruthy()

    await user_.selectOptions(screen.getByRole('combobox', { name: /classification/i }), '3')
    await waitFor(() => expect(vaultCalls).toBeGreaterThan(1))

    const ownerInput = screen.getByPlaceholderText('exact username')
    await user_.type(ownerInput, 'asmith')
    await waitFor(() => expect(vaultCalls).toBeGreaterThan(2), { timeout: 2000 })

    const lastUrl = new URL(vaultRequestUrls.at(-1) ?? '')
    expect(lastUrl.searchParams.get('classification')).toBe('3')
    expect(lastUrl.searchParams.get('owner')).toBe('asmith')
    await waitFor(() => expect(screen.queryByText('Other.pdf')).toBeNull())
    expect(screen.getByTestId('location').textContent).toContain('classification=3')
    expect(screen.getByTestId('location').textContent).toContain('owner=asmith')
  })

  it('renders an empty state with clear filters when nothing matches', async () => {
    const user_ = userEvent.setup()
    useVaultHandlers([], 0)
    renderVault('/vault?classification=5&owner=nobody')
    expect(await screen.findByText('No documents match.')).toBeTruthy()
    await user_.click(screen.getByRole('button', { name: 'Clear filters' }))
    await waitFor(() =>
      expect(screen.getByText('Your vault is empty. Upload your first document.')).toBeTruthy(),
    )
  })

  it('shows the empty vault message when the readable set is empty', async () => {
    useVaultHandlers([], 0)
    renderVault('/vault')
    expect(await screen.findByText('Your vault is empty. Upload your first document.')).toBeTruthy()
    expect(screen.getByText('Showing 0–0 of 0')).toBeTruthy()
  })

  it('shows an error banner with retry when the vault call fails', async () => {
    const user_ = userEvent.setup()
    let fail = true
    server.use(
      http.get(`${BASE}/v1/vault`, () => {
        if (fail) return HttpResponse.json({ detail: 'boom' }, { status: 500 })
        return HttpResponse.json({ documents: [vaultRow()], total: 1, limit: 50, offset: 0 })
      }),
      http.get(`${BASE}/v1/folders`, () => HttpResponse.json({ folders: [] })),
    )
    renderVault('/vault')
    expect(await screen.findByRole('alert')).toBeTruthy()
    fail = false
    await user_.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByText('Quarterly_Brief.pdf')).toBeTruthy()
  })

  it('still renders rows with Unfiled when the folders call fails', async () => {
    server.use(
      http.get(`${BASE}/v1/vault`, () =>
        HttpResponse.json({
          documents: [vaultRow({ folder_id: 'f1' })],
          total: 1,
          limit: 50,
          offset: 0,
        }),
      ),
      http.get(`${BASE}/v1/folders`, () => HttpResponse.json({ detail: 'nope' }, { status: 500 })),
    )
    renderVault('/vault')
    expect(await screen.findByText('Quarterly_Brief.pdf')).toBeTruthy()
    expect(screen.getAllByText(/Unfiled/).length).toBeGreaterThan(0)
  })

  it('pages with prev and next and reflects page in results', async () => {
    const user_ = userEvent.setup()
    const docs = Array.from({ length: 60 }, (_, i) =>
      vaultRow({ id: `v${i}`, title: `Doc_${String(i).padStart(2, '0')}.pdf` }),
    )
    useVaultHandlers(docs, 60)
    renderVault('/vault?size=25')
    expect(await screen.findByText('Doc_00.pdf')).toBeTruthy()
    expect(screen.getByText('Showing 1–25 of 60')).toBeTruthy()

    await user_.click(screen.getByRole('button', { name: 'Next' }))
    expect(await screen.findByText('Doc_25.pdf')).toBeTruthy()
    expect(screen.getByText('Showing 26–50 of 60')).toBeTruthy()

    await user_.click(screen.getByRole('button', { name: 'Prev' }))
    expect(await screen.findByText('Doc_00.pdf')).toBeTruthy()
  })

  it('shows the no match message, not the empty vault message, past the last page', async () => {
    const docs = Array.from({ length: 60 }, (_, i) =>
      vaultRow({ id: `v${i}`, title: `Doc_${String(i).padStart(2, '0')}.pdf` }),
    )
    useVaultHandlers(docs, 60)
    renderVault('/vault?size=25&page=4')
    expect(await screen.findByText('No documents match.')).toBeTruthy()
    expect(screen.getByText('Showing 76–60 of 60')).toBeTruthy()
    expect(screen.queryByText('Your vault is empty. Upload your first document.')).toBeNull()
  })

  it('loads the document detail by id without router state', async () => {
    const row = vaultRow({ id: 'v9', title: 'Direct_Link.pdf' })
    useVaultHandlers([row], 1)
    useDocumentHandlers(row)
    renderVault('/vault/v9')
    expect(await screen.findByRole('heading', { name: 'Direct_Link.pdf' })).toBeTruthy()
    expect(screen.getByText('CONFIDENTIAL')).toBeTruthy()
  })

  it('opens the document detail page from the inspector', async () => {
    const user_ = userEvent.setup()
    const row = vaultRow({ id: 'v1', title: 'Quarterly_Brief.pdf' })
    useVaultHandlers([row], 1)
    useDocumentHandlers(row)
    renderVault('/vault')
    await user_.click(await screen.findByText('Quarterly_Brief.pdf'))
    await user_.click(await screen.findByRole('button', { name: 'Open' }))
    expect(await screen.findByRole('heading', { name: 'Quarterly_Brief.pdf' })).toBeTruthy()
    expect(screen.getByText('CONFIDENTIAL')).toBeTruthy()
  })

  it('filters the loaded page by title through the taskbar search', async () => {
    const user_ = userEvent.setup()
    useVaultHandlers(
      [vaultRow({ id: 'v1', title: 'Alpha.pdf' }), vaultRow({ id: 'v2', title: 'Beta.pdf' })],
      2,
    )
    renderVault('/vault')
    expect(await screen.findByText('Alpha.pdf')).toBeTruthy()
    await user_.type(screen.getByPlaceholderText(/search dossiers/i), 'beta')
    expect(screen.queryByText('Alpha.pdf')).toBeNull()
    expect(screen.getByText('Beta.pdf')).toBeTruthy()
  })

  it('shows a search specific message when title search hides every row', async () => {
    const user_ = userEvent.setup()
    useVaultHandlers([vaultRow()], 1)
    renderVault('/vault')
    expect(await screen.findByText('Quarterly_Brief.pdf')).toBeTruthy()
    await user_.type(screen.getByPlaceholderText(/search dossiers/i), 'zzzz')
    expect(await screen.findByText('No titles match your search.')).toBeTruthy()
    expect(screen.queryByText('No documents match.')).toBeNull()
  })
})

describe('VaultDocumentPage', () => {
  it('renders the not found state without row state', async () => {
    useVaultHandlers([], 0)
    renderVault('/vault/missing')
    expect(await screen.findByText('Document not found')).toBeTruthy()
    expect(folderCalls).toBe(0)
  })

  it('renders owner detail with banner, metadata, version info, and actions', async () => {
    const row = vaultRow({ is_owner: true, access: 'own', folder_id: 'f1' })
    useVaultHandlers([row], 1, [{ id: 'f1', name: 'Operations' }])
    useDocumentHandlers(row)
    renderVault(`/vault/${row.id}`)

    expect((await screen.findByTestId('access-banner')).textContent).toContain('Your document')
    expect(screen.getByRole('heading', { name: row.title })).toBeTruthy()
    expect(screen.getByText('You')).toBeTruthy()
    expect(await screen.findByText('Operations')).toBeTruthy()
    expect((await screen.findByTestId('version-info')).textContent).toContain(
      '1 version · current v1 · 2.0 KB · application/pdf',
    )
    expect(screen.getByRole('button', { name: /download/i })).toBeTruthy()
    expect(screen.getByRole('button', { name: /new version/i })).toBeTruthy()
    expect(screen.getByRole('button', { name: /move folder/i })).toBeTruthy()
    expect(screen.getByRole('button', { name: /^delete$/i })).toBeTruthy()
    expect(versionCalls).toBe(1)
  })

  it('renders read only view for non owners', async () => {
    const row = vaultRow({ is_owner: false, access: 'shared', owner_username: 'asmith' })
    useVaultHandlers([row], 1)
    useDocumentHandlers(row)
    renderVault(`/vault/${row.id}`)

    expect((await screen.findByTestId('access-banner')).textContent).toContain(
      'Shared with you by asmith',
    )
    expect(screen.getByText('asmith')).toBeTruthy()
    expect(screen.queryByRole('button', { name: /download/i })).toBeNull()
    expect(screen.queryByRole('button', { name: /new version/i })).toBeNull()
    expect(screen.queryByRole('button', { name: /^delete$/i })).toBeNull()
  })

  it('shows clearance banner text with the session level', async () => {
    const row = vaultRow({ is_owner: false, access: 'clearance' })
    useVaultHandlers([row], 1)
    useDocumentHandlers(row)
    renderVault(`/vault/${row.id}`)

    expect((await screen.findByTestId('access-banner')).textContent).toContain(
      'Readable at your clearance (LVL 3)',
    )
  })

  it('downloads content with a derived filename', async () => {
    const row = vaultRow({ is_owner: true, access: 'own', title: 'Report' })
    useVaultHandlers([row], 1)
    useDocumentHandlers(row)
    const createObjectURL = vi.fn(() => 'blob:mock')
    const revokeObjectURL = vi.fn()
    Object.assign(URL, { createObjectURL, revokeObjectURL })
    let downloadedName: string | null = null
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      downloadedName = this.download
    })
    renderVault(`/vault/${row.id}`)

    const button = await screen.findByRole('button', { name: /download/i })
    await userEvent.click(button)
    await waitFor(() => expect(contentCalls).toBe(1))
    await waitFor(() => expect(downloadedName).toBe('Report.pdf'))
    clickSpy.mockRestore()
  })

  it('keeps an existing extension and strips unsafe characters from the download name', async () => {
    const row = vaultRow({ is_owner: true, access: 'own', title: 'Q1: Report?.pdf' })
    useVaultHandlers([row], 1)
    useDocumentHandlers(row)
    Object.assign(URL, {
      createObjectURL: vi.fn(() => 'blob:mock'),
      revokeObjectURL: vi.fn(),
    })
    let downloadedName: string | null = null
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      downloadedName = this.download
    })
    renderVault(`/vault/${row.id}`)

    await userEvent.click(await screen.findByRole('button', { name: /download/i }))
    await waitFor(() => expect(downloadedName).toBe('Q1 Report.pdf'))
    clickSpy.mockRestore()
  })

  it('falls back to a generated filename when the title sanitizes to nothing', async () => {
    const row = vaultRow({ is_owner: true, access: 'own', title: '///' })
    useVaultHandlers([row], 1)
    useDocumentHandlers(row)
    Object.assign(URL, {
      createObjectURL: vi.fn(() => 'blob:mock'),
      revokeObjectURL: vi.fn(),
    })
    let downloadedName: string | null = null
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      downloadedName = this.download
    })
    renderVault(`/vault/${row.id}`)

    await userEvent.click(await screen.findByRole('button', { name: /download/i }))
    await waitFor(() => expect(downloadedName).toBe(`document-${row.id}.pdf`))
    clickSpy.mockRestore()
  })

  it('omits the extension when the current version mime type is unknown', async () => {
    const row = vaultRow({ is_owner: true, access: 'own', title: 'Report' })
    useVaultHandlers([row], 1)
    useDocumentHandlers(row, {
      versions: [{ ...DEFAULT_VERSION, mime_type: 'application/x-unknown' }],
    })
    Object.assign(URL, {
      createObjectURL: vi.fn(() => 'blob:mock'),
      revokeObjectURL: vi.fn(),
    })
    let downloadedName: string | null = null
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      downloadedName = this.download
    })
    renderVault(`/vault/${row.id}`)

    await userEvent.click(await screen.findByRole('button', { name: /download/i }))
    await waitFor(() => expect(downloadedName).toBe('Report'))
    clickSpy.mockRestore()
  })

  it('shows the step up notice on step_up_required download', async () => {
    const row = vaultRow({ is_owner: true, access: 'own' })
    useVaultHandlers([row], 1)
    useDocumentHandlers(row, {
      contentStatus: 403,
      contentDetail: { reason: 'step_up_required' },
    })
    renderVault(`/vault/${row.id}`)

    await userEvent.click(await screen.findByRole('button', { name: /download/i }))
    expect(await screen.findByText(/step up verification/i)).toBeTruthy()
  })

  it('uploads a new version via multipart form', async () => {
    const row = vaultRow({ is_owner: true, access: 'own' })
    useVaultHandlers([row], 1)
    useDocumentHandlers(row)
    vi.mocked(createDocumentVersion).mockResolvedValue(documentMeta(row))
    renderVault(`/vault/${row.id}`)

    await userEvent.click(await screen.findByRole('button', { name: /new version/i }))
    const input = await screen.findByLabelText('File')
    await userEvent.upload(input, new File(['bytes'], 'revision.pdf', { type: 'application/pdf' }))
    await userEvent.click(screen.getByRole('button', { name: /upload version/i }))

    await waitFor(() => expect(createDocumentVersion).toHaveBeenCalledTimes(1))
    const [docId, payload] = vi.mocked(createDocumentVersion).mock.calls[0]
    expect(docId).toBe(row.id)
    expect(payload.file.name).toBe('revision.pdf')
    expect(payload.title).toBe(row.title)
    expect(payload.description).toBe(row.description)
    expect(await screen.findByText('New version uploaded.')).toBeTruthy()
  })

  it('rejects a disallowed file type before upload', async () => {
    const row = vaultRow({ is_owner: true, access: 'own' })
    useVaultHandlers([row], 1)
    useDocumentHandlers(row)
    vi.mocked(createDocumentVersion).mockClear()
    renderVault(`/vault/${row.id}`)

    await userEvent.click(await screen.findByRole('button', { name: /new version/i }))
    const input = await screen.findByLabelText('File')
    const permissive = userEvent.setup({ applyAccept: false })
    await permissive.upload(
      input,
      new File(['x'], 'evil.exe', { type: 'application/x-msdownload' }),
    )
    await userEvent.click(screen.getByRole('button', { name: /upload version/i }))

    expect(await screen.findByText('This file type is not allowed.')).toBeTruthy()
    expect(createDocumentVersion).not.toHaveBeenCalled()
  })

  it('moves the document to a folder via PATCH', async () => {
    const row = vaultRow({ is_owner: true, access: 'own', folder_id: null })
    useVaultHandlers([row], 1, [{ id: 'f1', name: 'Operations' }])
    useDocumentHandlers(row)
    renderVault(`/vault/${row.id}`)

    await userEvent.click(await screen.findByRole('button', { name: /move folder/i }))
    const select = await screen.findByLabelText('Folder')
    await userEvent.selectOptions(select, 'f1')
    await userEvent.click(screen.getByRole('button', { name: /^move$/i }))

    await waitFor(() => expect(patchCalls).toBe(1))
    expect(patchBodies[0]).toEqual({ folder_id: 'f1' })
    expect(await screen.findByText('Document moved.')).toBeTruthy()
    await waitFor(() => expect(folderCalls).toBeGreaterThan(1))
  })

  it('sends folder_id null when moving to Unfiled', async () => {
    const row = vaultRow({ is_owner: true, access: 'own', folder_id: 'f1' })
    useVaultHandlers([row], 1, [{ id: 'f1', name: 'Operations' }])
    useDocumentHandlers(row)
    renderVault(`/vault/${row.id}`)

    await userEvent.click(await screen.findByRole('button', { name: /move folder/i }))
    const select = await screen.findByLabelText('Folder')
    await userEvent.selectOptions(select, 'none')
    await userEvent.click(screen.getByRole('button', { name: /^move$/i }))

    await waitFor(() => expect(patchCalls).toBe(1))
    expect(patchBodies[0]).toEqual({ folder_id: null })
  })

  it('deletes the document and navigates back to the vault', async () => {
    const row = vaultRow({ is_owner: true, access: 'own' })
    useVaultHandlers([row], 1)
    useDocumentHandlers(row)
    renderVault(`/vault/${row.id}`)

    await userEvent.click(await screen.findByRole('button', { name: /^delete$/i }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText(/cannot be undone/i)).toBeTruthy()
    expect(within(dialog).getByText(/audit log/i)).toBeTruthy()
    await userEvent.click(within(dialog).getByRole('button', { name: /delete permanently/i }))

    await waitFor(() => expect(deleteCalls).toBe(1))
    expect((await screen.findByTestId('location')).textContent).toContain('/vault')
  })

  it('flips to not found when an action returns 404', async () => {
    const row = vaultRow({ is_owner: true, access: 'own' })
    useVaultHandlers([row], 1)
    useDocumentHandlers(row, { patchStatus: 404 })
    renderVault(`/vault/${row.id}`)

    await userEvent.click(await screen.findByRole('button', { name: /move folder/i }))
    await userEvent.click(await screen.findByRole('button', { name: /^move$/i }))

    expect(await screen.findByText('Document not found')).toBeTruthy()
  })

  it('shows an inline error when the versions query fails', async () => {
    const row = vaultRow({ is_owner: true, access: 'own' })
    useVaultHandlers([row], 1)
    useDocumentHandlers(row, { versionsStatus: 500 })
    renderVault(`/vault/${row.id}`)

    expect(await screen.findByText('Version info unavailable')).toBeTruthy()
    expect(screen.getByRole('heading', { name: row.title })).toBeTruthy()
  })

  it('shows No versions when the document has no versions', async () => {
    const row = vaultRow({ is_owner: true, access: 'own' })
    useVaultHandlers([row], 1)
    useDocumentHandlers(row, { versions: [] })
    renderVault(`/vault/${row.id}`)

    expect((await screen.findByTestId('version-info')).textContent).toBe('No versions')
  })

  it('degrades to Unknown size and Unknown type for empty version values', async () => {
    const row = vaultRow({ is_owner: true, access: 'own' })
    useVaultHandlers([row], 1)
    useDocumentHandlers(row)
    server.use(
      http.get(`${BASE}/v1/documents/${row.id}/versions`, () =>
        HttpResponse.json({
          versions: [
            {
              version_number: 2,
              classification: 3,
              size_bytes: null,
              mime_type: '',
              created_by: 'u2',
              created_at: '2026-12-01T10:00:00Z',
              is_current: true,
            },
          ],
        }),
      ),
    )
    renderVault(`/vault/${row.id}`)

    const info = await screen.findByTestId('version-info')
    expect(info.textContent).toContain('current v2')
    expect(info.textContent).toContain('Unknown size')
    expect(info.textContent).toContain('Unknown type')
  })

  it('requires a file before submitting a new version', async () => {
    const user_ = userEvent.setup()
    const row = vaultRow({ is_owner: true, access: 'own' })
    useVaultHandlers([row], 1)
    useDocumentHandlers(row)
    vi.mocked(createDocumentVersion).mockClear()
    renderVault(`/vault/${row.id}`)

    await user_.click(await screen.findByRole('button', { name: /new version/i }))
    await user_.click(await screen.findByRole('button', { name: /upload version/i }))

    expect(await screen.findByText('Choose a file to upload.')).toBeTruthy()
    expect(createDocumentVersion).not.toHaveBeenCalled()
  })

  it('rejects an oversized file before upload', async () => {
    const user_ = userEvent.setup()
    const row = vaultRow({ is_owner: true, access: 'own' })
    useVaultHandlers([row], 1)
    useDocumentHandlers(row)
    vi.mocked(createDocumentVersion).mockClear()
    renderVault(`/vault/${row.id}`)

    await user_.click(await screen.findByRole('button', { name: /new version/i }))
    const input = await screen.findByLabelText('File')
    const big = new File(['x'], 'big.pdf', { type: 'application/pdf' })
    Object.defineProperty(big, 'size', { value: MAX_DOCUMENT_BYTES + 1 })
    await user_.upload(input, big)
    await user_.click(screen.getByRole('button', { name: /upload version/i }))

    expect(await screen.findByText('The file is too large. The limit is 25 MB.')).toBeTruthy()
    expect(createDocumentVersion).not.toHaveBeenCalled()
  })

  it('omits blank title and description so existing values persist', async () => {
    const user_ = userEvent.setup()
    const row = vaultRow({ is_owner: true, access: 'own' })
    useVaultHandlers([row], 1)
    useDocumentHandlers(row)
    vi.mocked(createDocumentVersion).mockResolvedValue(documentMeta(row))
    renderVault(`/vault/${row.id}`)

    await user_.click(await screen.findByRole('button', { name: /new version/i }))
    await user_.clear(await screen.findByLabelText('Title (optional)'))
    await user_.clear(await screen.findByLabelText('Description (optional)'))
    await user_.upload(
      await screen.findByLabelText('File'),
      new File(['b'], 'r.pdf', { type: 'application/pdf' }),
    )
    await user_.click(screen.getByRole('button', { name: /upload version/i }))

    await waitFor(() => expect(createDocumentVersion).toHaveBeenCalledTimes(1))
    const [, payload] = vi.mocked(createDocumentVersion).mock.calls[0]
    expect(payload.title).toBeUndefined()
    expect(payload.description).toBeUndefined()
  })

  it('maps a 422 field error into the new version dialog', async () => {
    const user_ = userEvent.setup()
    const row = vaultRow({ is_owner: true, access: 'own' })
    useVaultHandlers([row], 1)
    useDocumentHandlers(row)
    vi.mocked(createDocumentVersion).mockRejectedValue(
      new ApiError(422, [{ loc: ['body', 'title'], msg: 'title already in use' }]),
    )
    renderVault(`/vault/${row.id}`)

    await user_.click(await screen.findByRole('button', { name: /new version/i }))
    await user_.upload(
      await screen.findByLabelText('File'),
      new File(['b'], 'r.pdf', { type: 'application/pdf' }),
    )
    await user_.click(screen.getByRole('button', { name: /upload version/i }))

    expect(await screen.findByText('title already in use')).toBeTruthy()
  })

  it('defaults the folder picker to the current folder', async () => {
    const user_ = userEvent.setup()
    const row = vaultRow({ is_owner: true, access: 'own', folder_id: 'f1' })
    useVaultHandlers([row], 1, [
      { id: 'f1', name: 'Operations' },
      { id: 'f2', name: 'Archive' },
    ])
    useDocumentHandlers(row)
    renderVault(`/vault/${row.id}`)

    await user_.click(await screen.findByRole('button', { name: /move folder/i }))
    const select = (await screen.findByLabelText('Folder')) as HTMLSelectElement
    expect(select.value).toBe('f1')
  })

  it('defaults the folder picker to Unfiled when the current folder is not listed', async () => {
    const user_ = userEvent.setup()
    const row = vaultRow({ is_owner: true, access: 'own', folder_id: 'gone' })
    useVaultHandlers([row], 1, [{ id: 'f1', name: 'Operations' }])
    useDocumentHandlers(row)
    renderVault(`/vault/${row.id}`)

    await user_.click(await screen.findByRole('button', { name: /move folder/i }))
    const select = (await screen.findByLabelText('Folder')) as HTMLSelectElement
    expect(select.value).toBe('none')
  })

  it('shows an inline error when the document lookup fails and recovers on retry', async () => {
    const user_ = userEvent.setup()
    const row = vaultRow({ is_owner: true, access: 'own' })
    useVaultHandlers([row], 1)
    useDocumentHandlers(row)
    let fail = true
    server.use(
      http.get(`${BASE}/v1/vault`, () => {
        if (fail) return HttpResponse.json({ detail: 'boom' }, { status: 500 })
        return HttpResponse.json({ documents: [row], total: 1, limit: 100, offset: 0 })
      }),
    )
    renderVault(`/vault/${row.id}`)

    expect(await screen.findByText('The document could not be loaded.')).toBeTruthy()
    expect(screen.queryByText('Document not found')).toBeNull()
    fail = false
    await user_.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByRole('heading', { name: row.title })).toBeTruthy()
  })

  it('ignores router state whose document id does not match the route', async () => {
    const row = vaultRow({ id: 'v1', title: 'Real_Row.pdf' })
    useVaultHandlers([row], 1)
    useDocumentHandlers(row)
    renderVault({
      pathname: '/vault/v1',
      state: { doc: vaultRow({ id: 'other', title: 'Wrong_State.pdf' }) },
    })

    expect(await screen.findByRole('heading', { name: 'Real_Row.pdf' })).toBeTruthy()
    expect(screen.queryByText('Wrong_State.pdf')).toBeNull()
  })

  it('offers no rename, preview, or share controls', async () => {
    const row = vaultRow({ is_owner: true, access: 'own' })
    useVaultHandlers([row], 1)
    useDocumentHandlers(row)
    renderVault(`/vault/${row.id}`)

    await screen.findByRole('heading', { name: row.title })
    expect(screen.queryByRole('button', { name: /rename/i })).toBeNull()
    expect(screen.queryByRole('button', { name: /share/i })).toBeNull()
    expect(screen.queryByRole('button', { name: /preview/i })).toBeNull()
  })

  it('shows an inline error when a mutation fails', async () => {
    const user_ = userEvent.setup()
    const row = vaultRow({ is_owner: true, access: 'own', folder_id: null })
    useVaultHandlers([row], 1, [{ id: 'f1', name: 'Operations' }])
    useDocumentHandlers(row, { patchStatus: 422 })
    renderVault(`/vault/${row.id}`)

    await user_.click(await screen.findByRole('button', { name: /move folder/i }))
    await user_.click(await screen.findByRole('button', { name: /^move$/i }))

    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toContain('Check the entered values and try again.')
  })

  it('maps a 422 field error list into the move dialog', async () => {
    const user_ = userEvent.setup()
    const row = vaultRow({ is_owner: true, access: 'own', folder_id: null })
    useVaultHandlers([row], 1, [{ id: 'f1', name: 'Operations' }])
    useDocumentHandlers(row, {
      patchStatus: 422,
      patchDetail: [{ loc: ['body', 'folder_id'], msg: 'folder does not exist' }],
    })
    renderVault(`/vault/${row.id}`)

    await user_.click(await screen.findByRole('button', { name: /move folder/i }))
    await user_.click(await screen.findByRole('button', { name: /^move$/i }))

    expect(await screen.findByText('folder does not exist')).toBeTruthy()
  })

  it('clears the dialog error when the dialog is closed', async () => {
    const user_ = userEvent.setup()
    const row = vaultRow({ is_owner: true, access: 'own', folder_id: null })
    useVaultHandlers([row], 1, [{ id: 'f1', name: 'Operations' }])
    useDocumentHandlers(row, { patchStatus: 500 })
    renderVault(`/vault/${row.id}`)

    await user_.click(await screen.findByRole('button', { name: /move folder/i }))
    await user_.click(await screen.findByRole('button', { name: /^move$/i }))
    expect(await screen.findByRole('alert')).toBeTruthy()

    await user_.click(screen.getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull())
  })

  it('disables the move action when the folders query fails', async () => {
    const row = vaultRow({ is_owner: true, access: 'own' })
    useVaultHandlers([row], 1)
    useDocumentHandlers(row)
    server.use(
      http.get(`${BASE}/v1/folders`, () => HttpResponse.json({ detail: 'nope' }, { status: 500 })),
    )
    renderVault(`/vault/${row.id}`)

    const moveButton = await screen.findByRole('button', { name: /move folder/i })
    await waitFor(() => expect((moveButton as HTMLButtonElement).disabled).toBe(true))
  })
})

describe('VaultDesktop document mode', () => {
  function renderDesktopDocument(entry: string) {
    return render(
      <QueryClientProvider client={createQueryClient()}>
        <MemoryRouter initialEntries={[entry]}>
          <Routes>
            <Route
              path="/vault/*"
              element={
                <>
                  <VaultDesktop />
                  <LocationProbe />
                </>
              }
            />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    )
  }

  it('keeps the desktop chrome around the document and returns to browse', async () => {
    const user_ = userEvent.setup()
    const row = vaultRow({ id: 'v1', is_owner: true, access: 'own' })
    useVaultHandlers([row], 1)
    useDocumentHandlers(row)
    renderDesktopDocument('/vault/v1')

    expect((await screen.findAllByRole('heading', { name: row.title })).length).toBeGreaterThan(0)
    expect(screen.getByText('OWNER ACCESS · FULL CONTROL')).toBeTruthy()

    await user_.click(screen.getByRole('button', { name: /back to documents/i }))
    await waitFor(() => expect(screen.getByTestId('location').textContent).toBe('/vault'))
  })

  it('shows the read only badge for documents the officer does not own', async () => {
    const row = vaultRow({ id: 'v1', is_owner: false, access: 'shared' })
    useVaultHandlers([row], 1)
    useDocumentHandlers(row)
    renderDesktopDocument('/vault/v1')

    expect(await screen.findByText('READ ONLY')).toBeTruthy()
  })

  it('does not fire the browse list query while in document mode', async () => {
    const row = vaultRow({ id: 'v1', is_owner: true, access: 'own' })
    useVaultHandlers([row], 1)
    useDocumentHandlers(row)
    renderDesktopDocument('/vault/v1')

    await screen.findAllByRole('heading', { name: row.title })
    await waitFor(() => expect(vaultCalls).toBeGreaterThan(0))
    expect(vaultRequestUrls.every((url) => url.includes('limit=100'))).toBe(true)
  })
})
