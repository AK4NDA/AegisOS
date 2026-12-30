import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  clearPendingAuth,
  getPendingAuth,
  setPendingAuth,
  subscribePendingAuth,
} from './pending-auth'

afterEach(() => {
  clearPendingAuth()
  vi.useRealTimers()
})

describe('pending-auth holder', () => {
  it('returns null when nothing is stored', () => {
    expect(getPendingAuth()).toBeNull()
  })

  it('stores a token with a future expiry and returns it', () => {
    setPendingAuth('tok-1', 60)
    const pending = getPendingAuth()
    expect(pending?.token).toBe('tok-1')
    expect(pending?.expiresAt).toBeGreaterThan(Date.now())
  })

  it('expires lazily on read once the deadline passes', () => {
    vi.useFakeTimers()
    const listener = vi.fn()
    subscribePendingAuth(listener)
    vi.setSystemTime(new Date('2026-01-01T00:00:00Z'))
    setPendingAuth('tok-1', 10)
    expect(listener).toHaveBeenCalledTimes(1)
    vi.setSystemTime(new Date('2026-01-01T00:00:11Z'))
    expect(getPendingAuth()).toBeNull()
    expect(getPendingAuth()).toBeNull()
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it('treats a non positive expires_in as already expired', () => {
    setPendingAuth('tok-1', 0)
    expect(getPendingAuth()).toBeNull()
    setPendingAuth('tok-2', Number.NaN)
    expect(getPendingAuth()).toBeNull()
  })

  it('notifies subscribers on set and clear but not on lazy expiry', () => {
    const listener = vi.fn()
    const unsubscribe = subscribePendingAuth(listener)
    setPendingAuth('tok-1', 60)
    expect(listener).toHaveBeenCalledTimes(1)
    clearPendingAuth()
    expect(listener).toHaveBeenCalledTimes(2)
    unsubscribe()
    setPendingAuth('tok-2', 60)
    expect(listener).toHaveBeenCalledTimes(2)
    expect(getPendingAuth()?.token).toBe('tok-2')
  })
})
