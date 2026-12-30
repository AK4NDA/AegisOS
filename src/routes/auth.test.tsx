// @vitest-environment jsdom
import { QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { createQueryClient } from '../infrastructure/query-client'
import { clearPendingAuth, getPendingAuth, setPendingAuth } from '../infrastructure/pending-auth'
import type { UserProfile } from '../infrastructure/api/types'
import { LoginPage, MfaPage } from './auth'

const BASE = 'http://localhost:3000'
const server = setupServer()

const officer: UserProfile = {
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

const LANDING = [
  { path: '/mfa/enroll', element: <div>enroll page</div> },
  { path: '/vault', element: <div>vault page</div> },
  { path: '/users', element: <div>users page</div> },
  { path: '/audit', element: <div>audit page</div> },
]

function renderAuth(initialEntry: string | { pathname: string; state?: unknown }) {
  const queryClient = createQueryClient()
  function AuthWrapper() {
    return (
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={[initialEntry]}>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/mfa" element={<MfaPage />} />
            {LANDING.map((r) => (
              <Route key={r.path} path={r.path} element={r.element} />
            ))}
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    )
  }
  return render(<AuthWrapper />)
}

async function fillLogin(user_: ReturnType<typeof userEvent.setup>) {
  await user_.type(screen.getByLabelText(/Username/), 'officer')
  await user_.type(screen.getByLabelText(/Passcode/), 'secret1')
}

beforeAll(() => {
  vi.stubEnv('VITE_API_BASE_URL', `${BASE}/v1`)
  server.listen({ onUnhandledFrame: 'error' })
})
afterEach(() => {
  cleanup()
  server.resetHandlers()
  clearPendingAuth()
})
afterAll(() => {
  server.close()
  vi.unstubAllEnvs()
})

describe('LoginPage', () => {
  it('renders labelled fields and keeps submit disabled until both are filled', async () => {
    const user_ = userEvent.setup()
    renderAuth('/login')
    const submit = screen.getByRole('button', { name: 'Sign in' })
    expect((submit as HTMLButtonElement).disabled).toBe(true)
    await user_.type(screen.getByLabelText(/Username/), 'officer')
    expect((submit as HTMLButtonElement).disabled).toBe(true)
    await user_.type(screen.getByLabelText(/Passcode/), 'secret1')
    expect((submit as HTMLButtonElement).disabled).toBe(false)
  })

  it('shows a uniform invalid credentials message on 401', async () => {
    server.use(
      http.post(`${BASE}/v1/auth/login`, () =>
        HttpResponse.json({ detail: 'Invalid credentials' }, { status: 401 }),
      ),
    )
    const user_ = userEvent.setup()
    renderAuth('/login')
    await fillLogin(user_)
    await user_.click(screen.getByRole('button', { name: 'Sign in' }))
    expect((await screen.findByRole('alert')).textContent).toContain('Invalid username or password')
  })

  it('trims surrounding whitespace from the username before submitting', async () => {
    let seenBody: unknown = null
    server.use(
      http.post(`${BASE}/v1/auth/login`, async ({ request }) => {
        seenBody = await request.json()
        return HttpResponse.json(officer)
      }),
    )
    const user_ = userEvent.setup()
    renderAuth('/login')
    await user_.type(screen.getByLabelText(/Username/), '  officer  ')
    await user_.type(screen.getByLabelText(/Passcode/), 'secret1')
    await user_.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(await screen.findByText('vault page')).toBeTruthy()
    expect(seenBody).toMatchObject({ username: 'officer' })
  })

  it('routes an MFA required result to /mfa and stores the pending token', async () => {
    server.use(
      http.post(`${BASE}/v1/auth/login`, () =>
        HttpResponse.json({
          mfa_required: true,
          pending_token: 'pending-abc',
          expires_in: 300,
        }),
      ),
    )
    const user_ = userEvent.setup()
    renderAuth('/login')
    await fillLogin(user_)
    await user_.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(await screen.findByLabelText('6-digit code')).toBeTruthy()
    expect(getPendingAuth()?.token).toBe('pending-abc')
  })

  it('lands an enrolled profile on the role route', async () => {
    server.use(http.post(`${BASE}/v1/auth/login`, () => HttpResponse.json(officer)))
    const user_ = userEvent.setup()
    renderAuth('/login')
    await fillLogin(user_)
    await user_.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(await screen.findByText('vault page')).toBeTruthy()
  })

  it('routes an unenrolled profile to /mfa/enroll', async () => {
    server.use(
      http.post(`${BASE}/v1/auth/login`, () =>
        HttpResponse.json({ ...officer, mfa_enrolled: false }),
      ),
    )
    const user_ = userEvent.setup()
    renderAuth('/login')
    await fillLogin(user_)
    await user_.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(await screen.findByText('enroll page')).toBeTruthy()
  })

  it('shows a lockout countdown on 429 locked and re-enables after it', async () => {
    server.use(
      http.post(`${BASE}/v1/auth/login`, () =>
        HttpResponse.json(
          { detail: { reason: 'locked', retry_after_seconds: 2 } },
          { status: 429 },
        ),
      ),
    )
    const user_ = userEvent.setup()
    renderAuth('/login')
    await fillLogin(user_)
    const submit = screen.getByRole('button', { name: 'Sign in' })
    await user_.click(submit)
    expect((await screen.findByRole('alert')).textContent).toContain('Too many attempts')
    expect((submit as HTMLButtonElement).disabled).toBe(true)
    await waitFor(() => expect((submit as HTMLButtonElement).disabled).toBe(false), {
      timeout: 5000,
    })
  })

  it('backs off for five seconds on a plain 429', async () => {
    server.use(
      http.post(`${BASE}/v1/auth/login`, () =>
        HttpResponse.json({ detail: { reason: 'rate_limited' } }, { status: 429 }),
      ),
    )
    const user_ = userEvent.setup()
    renderAuth('/login')
    await fillLogin(user_)
    const submit = screen.getByRole('button', { name: 'Sign in' })
    await user_.click(submit)
    expect((await screen.findByRole('alert')).textContent).toContain('Too many requests')
    expect((submit as HTMLButtonElement).disabled).toBe(true)
    await waitFor(() => expect((submit as HTMLButtonElement).disabled).toBe(false), {
      timeout: 8000,
    })
  }, 10000)

  it('shows an inline network error on connection failure', async () => {
    server.use(http.post(`${BASE}/v1/auth/login`, () => HttpResponse.error()))
    const user_ = userEvent.setup()
    renderAuth('/login')
    await fillLogin(user_)
    await user_.click(screen.getByRole('button', { name: 'Sign in' }))
    expect((await screen.findByRole('alert')).textContent).toContain('Network error')
  })

  it('shows the MFA expired notice delivered through router state', () => {
    renderAuth({ pathname: '/login', state: { notice: 'mfa_expired' } })
    expect(screen.getByRole('status').textContent).toContain('verification session expired')
  })
})

describe('MfaPage', () => {
  it('auto submits a six digit code and lands on the role route', async () => {
    let seenBody: unknown = null
    server.use(
      http.post(`${BASE}/v1/auth/mfa/verify`, async ({ request }) => {
        seenBody = await request.json()
        return HttpResponse.json(officer)
      }),
    )
    setPendingAuth('pending-xyz', 300)
    const user_ = userEvent.setup()
    renderAuth('/mfa')
    const input = screen.getByLabelText('6-digit code')
    await user_.type(input, '123456')
    expect(await screen.findByText('vault page')).toBeTruthy()
    expect(seenBody).toEqual({ pending_token: 'pending-xyz', code: '123456' })
    expect(getPendingAuth()).toBeNull()
  })

  it('shows an inline error and clears the input on a wrong code', async () => {
    server.use(
      http.post(`${BASE}/v1/auth/mfa/verify`, () =>
        HttpResponse.json({ detail: 'bad code' }, { status: 401 }),
      ),
    )
    setPendingAuth('pending-xyz', 300)
    const user_ = userEvent.setup()
    renderAuth('/mfa')
    const input = screen.getByLabelText('6-digit code') as HTMLInputElement
    await user_.type(input, '000000')
    expect((await screen.findByRole('alert')).textContent).toContain('Invalid code')
    expect(input.value).toBe('')
  })

  it('stays throttled after a 429 locked and blocks further submits', async () => {
    let calls = 0
    server.use(
      http.post(`${BASE}/v1/auth/mfa/verify`, () => {
        calls += 1
        return HttpResponse.json(
          { detail: { reason: 'locked', retry_after_seconds: 60 } },
          { status: 429 },
        )
      }),
    )
    setPendingAuth('pending-xyz', 300)
    const user_ = userEvent.setup()
    renderAuth('/mfa')
    const input = screen.getByLabelText('6-digit code') as HTMLInputElement
    await user_.type(input, '123456')

    expect((await screen.findByRole('alert')).textContent).toContain('Too many attempts')
    expect(input.disabled).toBe(true)
    expect(
      (screen.getByRole('button', { name: 'Verify code' }) as HTMLButtonElement).disabled,
    ).toBe(true)
    await new Promise((resolve) => setTimeout(resolve, 100))
    expect(calls).toBe(1)
  })

  it('offers a way back to login that discards the pending token', async () => {
    setPendingAuth('pending-xyz', 300)
    const user_ = userEvent.setup()
    renderAuth('/mfa')
    await user_.click(screen.getByRole('button', { name: 'Back to sign in' }))
    expect(await screen.findByLabelText(/Username/)).toBeTruthy()
    expect(getPendingAuth()).toBeNull()
  })

  it('redirects to /login with a notice when the pending token expires', async () => {
    setPendingAuth('pending-xyz', 1)
    renderAuth('/mfa')
    await waitFor(() => expect(screen.getByLabelText(/Username/)).toBeTruthy(), { timeout: 5000 })
    expect(screen.getByRole('status').textContent).toContain('verification session expired')
  }, 8000)

  it('redirects straight to /login when no pending token exists', async () => {
    renderAuth('/mfa')
    await waitFor(() => expect(screen.getByLabelText(/Username/)).toBeTruthy())
  })
})
