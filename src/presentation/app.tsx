import { lazy, Suspense } from 'react'
import { createBrowserRouter, type RouteObject } from 'react-router'
import { emitToast } from '../components/ui/toast-bus'
import { configureErrorHandling } from '../infrastructure/api/errors'
import { forbiddenRefreshAvailable, markForbiddenRefreshUsed } from '../infrastructure/session'
import { createQueryClient, queryKeys } from '../infrastructure/query-client'
import { EnrollGuard, GuestOnly, RequireAuth, RequireRole } from './guards'
import { clearSessionState } from './session'
import { EnrollPage, LoginPage, MfaPage } from '../routes/auth'
import {
  EnrollPreviewPage,
  MfaPreviewPage,
  VaultBrowsePreviewPage,
  VaultDocumentPreviewPage,
} from '../routes/previews'
import { AppShell, PlaceholderPage } from '../routes/shell'
import { VaultDesktopSession } from '../routes/vault'
import { VaultDocumentPage } from '../routes/vault-document'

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
          { path: '/__vault', element: <VaultBrowsePreviewPage /> },
          { path: '/__vault/doc/:id', element: <VaultDocumentPreviewPage /> },
          { path: '/__login', element: <LoginPage /> },
          { path: '/__mfa', element: <MfaPreviewPage /> },
          { path: '/__enroll', element: <EnrollPreviewPage /> },
        ]
      : []),
    {
      path: '/vault',
      element: (
        <RequireRole>
          <VaultDesktopSession />
        </RequireRole>
      ),
    },
    {
      path: '/',
      element: (
        <RequireAuth>
          <AppShell />
        </RequireAuth>
      ),
      children: [
        {
          path: 'vault/:id',
          element: (
            <RequireRole>
              <VaultDocumentPage />
            </RequireRole>
          ),
        },
        {
          path: '*',
          element: (
            <RequireRole>
              <PlaceholderPage />
            </RequireRole>
          ),
        },
      ],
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
    refreshSession: () => {
      if (!forbiddenRefreshAvailable()) return
      markForbiddenRefreshUsed()
      void queryClient.invalidateQueries({ queryKey: queryKeys.authMe })
    },
    currentPath: () => window.location.pathname,
  })
  return { queryClient, router }
}
