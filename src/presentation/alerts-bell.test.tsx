// @vitest-environment jsdom
import { QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { createQueryClient } from '../infrastructure/query-client'
import { clearAnonymousOverride } from '../infrastructure/session'
import type { UserProfile } from '../infrastructure/api/types'
import { AlertsBell } from './alerts-bell'

const BASE = 'http://localhost:3000'
const server = setupServer()

const admin: UserProfile = {
  id: 'ad1',
  username: 'boss',
  email: 'a@example.com',
  display_name: 'Admin Amy',
  role: 'admin',
  clearance: 5,
  is_active: true,
  mfa_enrolled: true,
  created_at: '2026-01-01T00:00:00Z',
}

const officer: UserProfile = { ...admin, id: 'u1', username: 'officer', role: 'user' }

function meHandler(profile: UserProfile) {
  return http.get(`${BASE}/v1/auth/me`, () => HttpResponse.json(profile))
}

function countHandler(body: { open_count: number } | { detail: string }, status = 200) {
  return http.get(`${BASE}/v1/alerts/open-count`, () =>
    HttpResponse.json(body, { status }),
  )
}

function renderBell() {
  const queryClient = createQueryClient()
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/start']}>
        <Routes>
          <Route path="/start" element={<AlertsBell />} />
          <Route path="/alerts" element={<div>alerts feed</div>} />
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
  clearAnonymousOverride()
})
afterAll(() => {
  server.close()
  vi.unstubAllEnvs()
})

describe('AlertsBell', () => {
  it('shows the open count badge for an admin and navigates on click', async () => {
    const user_ = userEvent.setup()
    server.use(meHandler(admin), countHandler({ open_count: 7 }))
    renderBell()
    const bell = await screen.findByRole('button', { name: 'Alerts, 7 open' })
    expect(screen.getByText('7')).toBeTruthy()
    await user_.click(bell)
    expect(await screen.findByText('alerts feed')).toBeTruthy()
  })

  it('caps the badge at 99+', async () => {
    server.use(meHandler(admin), countHandler({ open_count: 140 }))
    renderBell()
    expect(await screen.findByRole('button', { name: 'Alerts, 99 open' })).toBeTruthy()
    expect(screen.getByText('99+')).toBeTruthy()
  })

  it('renders no badge when the count is zero', async () => {
    server.use(meHandler(admin), countHandler({ open_count: 0 }))
    renderBell()
    expect(await screen.findByRole('button', { name: 'Alerts' })).toBeTruthy()
    expect(screen.queryByText('0')).toBeNull()
  })

  it('renders no badge when the count fetch fails', async () => {
    server.use(meHandler(admin), countHandler({ detail: 'boom' }, 500))
    renderBell()
    expect(await screen.findByRole('button', { name: 'Alerts' })).toBeTruthy()
  })

  it('is hidden for roles without alerts.read and never polls', async () => {
    let calls = 0
    server.use(
      meHandler(officer),
      http.get(`${BASE}/v1/alerts/open-count`, () => {
        calls += 1
        return HttpResponse.json({ open_count: 3 })
      }),
    )
    renderBell()
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(screen.queryByRole('button', { name: /Alerts/ })).toBeNull()
    expect(calls).toBe(0)
  })
})
