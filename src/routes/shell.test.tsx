// @vitest-environment jsdom
import { QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { createQueryClient, queryKeys } from '../infrastructure/query-client'
import { clearAnonymousOverride } from '../infrastructure/session'
import type { UserProfile } from '../infrastructure/api/types'
import { AppShell } from './shell'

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

const auditor: UserProfile = {
  ...officer,
  id: 'a2',
  username: 'watcher',
  display_name: 'Auditor Ash',
  role: 'auditor',
  clearance: 5,
}

const admin: UserProfile = {
  ...officer,
  id: 'ad1',
  username: 'boss',
  display_name: 'Admin Amy',
  role: 'admin',
  clearance: 5,
}

function renderShell(
  profile: UserProfile | (() => UserProfile),
  client?: ReturnType<typeof createQueryClient>,
) {
  const getProfile = typeof profile === 'function' ? profile : () => profile
  server.use(
    http.get(`${BASE}/v1/auth/me`, () => HttpResponse.json(getProfile())),
    http.post(`${BASE}/v1/auth/logout`, () => new HttpResponse(null, { status: 204 })),
    http.get(`${BASE}/v1/alerts/open-count`, () => HttpResponse.json({ open_count: 0 })),
  )
  const queryClient = client ?? createQueryClient()
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/vault']}>
        <Routes>
          <Route path="/" element={<AppShell />}>
            <Route path="vault" element={<div>vault area</div>} />
            <Route path="profile" element={<div>profile area</div>} />
          </Route>
          <Route path="/login" element={<div>login page</div>} />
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

describe('AppShell navigation', () => {
  it('shows an officer only the capabilities their role grants', async () => {
    renderShell(officer)
    expect(await screen.findByRole('link', { name: 'Vault' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Folders' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Profile' })).toBeTruthy()
    expect(screen.queryByRole('link', { name: 'Users' })).toBeNull()
    expect(screen.queryByRole('link', { name: 'Audit log' })).toBeNull()
    expect(screen.queryByRole('link', { name: 'Alerts' })).toBeNull()
  })

  it('shows an auditor the audit capabilities and no vault browse', async () => {
    renderShell(auditor)
    expect(await screen.findByRole('link', { name: 'Audit log' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Alerts' })).toBeTruthy()
    expect(screen.queryByRole('link', { name: 'Vault' })).toBeNull()
    expect(screen.queryByRole('link', { name: 'Users' })).toBeNull()
  })

  it('shows the profile identity, role badge, and clearance stamp', async () => {
    renderShell(officer)
    expect((await screen.findAllByText('Officer One')).length).toBeGreaterThan(0)
    expect(screen.getByText('user')).toBeTruthy()
    expect(screen.getByText('CONFIDENTIAL')).toBeTruthy()
  })

  it('signs out through the API and lands on /login', async () => {
    const user_ = userEvent.setup()
    renderShell(officer)
    await user_.click(await screen.findByRole('button', { name: 'Officer One' }))
    await user_.click(await screen.findByRole('menuitem', { name: 'Log out' }))
    expect(await screen.findByText('login page')).toBeTruthy()
  })

  it('navigates to /profile from the user menu', async () => {
    const user_ = userEvent.setup()
    renderShell(officer)
    await user_.click(await screen.findByRole('button', { name: 'Officer One' }))
    await user_.click(await screen.findByRole('menuitem', { name: 'Profile' }))
    expect(await screen.findByText('profile area')).toBeTruthy()
  })

  it('falls back to the username when display_name is null', async () => {
    renderShell({ ...officer, display_name: null })
    expect((await screen.findAllByText('officer')).length).toBeGreaterThan(0)
    expect(screen.getByRole('button', { name: 'officer' })).toBeTruthy()
  })

  it('falls back to the username when display_name is empty or blank', async () => {
    renderShell({ ...officer, display_name: '   ' })
    expect((await screen.findAllByText('officer')).length).toBeGreaterThan(0)
    expect(screen.getByRole('button', { name: 'officer' })).toBeTruthy()
  })

  it('drops admin nav items and the bell when the role changes to user', async () => {
    let profile: UserProfile = admin
    const client = createQueryClient()
    renderShell(() => profile, client)
    expect(await screen.findByRole('link', { name: 'Users' })).toBeTruthy()
    expect(screen.getByRole('button', { name: /Alerts/ })).toBeTruthy()
    profile = officer
    await act(async () => {
      await client.invalidateQueries({ queryKey: queryKeys.authMe })
    })
    expect(await screen.findByRole('link', { name: 'Vault' })).toBeTruthy()
    expect(screen.queryByRole('link', { name: 'Users' })).toBeNull()
    expect(screen.queryByRole('button', { name: /Alerts/ })).toBeNull()
  })
})
