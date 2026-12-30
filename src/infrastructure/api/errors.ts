import type { ToastInput } from '../../components/ui/toast'
import { strings } from '../../strings'
import { ApiError } from './types'

export const AUTH_PATHS = ['/login', '/mfa', '/mfa/enroll'] as const

export function isAuthPath(pathname: string): boolean {
  return AUTH_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`))
}

export interface ErrorHandlingDeps {
  navigate: (to: string) => void
  toast: (input: ToastInput) => void
  clearSession: () => void
  refreshSession: () => void
  currentPath: () => string
}

let deps: ErrorHandlingDeps | null = null

export function configureErrorHandling(next: ErrorHandlingDeps): void {
  deps = next
}

function detailMentionsEnrollment(detail: ApiError['detail']): boolean {
  if (typeof detail === 'string') return /mfa|enroll/i.test(detail)
  return (
    typeof detail === 'object' &&
    detail !== null &&
    !Array.isArray(detail) &&
    'reason' in detail &&
    (detail as { reason?: unknown }).reason === 'mfa_enrollment_required'
  )
}

export function fieldErrorsFrom(error: ApiError): Record<string, string> {
  const out: Record<string, string> = {}
  if (!Array.isArray(error.detail)) return out
  for (const entry of error.detail) {
    if (typeof entry !== 'object' || entry === null) continue
    const { loc, msg } = entry as { loc?: unknown; msg?: unknown }
    if (!Array.isArray(loc) || typeof msg !== 'string') continue
    const parts = loc.filter((p): p is string => typeof p === 'string')
    if (parts.length === 0) continue
    const field =
      parts[0] === 'body' || parts[0] === 'query' || parts[0] === 'path'
        ? parts.slice(1).join('.')
        : parts.join('.')
    out[field] = msg
  }
  return out
}

export function hasFieldErrors(error: unknown): error is ApiError {
  return error instanceof ApiError && error.status === 422
}

export function dispatchApiError(error: ApiError): void {
  if (!deps) return
  const { navigate, toast, clearSession, refreshSession, currentPath } = deps

  if (error.status === 401) {
    if (isAuthPath(currentPath())) return
    clearSession()
    toast({ title: strings['error.sessionExpired'], tone: 'info' })
    navigate('/login')
    return
  }

  if (error.status === 403) {
    if (detailMentionsEnrollment(error.detail)) {
      navigate('/mfa/enroll')
    } else {
      refreshSession()
    }
    return
  }

  if (error.status === 429) {
    if (error.reason === 'locked') return
    toast({ title: strings['error.rateLimited'], tone: 'warning' })
    return
  }

  if (
    error.status === 500 &&
    typeof error.detail === 'string' &&
    error.detail === 'integrity check failed'
  ) {
    toast({
      title: strings['error.integrityFailed'],
      tone: 'error',
    })
    return
  }
}
