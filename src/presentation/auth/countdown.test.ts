// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { formatCountdown, useSecondsRemaining } from './countdown'

describe('formatCountdown', () => {
  it('formats zero, seconds, and minutes', () => {
    expect(formatCountdown(0)).toBe('0:00')
    expect(formatCountdown(5)).toBe('0:05')
    expect(formatCountdown(65)).toBe('1:05')
    expect(formatCountdown(600)).toBe('10:00')
  })

  it('clamps negatives and fractions', () => {
    expect(formatCountdown(-3)).toBe('0:00')
    expect(formatCountdown(59.9)).toBe('0:59')
  })
})

describe('useSecondsRemaining', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-01-01T00:00:00Z'))
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('returns zero when there is no deadline', () => {
    const { result } = renderHook(() => useSecondsRemaining(null))
    expect(result.current).toBe(0)
  })

  it('returns the seconds left until the deadline', () => {
    const deadline = Date.now() + 90_000
    const { result } = renderHook(() => useSecondsRemaining(deadline))
    expect(result.current).toBe(90)
  })

  it('ticks down every second and clamps at zero', () => {
    const deadline = Date.now() + 3_000
    const { result } = renderHook(() => useSecondsRemaining(deadline))
    expect(result.current).toBe(3)
    act(() => vi.advanceTimersByTime(1000))
    expect(result.current).toBe(2)
    act(() => vi.advanceTimersByTime(2000))
    expect(result.current).toBe(0)
  })
})
