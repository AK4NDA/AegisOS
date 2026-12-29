// @vitest-environment jsdom
import { waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { dispatchApiError } from '../infrastructure/api/errors'
import { ApiError } from '../infrastructure/api/types'
import { createApp } from './app'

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
})
