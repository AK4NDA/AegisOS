// @vitest-environment jsdom
import { QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import type { ReactNode } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { createQueryClient, queryKeys } from '../infrastructure/query-client'
import type { UserProfile } from '../infrastructure/api/types'
import { EnrollGuard, GuestOnly, RequireAuth, RequireRole } from './guards'

const BASE = 'http://localhost:3000'
const server = setupServer()

const user: UserProfile = {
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

const enrolling: UserProfile = { ...user, mfa_enrolled: false }

const LANDING_ROUTES = [
  { path: '/login', element: <div>login page</div> },
  { path: '/mfa', element: <div>mfa page</div> },
  { path: '/mfa/enroll', element: <div>enroll page</div> },
  { path: '/profile', element: <div>profile page</div> },
  { path: '/vault', element: <div>vault page</div> },
  { path: '/audit', element: <div>audit page</div> },
  { path: '/users', element: <div>users page</div> },
]

function meHandler(body: Parameters<typeof HttpResponse.json>[0], status = 200) {
  return http.get(`${BASE}/v1/auth/me`, () => HttpResponse.json(body, { status }))
}

function meDynamic(get: () => UserProfile) {
  return http.get(`${BASE}/v1/auth/me`, () => HttpResponse.json(get()))
}

function renderGuard(
  element: ReactNode,
  {
    at = '/vault',
    route = at,
    client,
  }: { at?: string; route?: string; client?: ReturnType<typeof createQueryClient> } = {},
) {
  const queryClient = client ?? createQueryClient()
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[route]}>
        <Routes>
          <Route path={at} element={element} />
          {LANDING_ROUTES.filter((r) => r.path !== at).map((r) => (
            <Route key={r.path} path={r.path} element={r.element} />
          ))}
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

describe('RequireAuth', () => {
  it('redirects to /login when /me returns 401', async () => {
    server.use(meHandler({ detail: 'Not authenticated' }, 401))
    renderGuard(
      <RequireAuth>
        <div>protected content</div>
      </RequireAuth>,
    )
    expect(await screen.findByText('login page')).toBeTruthy()
  })

  it('renders children when the session is active', async () => {
    server.use(meHandler(user))
    renderGuard(
      <RequireAuth>
        <div>protected content</div>
      </RequireAuth>,
    )
    expect(await screen.findByText('protected content')).toBeTruthy()
  })

  it('redirects to /mfa/enroll when the profile is not enrolled', async () => {
    server.use(meHandler(enrolling))
    renderGuard(
      <RequireAuth>
        <div>protected content</div>
      </RequireAuth>,
    )
    expect(await screen.findByText('enroll page')).toBeTruthy()
  })

  it('shows a retryable error when bootstrap fails, then recovers', async () => {
    server.use(meHandler({ detail: 'boom' }, 500))
    const user_ = userEvent.setup()
    renderGuard(
      <RequireAuth>
        <div>protected content</div>
      </RequireAuth>,
    )
    expect(await screen.findByText('Something went wrong')).toBeTruthy()
    server.use(meHandler(user))
    await user_.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByText('protected content')).toBeTruthy()
  })
})

describe('GuestOnly', () => {
  it('redirects an active user to the role landing route', async () => {
    server.use(meHandler(user))
    renderGuard(
      <GuestOnly>
        <div>login form</div>
      </GuestOnly>,
      { at: '/login', route: '/login' },
    )
    expect(await screen.findByText('vault page')).toBeTruthy()
  })

  it('redirects an enrolling session to /mfa/enroll', async () => {
    server.use(meHandler(enrolling))
    renderGuard(
      <GuestOnly>
        <div>login form</div>
      </GuestOnly>,
      { at: '/login', route: '/login' },
    )
    expect(await screen.findByText('enroll page')).toBeTruthy()
  })

  it('renders children for an anonymous visitor', async () => {
    server.use(meHandler({ detail: 'Not authenticated' }, 401))
    renderGuard(
      <GuestOnly>
        <div>login form</div>
      </GuestOnly>,
      { at: '/login', route: '/login' },
    )
    expect(await screen.findByText('login form')).toBeTruthy()
  })
})

describe('EnrollGuard', () => {
  it('renders children when the session is enrolling', async () => {
    server.use(meHandler(enrolling))
    renderGuard(
      <EnrollGuard>
        <div>enroll form</div>
      </EnrollGuard>,
      { at: '/mfa/enroll', route: '/mfa/enroll' },
    )
    expect(await screen.findByText('enroll form')).toBeTruthy()
  })

  it('redirects an active session to the role landing route', async () => {
    server.use(meHandler(user))
    renderGuard(
      <EnrollGuard>
        <div>enroll form</div>
      </EnrollGuard>,
      { at: '/mfa/enroll', route: '/mfa/enroll' },
    )
    expect(await screen.findByText('vault page')).toBeTruthy()
  })

  it('redirects an anonymous visitor to /login', async () => {
    server.use(meHandler({ detail: 'Not authenticated' }, 401))
    renderGuard(
      <EnrollGuard>
        <div>enroll form</div>
      </EnrollGuard>,
      { at: '/mfa/enroll', route: '/mfa/enroll' },
    )
    expect(await screen.findByText('login page')).toBeTruthy()
  })

  it('shows a skeleton while the session bootstrap is pending', async () => {
    server.use(http.get(`${BASE}/v1/auth/me`, () => new Promise<never>(() => {})))
    const { container } = renderGuard(
      <EnrollGuard>
        <div>enroll form</div>
      </EnrollGuard>,
      { at: '/mfa/enroll', route: '/mfa/enroll' },
    )
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(container.querySelector('.animate-pulse')).toBeTruthy()
    expect(screen.queryByText('enroll form')).toBeNull()
  })

  it('shows a retryable error when bootstrap fails, then recovers', async () => {
    server.use(meHandler({ detail: 'boom' }, 500))
    const user_ = userEvent.setup()
    renderGuard(
      <EnrollGuard>
        <div>enroll form</div>
      </EnrollGuard>,
      { at: '/mfa/enroll', route: '/mfa/enroll' },
    )
    expect(await screen.findByText('Something went wrong')).toBeTruthy()
    server.use(meHandler(enrolling))
    await user_.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByText('enroll form')).toBeTruthy()
  })
})

