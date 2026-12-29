import { describe, expect, it, vi } from 'vitest'
import { emitToast, subscribeToasts } from './toast-bus'

describe('toast-bus', () => {
  it('delivers emitted toasts to every subscriber', () => {
    const first = vi.fn()
    const second = vi.fn()
    subscribeToasts(first)
    subscribeToasts(second)
    emitToast({ title: 'Hello', tone: 'info' })
    expect(first).toHaveBeenCalledWith({ title: 'Hello', tone: 'info' })
    expect(second).toHaveBeenCalledWith({ title: 'Hello', tone: 'info' })
  })

  it('stops delivering after unsubscribe', () => {
    const listener = vi.fn()
    const unsubscribe = subscribeToasts(listener)
    unsubscribe()
    emitToast({ title: 'Later' })
    expect(listener).not.toHaveBeenCalled()
  })
})
