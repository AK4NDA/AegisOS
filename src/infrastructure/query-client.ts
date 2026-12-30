import { QueryClient } from '@tanstack/react-query'
import { ApiError } from './api/types'

export const queryKeys = {
  authMe: ['auth', 'me'] as const,
  alertsOpenCount: ['alerts', 'open-count'] as const,
}

export function invalidateByPrefix(
  queryClient: QueryClient,
  prefix: readonly unknown[],
): Promise<void> {
  return queryClient.invalidateQueries({ queryKey: prefix })
}

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        refetchOnWindowFocus: true,
        retry: (failureCount, error) =>
          failureCount < 1 && error instanceof ApiError && error.status === 0,
      },
    },
  })
}
