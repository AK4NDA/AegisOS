import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import {
  login,
  logout,
  me,
  mfaEnrollConfirm,
  mfaEnrollStart,
  stepUpConfirm,
  verifyMfa,
} from './auth'
import type { UserProfile } from './types'

const BASE = 'http://localhost:3000'
const server = setupServer()

const profile: UserProfile = {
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

beforeAll(() => {
  vi.stubEnv('VITE_API_BASE_URL', `${BASE}/v1`)
  server.listen({ onUnhandledFrame: 'error' })
})
afterEach(() => server.resetHandlers())
afterAll(() => {
  server.close()
  vi.unstubAllEnvs()
})

describe('auth endpoints', () => {
  it('login posts credentials to /auth/login', async () => {
    let body: unknown
    server.use(
      http.post(`${BASE}/v1/auth/login`, async ({ request }) => {
        body = await request.json()
        return HttpResponse.json(profile)
      }),
    )
    const result = await login('officer', 's3cret')
    expect(result).toEqual(profile)
    expect(body).toEqual({ username: 'officer', password: 's3cret' })
  })

  it('verifyMfa posts pending_token and code to /auth/mfa/verify', async () => {
    let body: unknown
    server.use(
      http.post(`${BASE}/v1/auth/mfa/verify`, async ({ request }) => {
        body = await request.json()
        return HttpResponse.json(profile)
      }),
    )
    await verifyMfa('pending-1', '123456')
    expect(body).toEqual({ pending_token: 'pending-1', code: '123456' })
  })

  it('logout posts to /auth/logout and resolves on 204', async () => {
    let called = false
    server.use(
      http.post(`${BASE}/v1/auth/logout`, () => {
        called = true
        return new HttpResponse(null, { status: 204 })
      }),
    )
    await expect(logout()).resolves.toBeUndefined()
    expect(called).toBe(true)
  })

  it('me gets /auth/me', async () => {
    server.use(http.get(`${BASE}/v1/auth/me`, () => HttpResponse.json(profile)))
    await expect(me()).resolves.toEqual(profile)
  })

  it('mfaEnrollStart posts to /auth/mfa/enroll/start', async () => {
    const enroll = { secret: 'S3CR3T', otpauth_uri: 'otpauth://x', qr_svg: '<svg/>' }
    let called = false
    server.use(
      http.post(`${BASE}/v1/auth/mfa/enroll/start`, () => {
        called = true
        return HttpResponse.json(enroll)
      }),
    )
    await expect(mfaEnrollStart()).resolves.toEqual(enroll)
    expect(called).toBe(true)
  })

  it('mfaEnrollConfirm posts the code to /auth/mfa/enroll/confirm', async () => {
    let body: unknown
    server.use(
      http.post(`${BASE}/v1/auth/mfa/enroll/confirm`, async ({ request }) => {
        body = await request.json()
        return HttpResponse.json(profile)
      }),
    )
    await mfaEnrollConfirm('123456')
    expect(body).toEqual({ code: '123456' })
  })

  it('stepUpConfirm posts challenge_token and code', async () => {
    let body: unknown
    server.use(
      http.post(`${BASE}/v1/auth/step-up/confirm`, async ({ request }) => {
        body = await request.json()
        return HttpResponse.json({ grant_token: 'g-1', expires_in: 300 })
      }),
    )
    await expect(stepUpConfirm('chal-1', '654321')).resolves.toEqual({
      grant_token: 'g-1',
      expires_in: 300,
    })
    expect(body).toEqual({ challenge_token: 'chal-1', code: '654321' })
  })
})
