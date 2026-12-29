import { lazy, Suspense } from 'react'
import { createBrowserRouter, type RouteObject } from 'react-router'
import { emitToast } from '../components/ui/toast-bus'
import { configureErrorHandling } from '../infrastructure/api/errors'
import { createQueryClient } from '../infrastructure/query-client'
import { EnrollGuard, GuestOnly, RequireAuth } from './guards'
import { clearSessionState } from './session'
import { EnrollPage, LoginPage, MfaPage } from '../routes/auth'
import { AppShell, PlaceholderPage } from '../routes/shell'

const Gallery = lazy(() => import('../routes/gallery').then((m) => ({ default: m.Gallery })))

export function createAppRouter(): ReturnType<typeof createBrowserRouter> {
  const routes: RouteObject[] = [
    {
      path: '/login',
      element: (
        <GuestOnly>
          <LoginPage />
        </GuestOnly>
      ),
    },
    {
      path: '/mfa',
      element: (
        <GuestOnly>
          <MfaPage />
        </GuestOnly>
      ),
    },
    {
      path: '/mfa/enroll',
      element: (
        <EnrollGuard>
          <EnrollPage />
        </EnrollGuard>
      ),
    },
    ...(import.meta.env.DEV
      ? [
          {
            path: '/__gallery',
            element: (
              <Suspense fallback={null}>
                <Gallery />
              </Suspense>
            ),
          },
        ]
      : []),
    {
      path: '/',
      element: (
        <RequireAuth>
          <AppShell />
        </RequireAuth>
      ),
      children: [{ path: '*', element: <PlaceholderPage /> }],
    },
  ]
  return createBrowserRouter(routes)
}

export function createApp() {
  const queryClient = createQueryClient()
  const router = createAppRouter()
  configureErrorHandling({
    navigate: (to) => {
      void router.navigate(to)
    },
    toast: emitToast,
    clearSession: () => clearSessionState(queryClient),
    currentPath: () => window.location.pathname,
  })
  return { queryClient, router }
}
