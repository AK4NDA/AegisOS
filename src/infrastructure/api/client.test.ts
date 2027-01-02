import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { apiGet, apiPost, apiRequestBlob, apiUpload } from './client'
import { ApiError } from './types'

const BASE = 'http://localhost:3000'

const server = setupServer()

beforeAll(() => {
  vi.stubEnv('VITE_API_BASE_URL', `${BASE}/v1`)
  server.listen({ onUnhandledFrame: 'error' })
})
afterEach(() => server.resetHandlers())
afterAll(() => {
  server.close()
  vi.unstubAllEnvs()
})

const profile = {
  id: 'u1',
  username: 'officer',
  email: 'o@example.com',
  display_name: 'Officer One',
  role: 'user',
  clearance: 3,
  is_active: true,
  mfa_enrolled: true,
  created_at: '2026-01-01T00:00:00Z',
}

describe('api client', () => {
  it('sends credentials include and parses JSON', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
    server.use(http.get(`${BASE}/v1/auth/me`, () => HttpResponse.json(profile)))
    const result = await apiGet<typeof profile>('/auth/me')
    expect(result.username).toBe('officer')
    const init = fetchSpy.mock.calls[0]?.[1] as RequestInit
    expect(init.credentials).toBe('include')
    expect(init.signal).toBeInstanceOf(AbortSignal)
    fetchSpy.mockRestore()
  })

  it('unwraps FastAPI detail into ApiError fields', async () => {
    server.use(
      http.get(`${BASE}/v1/locked`, () =>
        HttpResponse.json(
          { detail: { reason: 'locked', retry_after_seconds: 42 } },
          { status: 429 },
        ),
      ),
    )
    const error = await apiGet('/locked').catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiError)
    const apiError = error as ApiError
    expect(apiError.status).toBe(429)
    expect(apiError.reason).toBe('locked')
    expect(apiError.retryAfterSeconds).toBe(42)
  })

  it('parses step up challenge fields from detail', async () => {
    server.use(
      http.get(`${BASE}/v1/documents/1/content`, () =>
        HttpResponse.json(
          {
            detail: {
              reason: 'step_up_required',
              challenge_token: 'chal-1',
              expires_in: 300,
            },
          },
          { status: 403 },
        ),
      ),
    )
    const error = (await apiRequestBlob('/documents/1/content').catch(
      (e: unknown) => e,
    )) as ApiError
    expect(error.status).toBe(403)
    expect(error.reason).toBe('step_up_required')
    expect(error.challengeToken).toBe('chal-1')
    expect(error.expiresIn).toBe(300)
  })

  it('maps network failure to status 0', async () => {
    server.use(http.get(`${BASE}/v1/down`, () => HttpResponse.error()))
    const error = (await apiGet('/down').catch((e: unknown) => e)) as ApiError
    expect(error).toBeInstanceOf(ApiError)
    expect(error.status).toBe(0)
    expect(error.detail).toBe('Network request failed')
  })

  it('maps a request timeout to a status 0 ApiError', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockRejectedValueOnce(new DOMException('The operation timed out.', 'TimeoutError'))
    const error = (await apiGet('/auth/me').catch((e: unknown) => e)) as ApiError
    fetchSpy.mockRestore()
    expect(error).toBeInstanceOf(ApiError)
    expect(error.status).toBe(0)
    expect(error.detail).toBe('Request timed out')
  })

  it('maps a body read timeout to a status 0 ApiError', async () => {
    const res = new Response('{}')
    vi.spyOn(res, 'json').mockRejectedValue(
      new DOMException('The operation timed out.', 'TimeoutError'),
    )
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(res)
    const error = (await apiGet('/auth/me').catch((e: unknown) => e)) as ApiError
    fetchSpy.mockRestore()
    expect(error).toBeInstanceOf(ApiError)
    expect(error.status).toBe(0)
    expect(error.detail).toBe('Request timed out')
  })

  it('aborts the request when a caller signal fires', async () => {
    const controller = new AbortController()
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(
      (_input, init) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () =>
            reject(new DOMException('The operation was aborted.', 'AbortError')),
          )
        }),
    )
    const promise = apiGet('/auth/me', { signal: controller.signal })
    controller.abort()
    const error = (await promise.catch((e: unknown) => e)) as ApiError
    fetchSpy.mockRestore()
    expect(error).toBeInstanceOf(ApiError)
    expect(error.status).toBe(0)
    expect(error.detail).toBe('Network request failed')
  })

  it('sends JSON bodies with content type', async () => {
    let contentType: string | null = null
    let body: unknown = null
    server.use(
      http.post(`${BASE}/v1/auth/login`, async ({ request }) => {
        contentType = request.headers.get('content-type')
        body = await request.json()
        return HttpResponse.json({ mfa_required: true, pending_token: 'p', expires_in: 60 })
      }),
    )
    const result = await apiPost('/auth/login', { username: 'a', password: 'b' })
    expect(contentType).toContain('application/json')
    expect(body).toEqual({ username: 'a', password: 'b' })
    expect(result).toEqual({ mfa_required: true, pending_token: 'p', expires_in: 60 })
  })

  it('sends FormData without a JSON content type', async () => {
    let contentType: string | null = null
    server.use(
      http.post(`${BASE}/v1/documents`, ({ request }) => {
        contentType = request.headers.get('content-type')
        return HttpResponse.json({ id: 'd1' }, { status: 201 })
      }),
    )
    const form = new FormData()
    form.append('title', 'Doc')
    await apiUpload('/documents', form)
    expect(contentType).toContain('multipart/form-data')
    expect(contentType).not.toContain('application/json')
  })

  it('returns blob responses for content routes', async () => {
    server.use(
      http.get(`${BASE}/v1/documents/1/content`, () =>
        HttpResponse.arrayBuffer(new TextEncoder().encode('file-bytes').buffer, {
          headers: { 'content-type': 'application/octet-stream' },
        }),
      ),
    )
    const { blob } = await apiRequestBlob('/documents/1/content')
    expect(await blob.text()).toBe('file-bytes')
  })

  it('handles 204 no content', async () => {
    server.use(http.post(`${BASE}/v1/auth/logout`, () => new HttpResponse(null, { status: 204 })))
    await expect(apiPost('/auth/logout')).resolves.toBeUndefined()
  })
})
