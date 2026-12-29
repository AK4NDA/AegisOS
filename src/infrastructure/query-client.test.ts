import { describe, expect, it } from 'vitest'
import { createQueryClient, invalidateByPrefix, queryKeys } from './query-client'

describe('invalidateByPrefix', () => {
  it('invalidates every query under the domain prefix and leaves others alone', async () => {
    const client = createQueryClient()
    client.setQueryData(queryKeys.authMe, { id: 'u1' })
    client.setQueryData(['vault', 'list'], [{ id: 'd1' }])
    client.setQueryData(['vault', 'search', 'q'], [{ id: 'd2' }])

    await invalidateByPrefix(client, ['auth'])

    expect(client.getQueryState(queryKeys.authMe)?.isInvalidated).toBe(true)
    expect(client.getQueryState(['vault', 'list'])?.isInvalidated).toBe(false)
    expect(client.getQueryState(['vault', 'search', 'q'])?.isInvalidated).toBe(false)
  })
})
