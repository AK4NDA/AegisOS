import { describe, expect, it } from 'vitest'
import { ApiError } from './types'

describe('ApiError', () => {
  it('parses reason and retry_after_seconds from object detail', () => {
    const error = new ApiError(429, { reason: 'locked', retry_after_seconds: 45 })
    expect(error.status).toBe(429)
    expect(error.reason).toBe('locked')
    expect(error.retryAfterSeconds).toBe(45)
    expect(error.detail).toEqual({ reason: 'locked', retry_after_seconds: 45 })
  })

  it('parses step up challenge fields from object detail', () => {
    const error = new ApiError(403, {
      reason: 'step_up_required',
      challenge_token: 'chal-1',
      expires_in: 300,
    })
    expect(error.challengeToken).toBe('chal-1')
    expect(error.expiresIn).toBe(300)
  })

  it('parses grant token fields from object detail', () => {
    const error = new ApiError(200, { grant_token: 'grant-1', expires_in: 600 })
    expect(error.grantToken).toBe('grant-1')
    expect(error.expiresIn).toBe(600)
  })

  it('leaves parsed fields undefined for string detail', () => {
    const error = new ApiError(401, 'Not authenticated')
    expect(error.message).toBe('Not authenticated')
    expect(error.reason).toBeUndefined()
    expect(error.retryAfterSeconds).toBeUndefined()
    expect(error.challengeToken).toBeUndefined()
    expect(error.grantToken).toBeUndefined()
    expect(error.expiresIn).toBeUndefined()
  })

  it('leaves parsed fields undefined for array detail', () => {
    const error = new ApiError(422, [{ loc: ['body', 'x'], msg: 'bad' }])
    expect(Array.isArray(error.detail)).toBe(true)
    expect(error.reason).toBeUndefined()
  })

  it('records receivedAt at construction time', () => {
    const before = Date.now()
    const error = new ApiError(500, 'boom')
    expect(error.receivedAt).toBeGreaterThanOrEqual(before)
    expect(error.receivedAt).toBeLessThanOrEqual(Date.now())
  })

  it('supports status 0 for network failures and keeps the cause', () => {
    const cause = new TypeError('fetch failed')
    const error = new ApiError(0, 'Network request failed', { cause })
    expect(error.status).toBe(0)
    expect(error.cause).toBe(cause)
  })
})
