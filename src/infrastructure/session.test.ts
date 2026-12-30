import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  bumpSessionEpoch,
  forbiddenRefreshAvailable,
  getStepUpGrant,
  isAnonymousOverride,
  markAnonymous,
  clearAnonymousOverride,
  markForbiddenRefreshUsed,
  resetForbiddenRefresh,
  sessionEpoch,
  setStepUpGrant,
} from './session'

afterEach(() => {
  bumpSessionEpoch()
  clearAnonymousOverride()
  vi.useRealTimers()
})

describe('step up grant holder', () => {
  it('returns the grant after it is set', () => {
    setStepUpGrant('grant-1', 300)
    expect(getStepUpGrant()).toBe('grant-1')
  })

  it('clears the grant when the epoch bumps', () => {
    setStepUpGrant('grant-1', 300)
    bumpSessionEpoch()
    expect(getStepUpGrant()).toBeNull()
  })

  it('expires the grant lazily on read', () => {
    vi.useFakeTimers()
    setStepUpGrant('grant-1', 60)
    vi.advanceTimersByTime(61_000)
    expect(getStepUpGrant()).toBeNull()
  })

  it('a newer grant replaces the older one', () => {
    setStepUpGrant('old', 300)
    setStepUpGrant('new', 300)
    expect(getStepUpGrant()).toBe('new')
  })
})

describe('anonymous override', () => {
  it('marks and clears the override', () => {
    expect(isAnonymousOverride()).toBe(false)
    markAnonymous()
    expect(isAnonymousOverride()).toBe(true)
    clearAnonymousOverride()
    expect(isAnonymousOverride()).toBe(false)
  })
})

describe('sessionEpoch', () => {
  it('increments on each bump', () => {
    const before = sessionEpoch()
    bumpSessionEpoch()
    expect(sessionEpoch()).toBe(before + 1)
  })
})

describe('forbidden refresh flag', () => {
  it('is available until marked used', () => {
    resetForbiddenRefresh()
    expect(forbiddenRefreshAvailable()).toBe(true)
    markForbiddenRefreshUsed()
    expect(forbiddenRefreshAvailable()).toBe(false)
  })

  it('rearms when the session epoch bumps', () => {
    markForbiddenRefreshUsed()
    expect(forbiddenRefreshAvailable()).toBe(false)
    bumpSessionEpoch()
    expect(forbiddenRefreshAvailable()).toBe(true)
  })
})
