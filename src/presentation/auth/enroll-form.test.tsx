// @vitest-environment jsdom
import { QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { MemoryRouter } from 'react-router'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { createQueryClient } from '../../infrastructure/query-client'
import type { UserProfile } from '../../infrastructure/api/types'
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
  qr_svg: '<svg viewBox="0 0 29 29"><rect width="29" height="29" fill="#fff"/></svg>',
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
    expect(
      (screen.getByLabelText('Verification code') as HTMLInputElement).disabled,
    ).toBe(true)
  })
})
