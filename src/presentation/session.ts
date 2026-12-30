import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useSyncExternalStore } from 'react'
import { useNavigate } from 'react-router'
import { me, logout } from '../infrastructure/api/auth'
import { ApiError, type UserProfile } from '../infrastructure/api/types'
import { clearPendingAuth } from '../infrastructure/pending-auth'
import {
  bumpSessionEpoch,
  clearAnonymousOverride,
  isAnonymousOverride,
  markAnonymous,
  resetForbiddenRefresh,
  subscribeSession,
} from '../infrastructure/session'
import { queryKeys } from '../infrastructure/query-client'

export type SessionStatus = 'unknown' | 'anonymous' | 'enrolling' | 'active' | 'bootstrapError'

export interface SessionState {
  status: SessionStatus
  profile: UserProfile | null
  error: unknown
  retry: () => void
}

export function sessionQueryOptions() {
  return {
    queryKey: queryKeys.authMe,
    queryFn: () => me(),
    staleTime: 30_000,
    refetchOnWindowFocus: true,
  }
}

export function useSession(): SessionState {
  const anonymous = useSyncExternalStore(subscribeSession, isAnonymousOverride)
  const query = useQuery({ ...sessionQueryOptions(), enabled: !anonymous })
  const retry = useCallback(() => void query.refetch(), [query])

  if (anonymous) {
    return { status: 'anonymous', profile: null, error: null, retry }
  }
  if (query.isPending) {
    return { status: 'unknown', profile: null, error: null, retry }
  }
  if (query.data) {
    return {
      status: query.data.mfa_enrolled ? 'active' : 'enrolling',
      profile: query.data,
      error: null,
      retry,
    }
  }
  if (query.error instanceof ApiError && query.error.status === 401) {
    return { status: 'anonymous', profile: null, error: query.error, retry }
  }
  return { status: 'bootstrapError', profile: null, error: query.error, retry }
}

export function clearSessionState(queryClient: ReturnType<typeof useQueryClient>): void {
  markAnonymous()
  bumpSessionEpoch()
  queryClient.clear()
  clearPendingAuth()
}

export function acceptProfile(
  queryClient: ReturnType<typeof useQueryClient>,
  profile: UserProfile,
): void {
  clearAnonymousOverride()
  resetForbiddenRefresh()
  queryClient.setQueryData(queryKeys.authMe, profile)
}

export function useSignOut(): () => Promise<void> {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  return useCallback(async () => {
    try {
      await logout()
    } catch {
      // Logout failure still clears local session state.
    }
    clearSessionState(queryClient)
    navigate('/login')
  }, [queryClient, navigate])
}
