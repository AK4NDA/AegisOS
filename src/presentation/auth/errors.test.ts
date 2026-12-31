import { describe, expect, it } from 'vitest'
import { ApiError } from '../../infrastructure/api/types'
import { RATE_LIMIT_BACKOFF_SECONDS } from '../../infrastructure/pending-auth'
import { strings } from '../../strings'
import { authFailure } from './errors'

const UNAUTHORIZED = strings['auth.invalidCredentials']

describe('authFailure', () => {
  it('maps a non ApiError to the generic request failure', () => {
    const failure = authFailure(new Error('boom'), UNAUTHORIZED)
    expect(failure.message).toBe(strings['auth.requestFailed'])
    expect(failure.lockDeadline).toBeNull()
    expect(failure.backoffDeadline).toBeNull()
  })

  it('maps a 401 to the caller supplied unauthorized message', () => {
    const failure = authFailure(new ApiError(401, 'nope'), 'Invalid code. Try again.')
    expect(failure.message).toBe('Invalid code. Try again.')
    expect(failure.lockDeadline).toBeNull()
    expect(failure.backoffDeadline).toBeNull()
  })

  it('maps a 429 locked to a deadline from retry_after_seconds', () => {
    const error = new ApiError(429, { reason: 'locked', retry_after_seconds: 30 })
    const failure = authFailure(error, UNAUTHORIZED)
    expect(failure.message).toBe(strings['auth.locked'])
    expect(failure.lockDeadline).toBe(error.receivedAt + 30_000)
    expect(failure.backoffDeadline).toBeNull()
  })

  it('shows a locked failure without a deadline when the retry hint is missing or invalid', () => {
    for (const detail of [
      { reason: 'locked' },
      { reason: 'locked', retry_after_seconds: 0 },
      { reason: 'locked', retry_after_seconds: -5 },
    ]) {
      const error = new ApiError(429, detail)
      const failure = authFailure(error, UNAUTHORIZED)
      expect(failure.message).toBe(strings['auth.locked'])
      expect(failure.lockDeadline).toBeNull()
      expect(failure.backoffDeadline).toBeNull()
    }
  })

  it('maps a plain 429 to the fixed backoff window', () => {
    const error = new ApiError(429, 'slow down')
    const failure = authFailure(error, UNAUTHORIZED)
    expect(failure.message).toBe(strings['auth.rateLimited'])
    expect(failure.lockDeadline).toBeNull()
    expect(failure.backoffDeadline).toBe(error.receivedAt + RATE_LIMIT_BACKOFF_SECONDS * 1000)
  })

  it('maps a network failure status 0 to the network error message', () => {
    const failure = authFailure(new ApiError(0, 'offline'), UNAUTHORIZED)
    expect(failure.message).toBe(strings['auth.networkError'])
  })

  it('maps any other status to the generic request failure', () => {
    const failure = authFailure(new ApiError(500, 'oops'), UNAUTHORIZED)
    expect(failure.message).toBe(strings['auth.requestFailed'])
  })
})
