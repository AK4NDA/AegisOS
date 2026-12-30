// @vitest-environment jsdom
import { QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import type { ReactNode } from 'react'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { createQueryClient, queryKeys } from '../infrastructure/query-client'
import { clearPendingAuth, getPendingAuth, setPendingAuth } from '../infrastructure/pending-auth'
import {
  clearAnonymousOverride,
  forbiddenRefreshAvailable,
  getStepUpGrant,
  markForbiddenRefreshUsed,
  setStepUpGrant,
} from '../infrastructure/session'
import { acceptProfile, clearSessionState, useSession } from './session'
import type { UserProfile } from '../infrastructure/api/types'

const BASE = 'http://localhost:3000'
const server = setupServer()

const enrolled: UserProfile = {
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

function wrapper({ children }: { children: ReactNode }) {
  const client = createQueryClient()
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>
}

beforeAll(() => {
  vi.stubEnv('VITE_API_BASE_URL', `${BASE}/v1`)
  server.listen({ onUnhandledFrame: 'error' })
})
afterEach(() => server.resetHandlers())
afterAll(() => {
  server.close()
  vi.unstubAllEnvs()
})

describe('useSession', () => {
  it('reports active for an enrolled profile', async () => {
    server.use(http.get(`${BASE}/v1/auth/me`, () => HttpResponse.json(enrolled)))
    const { result } = renderHook(() => useSession(), { wrapper })
    await waitFor(() => expect(result.current.status).toBe('active'))
    expect(result.current.profile?.username).toBe('officer')
  })

  it('reports enrolling when mfa is not enrolled', async () => {
    server.use(
      http.get(`${BASE}/v1/auth/me`, () => HttpResponse.json({ ...enrolled, mfa_enrolled: false })),
    )
    const { result } = renderHook(() => useSession(), { wrapper })
    await waitFor(() => expect(result.current.status).toBe('enrolling'))
  })

  it('reports anonymous on 401', async () => {
    server.use(
      http.get(`${BASE}/v1/auth/me`, () => HttpResponse.json({ detail: 'x' }, { status: 401 })),
    )
    const { result } = renderHook(() => useSession(), { wrapper })
    await waitFor(() => expect(result.current.status).toBe('anonymous'))
  })

  it('reports bootstrapError on network failure', async () => {
    server.use(http.get(`${BASE}/v1/auth/me`, () => HttpResponse.error()))
    const { result } = renderHook(() => useSession(), { wrapper })
    await waitFor(() => expect(result.current.status).toBe('bootstrapError'), {
      timeout: 5000,
    })
    expect(typeof result.current.retry).toBe('function')
  })
})

describe('acceptProfile and clearSessionState', () => {
  it('acceptProfile makes the session active without a fetch', async () => {
    server.use(
      http.get(`${BASE}/v1/auth/me`, () => HttpResponse.json({ detail: 'x' }, { status: 401 })),
    )
    const client = createQueryClient()
    const wrapperWith = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    )
    const { result } = renderHook(() => useSession(), { wrapper: wrapperWith })
    await waitFor(() => expect(result.current.status).not.toBe('unknown'))
    act(() => acceptProfile(client, enrolled))
    await waitFor(() => expect(result.current.status).toBe('active'))
  })

  it('acceptProfile re-arms the forbidden refresh flag', () => {
    markForbiddenRefreshUsed()
    expect(forbiddenRefreshAvailable()).toBe(false)
    const client = createQueryClient()
    act(() => acceptProfile(client, enrolled))
    expect(forbiddenRefreshAvailable()).toBe(true)
  })

  it('clearSessionState forces anonymous without refetching', async () => {
    server.use(http.get(`${BASE}/v1/auth/me`, () => HttpResponse.json(enrolled)))
    const client = createQueryClient()
    const wrapperWith = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    )
    const { result } = renderHook(() => useSession(), { wrapper: wrapperWith })
    await waitFor(() => expect(result.current.status).toBe('active'))
    act(() => clearSessionState(client))
    await waitFor(() => expect(result.current.status).toBe('anonymous'))
  })

  it('clearSessionState clears the pending token, the step up grant, and the whole cache', async () => {
    clearAnonymousOverride()
    clearPendingAuth()
    server.use(http.get(`${BASE}/v1/auth/me`, () => HttpResponse.json(enrolled)))
    const client = createQueryClient()
    const wrapperWith = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    )
    const { result } = renderHook(() => useSession(), { wrapper: wrapperWith })
    await waitFor(() => expect(result.current.status).toBe('active'))
    setPendingAuth('pending-1', 300)
    setStepUpGrant('grant-1', 300)
    expect(getPendingAuth()?.token).toBe('pending-1')
    expect(getStepUpGrant()).toBe('grant-1')
    act(() => clearSessionState(client))
    expect(getPendingAuth()).toBeNull()
    expect(getStepUpGrant()).toBeNull()
    expect(client.getQueryData(queryKeys.authMe)).toBeUndefined()
    expect(
      client
        .getQueryCache()
        .getAll()
        .every((q) => q.state.data === undefined),
    ).toBe(true)
    await waitFor(() => expect(result.current.status).toBe('anonymous'))
  })
})
