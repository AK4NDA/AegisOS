// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  createDocumentVersion,
  deleteDocument,
  downloadDocumentContent,
  listDocumentVersions,
  moveDocument,
} from './vault'

const BASE = 'http://localhost:3000'

function stubFetch(handler: (url: string, init?: RequestInit) => Response | Promise<Response>) {
  const calls: { url: string; init?: RequestInit }[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
      calls.push({ url, init })
      return handler(url, init)
    }),
  )
  return calls
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe('document api', () => {
  it('lists versions', async () => {
    vi.stubEnv('VITE_API_BASE_URL', `${BASE}/v1`)
    stubFetch(() =>
      Response.json({
        versions: [
          {
            version_number: 1,
            classification: 3,
            size_bytes: 10,
            mime_type: 'application/pdf',
            created_by: 'u1',
            created_at: '2026-01-01T00:00:00Z',
            is_current: true,
          },
        ],
      }),
    )
    const result = await listDocumentVersions('d1')
    expect(result.versions).toHaveLength(1)
    expect(result.versions[0].is_current).toBe(true)
  })

  it('downloads content as a blob', async () => {
    vi.stubEnv('VITE_API_BASE_URL', `${BASE}/v1`)
    stubFetch(() => new Response('bytes', { headers: { 'content-type': 'application/pdf' } }))
    const { blob } = await downloadDocumentContent('d1')
    expect(await blob.text()).toBe('bytes')
  })

  it('posts a new version as multipart with file and fields', async () => {
    vi.stubEnv('VITE_API_BASE_URL', `${BASE}/v1`)
    const calls = stubFetch(() => Response.json({ id: 'd1' }, { status: 201 }))
    const file = new File(['data'], 'rev.pdf', { type: 'application/pdf' })
    await createDocumentVersion('d1', {
      file,
      title: 'New title',
      description: 'New description',
    })
    expect(calls).toHaveLength(1)
    expect(calls[0].url).toBe(`${BASE}/v1/documents/d1/versions`)
    expect(calls[0].init?.method).toBe('POST')
    const form = calls[0].init?.body as FormData
    expect(form.get('file')).toBe(file)
    expect(form.get('title')).toBe('New title')
    expect(form.get('description')).toBe('New description')
  })

  it('omits blank title and description from the version form', async () => {
    vi.stubEnv('VITE_API_BASE_URL', `${BASE}/v1`)
    const calls = stubFetch(() => Response.json({ id: 'd1' }, { status: 201 }))
    await createDocumentVersion('d1', {
      file: new File(['x'], 'a.pdf', { type: 'application/pdf' }),
    })
    const form = calls[0].init?.body as FormData
    expect(form.get('title')).toBeNull()
    expect(form.get('description')).toBeNull()
  })

  it('patches folder_id on move', async () => {
    vi.stubEnv('VITE_API_BASE_URL', `${BASE}/v1`)
    const calls = stubFetch(() => Response.json({ id: 'd1' }))
    await moveDocument('d1', 'f9')
    expect(calls[0].url).toBe(`${BASE}/v1/documents/d1`)
    expect(calls[0].init?.method).toBe('PATCH')
    expect(JSON.parse(String(calls[0].init?.body))).toEqual({ folder_id: 'f9' })

    await moveDocument('d1', null)
    expect(JSON.parse(String(calls[1].init?.body))).toEqual({ folder_id: null })
  })

  it('deletes a document', async () => {
    vi.stubEnv('VITE_API_BASE_URL', `${BASE}/v1`)
    const calls = stubFetch(() => new Response(null, { status: 204 }))
    await expect(deleteDocument('d1')).resolves.toBeUndefined()
    expect(calls[0].url).toBe(`${BASE}/v1/documents/d1`)
    expect(calls[0].init?.method).toBe('DELETE')
  })
})
