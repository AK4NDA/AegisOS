import { Navigate, useLocation } from 'react-router'
import { Button } from '../components/ui/button'
import { ErrorBanner } from '../components/ui/error-banner'
import { Skeleton } from '../components/ui/skeleton'
import { strings } from '../strings'
import { can, landingPathFor, type Capability } from '../domain/gating'
import { useSession, type SessionState } from './session'
import type { ReactNode } from 'react'

function SessionScreen({ session }: { session: SessionState }) {
  if (session.status === 'unknown') {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Skeleton className="h-10 w-48" />
      </div>
    )
  }
  if (session.status === 'bootstrapError') {
    return (
      <div className="flex min-h-screen items-center justify-center px-page-margin">
        <div className="flex w-full max-w-md flex-col gap-gutter-md">
          <ErrorBanner
            title={strings['errorBanner.title']}
            description={strings['error.bootstrap']}
          />
          <Button onClick={session.retry}>{strings['common.retry']}</Button>
        </div>
      </div>
    )
  }
  return null
}

export function RequireAuth({ children }: { children: ReactNode }) {
  const session = useSession()
  if (session.status === 'active') return <>{children}</>
  if (session.status === 'anonymous') return <Navigate to="/login" replace />
  if (session.status === 'enrolling') return <Navigate to="/mfa/enroll" replace />
  return <SessionScreen session={session} />
}

export function GuestOnly({ children }: { children: ReactNode }) {
  const session = useSession()
  if (session.status === 'active' && session.profile) {
    return <Navigate to={landingPathFor(session.profile.role)} replace />
  }
  if (session.status === 'enrolling') return <Navigate to="/mfa/enroll" replace />
  return <>{children}</>
}

export function EnrollGuard({ children }: { children: ReactNode }) {
  const session = useSession()
  if (session.status === 'enrolling') return <>{children}</>
  if (session.status === 'active' && session.profile) {
    return <Navigate to={landingPathFor(session.profile.role)} replace />
  }
  if (session.status === 'anonymous') return <Navigate to="/login" replace />
  return <SessionScreen session={session} />
}

const ROUTE_CAPABILITIES: ReadonlyArray<readonly [string, Capability]> = [
  ['/vault', 'vault.browse'],
  ['/search', 'vault.search'],
  ['/shared', 'vault.shared'],
  ['/folders', 'folders.manage'],
  ['/users', 'users.manage'],
  ['/audit', 'audit.read'],
  ['/alerts', 'alerts.read'],
  ['/profile', 'profile.read'],
]

export function capabilityForPath(pathname: string): Capability | null {
  for (const [prefix, capability] of ROUTE_CAPABILITIES) {
    if (pathname === prefix || pathname.startsWith(`${prefix}/`)) return capability
  }
  return null
}

export function RequireRole({ children }: { children: ReactNode }) {
  const session = useSession()
  const { pathname } = useLocation()
  const capability = capabilityForPath(pathname)
  if (session.status === 'active' && session.profile) {
    if (capability === null || can(session.profile.role, capability)) return <>{children}</>
    return <Navigate to={landingPathFor(session.profile.role)} replace />
  }
  return <RequireAuth>{children}</RequireAuth>
}
