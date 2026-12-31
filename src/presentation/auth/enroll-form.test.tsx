// @vitest-environment jsdom
import { QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { MemoryRouter, Route, Routes } from 'react-router'
import { StrictMode } from 'react'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { createQueryClient } from '../../infrastructure/query-client'
import type { UserProfile } from '../../infrastructure/api/types'
import { EnrollPage } from '../../routes/auth'
import { EnrollForm } from './enroll-form'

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

const ENROLL_START = {
  secret: 'JBSWY3DPEHPK3PXP',
  otpauth_uri: 'otpauth://totp/AegisOS:officer?secret=JBSWY3DPEHPK3PXP',
  qr_svg:
    '<svg data-server-qr viewBox="0 0 29 29"><rect width="29" height="29" fill="#fff"/></svg>',
}

function renderForm() {
  return render(
    <QueryClientProvider client={createQueryClient()}>
      <MemoryRouter>
        <EnrollForm />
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

describe('EnrollForm', () => {
  it('loads the QR and manual key, and gates submit on six digits', async () => {
    server.use(http.post(`${BASE}/v1/auth/mfa/enroll/start`, () => HttpResponse.json(ENROLL_START)))
    const user_ = userEvent.setup()
    renderForm()

    expect(await screen.findByText('JBSW Y3DP EHPK 3PXP')).toBeTruthy()
    const submit = screen.getByRole('button', { name: 'Enable two-step verification' })
    expect((submit as HTMLButtonElement).disabled).toBe(true)

    await user_.type(screen.getByLabelText('Verification code'), '12345')
    expect((submit as HTMLButtonElement).disabled).toBe(true)
    await user_.type(screen.getByLabelText('Verification code'), '6')
    expect((submit as HTMLButtonElement).disabled).toBe(false)
  })

  it('issues exactly one enroll start per mount', async () => {
    let calls = 0
    server.use(
      http.post(`${BASE}/v1/auth/mfa/enroll/start`, () => {
        calls += 1
        return HttpResponse.json(ENROLL_START)
      }),
    )
    render(
      <StrictMode>
        <QueryClientProvider client={createQueryClient()}>
          <MemoryRouter>
            <EnrollForm />
          </MemoryRouter>
        </QueryClientProvider>
      </StrictMode>,
    )

    await screen.findByText('JBSW Y3DP EHPK 3PXP')
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(calls).toBe(1)
  })

  it('confirms the code and submits it to the enroll endpoint', async () => {
    let seenBody: unknown = null
    server.use(
      http.post(`${BASE}/v1/auth/mfa/enroll/start`, () => HttpResponse.json(ENROLL_START)),
      http.post(`${BASE}/v1/auth/mfa/enroll/confirm`, async ({ request }) => {
        seenBody = await request.json()
        return HttpResponse.json(enrolled)
      }),
    )
    const user_ = userEvent.setup()
    renderForm()

    await screen.findByText('JBSW Y3DP EHPK 3PXP')
    await user_.type(screen.getByLabelText('Verification code'), '123456')
    await user_.click(screen.getByRole('button', { name: 'Enable two-step verification' }))

    await vi.waitFor(() => expect(seenBody).toEqual({ code: '123456' }))
  })

  it('disables submit during a lockout countdown after a 429 locked', async () => {
    server.use(
      http.post(`${BASE}/v1/auth/mfa/enroll/start`, () => HttpResponse.json(ENROLL_START)),
      http.post(`${BASE}/v1/auth/mfa/enroll/confirm`, () =>
        HttpResponse.json(
          { detail: { reason: 'locked', retry_after_seconds: 60 } },
          { status: 429 },
        ),
      ),
    )
    const user_ = userEvent.setup()
    renderForm()

    await screen.findByText('JBSW Y3DP EHPK 3PXP')
    await user_.type(screen.getByLabelText('Verification code'), '123456')
    const submit = screen.getByRole('button', {
      name: 'Enable two-step verification',
    }) as HTMLButtonElement
    await user_.click(submit)

    expect((await screen.findByRole('alert')).textContent).toContain('Too many attempts')
    expect(submit.disabled).toBe(true)
    expect((screen.getByLabelText('Verification code') as HTMLInputElement).disabled).toBe(true)
  })

  it('renders the QR client side from otpauth_uri and never injects qr_svg', async () => {
    server.use(http.post(`${BASE}/v1/auth/mfa/enroll/start`, () => HttpResponse.json(ENROLL_START)))
    const { container } = renderForm()

    const qr = await screen.findByRole('img', { name: 'Authenticator enrollment QR code' })
    expect(qr.querySelector('svg')).toBeTruthy()
    expect(container.querySelector('[data-server-qr]')).toBeNull()
  })

  it('never persists the secret or otpauth_uri to web storage', async () => {
    server.use(http.post(`${BASE}/v1/auth/mfa/enroll/start`, () => HttpResponse.json(ENROLL_START)))
    renderForm()

    await screen.findByText('JBSW Y3DP EHPK 3PXP')
    const stored = [localStorage, sessionStorage].flatMap((store) =>
      Object.entries(store).flatMap(([k, v]) => [k, v]),
    )
    for (const value of stored) {
      expect(value).not.toContain('JBSWY3DPEHPK3PXP')
      expect(value).not.toContain('otpauth://')
    }
  })

  it('shows a retry on start failure and a fresh secret replaces the old one', async () => {
    let calls = 0
    server.use(
      http.post(`${BASE}/v1/auth/mfa/enroll/start`, () => {
        calls += 1
        if (calls === 1) return HttpResponse.json({ detail: 'boom' }, { status: 500 })
        return HttpResponse.json({
          ...ENROLL_START,
          secret: 'NEWSECRETNEWSECRET',
          otpauth_uri: 'otpauth://totp/AegisOS:officer?secret=NEWSECRETNEWSECRET',
        })
      }),
    )
    const user_ = userEvent.setup()
    renderForm()

    expect((await screen.findByRole('alert')).textContent).toContain('Could not start enrollment')
    await user_.click(screen.getByRole('button', { name: 'Retry' }))

    expect(await screen.findByText('NEWS ECRE TNEW SECR ET')).toBeTruthy()
    expect(calls).toBe(2)
  })

  it('lands on the role route after a successful confirm', async () => {
    server.use(
      http.post(`${BASE}/v1/auth/mfa/enroll/start`, () => HttpResponse.json(ENROLL_START)),
      http.post(`${BASE}/v1/auth/mfa/enroll/confirm`, () => HttpResponse.json(enrolled)),
    )
    const user_ = userEvent.setup()
    render(
      <QueryClientProvider client={createQueryClient()}>
        <MemoryRouter initialEntries={['/mfa/enroll']}>
          <Routes>
            <Route path="/mfa/enroll" element={<EnrollForm />} />
            <Route path="/vault" element={<div>vault page</div>} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    )

    await screen.findByText('JBSW Y3DP EHPK 3PXP')
    await user_.type(screen.getByLabelText('Verification code'), '123456')
    await user_.click(screen.getByRole('button', { name: 'Enable two-step verification' }))

    expect(await screen.findByText('vault page')).toBeTruthy()
  })

  it('shows a generic inline error on a confirm 403', async () => {
    server.use(
      http.post(`${BASE}/v1/auth/mfa/enroll/start`, () => HttpResponse.json(ENROLL_START)),
      http.post(`${BASE}/v1/auth/mfa/enroll/confirm`, () =>
        HttpResponse.json({ detail: 'already enrolled' }, { status: 403 }),
      ),
    )
    const user_ = userEvent.setup()
    renderForm()

    await screen.findByText('JBSW Y3DP EHPK 3PXP')
    await user_.type(screen.getByLabelText('Verification code'), '123456')
    await user_.click(screen.getByRole('button', { name: 'Enable two-step verification' }))

    expect((await screen.findByRole('alert')).textContent).toContain(
      'The request could not be completed',
    )
  })

  it('backs off for five seconds on a plain 429 confirm', async () => {
    server.use(
      http.post(`${BASE}/v1/auth/mfa/enroll/start`, () => HttpResponse.json(ENROLL_START)),
      http.post(`${BASE}/v1/auth/mfa/enroll/confirm`, () =>
        HttpResponse.json({ detail: { reason: 'rate_limited' } }, { status: 429 }),
      ),
    )
    const user_ = userEvent.setup()
    renderForm()

    await screen.findByText('JBSW Y3DP EHPK 3PXP')
    await user_.type(screen.getByLabelText('Verification code'), '123456')
    const submit = screen.getByRole('button', {
      name: 'Enable two-step verification',
    }) as HTMLButtonElement
    await user_.click(submit)

    expect((await screen.findByRole('alert')).textContent).toContain('Too many requests')
    const input = screen.getByLabelText('Verification code') as HTMLInputElement
    expect(submit.disabled).toBe(true)
    expect(input.disabled).toBe(true)
    await waitFor(() => expect(input.disabled).toBe(false), { timeout: 8000 })
    await user_.type(input, '123456')
    expect(submit.disabled).toBe(false)
  }, 10000)

  it('clears the lockout failure and re-enables the form when the deadline passes', async () => {
    server.use(
      http.post(`${BASE}/v1/auth/mfa/enroll/start`, () => HttpResponse.json(ENROLL_START)),
      http.post(`${BASE}/v1/auth/mfa/enroll/confirm`, () =>
        HttpResponse.json(
          { detail: { reason: 'locked', retry_after_seconds: 2 } },
          { status: 429 },
        ),
      ),
    )
    const user_ = userEvent.setup()
    renderForm()

    await screen.findByText('JBSW Y3DP EHPK 3PXP')
    await user_.type(screen.getByLabelText('Verification code'), '123456')
    await user_.click(screen.getByRole('button', { name: 'Enable two-step verification' }))

    expect((await screen.findByRole('alert')).textContent).toContain('Too many attempts')
    const input = screen.getByLabelText('Verification code') as HTMLInputElement
    const submit = screen.getByRole('button', {
      name: 'Enable two-step verification',
    }) as HTMLButtonElement
    expect(submit.disabled).toBe(true)
    expect(input.disabled).toBe(true)
    await waitFor(() => expect(input.disabled).toBe(false), { timeout: 6000 })
    expect(screen.queryByRole('alert')).toBeNull()
    await user_.type(input, '123456')
    expect(submit.disabled).toBe(false)
  }, 10000)

  it('exposes an accessible name for the code input, the QR, and errors', async () => {
    server.use(
      http.post(`${BASE}/v1/auth/mfa/enroll/start`, () => HttpResponse.json(ENROLL_START)),
      http.post(`${BASE}/v1/auth/mfa/enroll/confirm`, () =>
        HttpResponse.json({ detail: 'bad code' }, { status: 401 }),
      ),
    )
    const user_ = userEvent.setup()
    renderForm()

    await screen.findByText('JBSW Y3DP EHPK 3PXP')
    expect(screen.getByLabelText('Verification code')).toBeTruthy()
    expect(screen.getByRole('img', { name: 'Authenticator enrollment QR code' })).toBeTruthy()

    await user_.type(screen.getByLabelText('Verification code'), '000000')
    await user_.click(screen.getByRole('button', { name: 'Enable two-step verification' }))
    expect((await screen.findByRole('alert')).textContent).toContain('Invalid code')
  })

  it('cannot double submit while a confirm request is in flight', async () => {
    let calls = 0
    let release: () => void = () => {}
    server.use(
      http.post(`${BASE}/v1/auth/mfa/enroll/start`, () => HttpResponse.json(ENROLL_START)),
      http.post(`${BASE}/v1/auth/mfa/enroll/confirm`, async () => {
        calls += 1
        await new Promise<void>((resolve) => {
          release = resolve
        })
        return HttpResponse.json(enrolled)
      }),
    )
    const user_ = userEvent.setup()
    renderForm()

    await screen.findByText('JBSW Y3DP EHPK 3PXP')
    await user_.type(screen.getByLabelText('Verification code'), '123456')
    const submit = screen.getByRole('button', {
      name: 'Enable two-step verification',
    }) as HTMLButtonElement
    await user_.click(submit)
    await waitFor(() => expect(calls).toBe(1))

    await user_.click(submit)
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(calls).toBe(1)

    release()
    await waitFor(() => expect(calls).toBe(1))
  })
})

describe('EnrollPage', () => {
  it('offers a sign out control that tears down the session and lands on /login', async () => {
    let logoutCalls = 0
    server.use(
      http.post(`${BASE}/v1/auth/logout`, () => {
        logoutCalls += 1
        return new HttpResponse(null, { status: 204 })
      }),
    )
    const user_ = userEvent.setup()
    render(
      <QueryClientProvider client={createQueryClient()}>
        <MemoryRouter initialEntries={['/mfa/enroll']}>
          <Routes>
            <Route path="/mfa/enroll" element={<EnrollPage previewData={ENROLL_START} />} />
            <Route path="/login" element={<div>login page</div>} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    )

    await user_.click(await screen.findByRole('button', { name: 'Log out' }))

    expect(await screen.findByText('login page')).toBeTruthy()
    expect(logoutCalls).toBe(1)
  })
})
