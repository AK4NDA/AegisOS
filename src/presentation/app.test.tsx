// @vitest-environment jsdom
import { waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { dispatchApiError } from '../infrastructure/api/errors'
import { ApiError } from '../infrastructure/api/types'
import { resetForbiddenRefresh } from '../infrastructure/session'
import { createApp } from './app'

afterEach(() => resetForbiddenRefresh())

describe('createApp wiring', () => {
  it('returns a query client and router ready for the provider tree', () => {
    const { queryClient, router } = createApp()
    expect(queryClient).toBeDefined()
    expect(router.state.location).toBeDefined()
  })

  it('routes a global 401 through the real router to /login', async () => {
    const { router } = createApp()
    dispatchApiError(new ApiError(401, 'Session expired'))
    await waitFor(() => expect(router.state.location.pathname).toBe('/login'))
  })

  it('refreshes /me exactly once per session epoch on unpredicted 403s', () => {
    const { queryClient } = createApp()
    const spy = vi.spyOn(queryClient, 'invalidateQueries')
    dispatchApiError(new ApiError(403, { reason: 'insufficient_clearance' }))
    dispatchApiError(new ApiError(403, { reason: 'forbidden' }))
    expect(spy).toHaveBeenCalledTimes(1)
    expect(spy).toHaveBeenCalledWith({ queryKey: ['auth', 'me'] })
  })
})
