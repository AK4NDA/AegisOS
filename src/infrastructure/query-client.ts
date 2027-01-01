import { QueryClient } from '@tanstack/react-query'
import type { VaultBrowseParams } from './api/vault'
import { ApiError } from './api/types'

export const queryKeys = {
  authMe: ['auth', 'me'] as const,
  alertsOpenCount: ['alerts', 'open-count'] as const,
  vaultBrowse: (params: VaultBrowseParams) => ['vault', 'browse', params] as const,
  vaultRow: (id: string) => ['vault', 'row', id] as const,
  documentVersions: (id: string) => ['documents', 'versions', id] as const,
  folders: ['folders', 'list'] as const,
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