describe('capabilityForPath', () => {
  it('maps role restricted prefixes to capabilities', async () => {
    const { capabilityForPath } = await import('./guards')
    expect(capabilityForPath('/users')).toBe('users.manage')
    expect(capabilityForPath('/users/u1/edit')).toBe('users.manage')
    expect(capabilityForPath('/audit/export')).toBe('audit.read')
    expect(capabilityForPath('/alerts')).toBe('alerts.read')
    expect(capabilityForPath('/profile')).toBe('profile.read')
    expect(capabilityForPath('/')).toBeNull()
    expect(capabilityForPath('/unknown')).toBeNull()
    expect(capabilityForPath('/usersx')).toBeNull()
    expect(capabilityForPath('/folders/abc')).toBe('folders.manage')
    expect(capabilityForPath('/alerts/anything')).toBe('alerts.read')
    expect(capabilityForPath('/vault')).toBe('vault.browse')
    expect(capabilityForPath('/vault/doc-1')).toBe('vault.browse')
    expect(capabilityForPath('/vaultx')).toBeNull()
  })
})

describe('RequireRole', () => {
  const admin: UserProfile = { ...user, id: 'ad1', username: 'boss', role: 'admin' }
  const auditorProfile: UserProfile = {
    ...user,
    id: 'au1',
    username: 'watcher',
    role: 'auditor',
  }

  it('lets a permitted role through', async () => {
    server.use(meHandler(admin))
    renderGuard(
      <RequireRole>
        <div>admin area</div>
      </RequireRole>,
      { at: '/users', route: '/users' },
    )
    expect(await screen.findByText('admin area')).toBeTruthy()
  })

  it('redirects a role without the capability to its landing route', async () => {
    server.use(meHandler(user))
    renderGuard(
      <RequireRole>
        <div>admin area</div>
      </RequireRole>,
      { at: '/users', route: '/users' },
    )
    expect(await screen.findByText('vault page')).toBeTruthy()
  })

  it('redirects an auditor away from officer paths', async () => {
    server.use(meHandler(auditorProfile))
    renderGuard(
      <RequireRole>
        <div>officer area</div>
      </RequireRole>,
      { at: '/search', route: '/search' },
    )
    expect(await screen.findByText('audit page')).toBeTruthy()
  })

  it('lets unmapped paths render the placeholder', async () => {
    server.use(meHandler(user))
    renderGuard(
      <RequireRole>
        <div>placeholder</div>
      </RequireRole>,
      { at: '/something-new', route: '/something-new' },
    )
    expect(await screen.findByText('placeholder')).toBeTruthy()
  })

  it('lets an officer into /vault and /vault/:id', async () => {
    server.use(meHandler(user))
    renderGuard(
      <RequireRole>
        <div>vault browse</div>
      </RequireRole>,
      { at: '/vault', route: '/vault' },
    )
    expect(await screen.findByText('vault browse')).toBeTruthy()
    cleanup()
    renderGuard(
      <RequireRole>
        <div>vault detail</div>
      </RequireRole>,
      { at: '/vault/:id', route: '/vault/doc-1' },
    )
    expect(await screen.findByText('vault detail')).toBeTruthy()
  })

  it('redirects an auditor away from /vault', async () => {
    server.use(meHandler(auditorProfile))
    renderGuard(
      <RequireRole>
        <div>vault browse</div>
      </RequireRole>,
      { at: '/vault', route: '/vault' },
    )
    expect(await screen.findByText('audit page')).toBeTruthy()
  })

  it('redirects an admin away from /vault/:id', async () => {
    server.use(meHandler(admin))
    renderGuard(
      <RequireRole>
        <div>vault detail</div>
      </RequireRole>,
      { at: '/vault/:id', route: '/vault/doc-1' },
    )
    expect(await screen.findByText('users page')).toBeTruthy()
  })

  it('redirects when a /me refetch returns a demoted role', async () => {
    let profile: UserProfile = admin
    server.use(meDynamic(() => profile))
    const client = createQueryClient()
    renderGuard(
      <RequireRole>
        <div>admin area</div>
      </RequireRole>,
      { at: '/users', route: '/users', client },
    )
    expect(await screen.findByText('admin area')).toBeTruthy()
    profile = user
    await act(async () => {
      await client.invalidateQueries({ queryKey: queryKeys.authMe })
    })
    expect(await screen.findByText('vault page')).toBeTruthy()
  })
})
