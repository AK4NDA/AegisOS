// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import { getTheme, setTheme, subscribeTheme, toggleTheme } from './theme'

describe('theme store', () => {
  beforeEach(() => {
    localStorage.clear()
    document.documentElement.classList.remove('light')
    setTheme('dark')
  })

  it('defaults to dark with no stored preference', () => {
    expect(getTheme()).toBe('dark')
    expect(document.documentElement.classList.contains('light')).toBe(false)
  })

  it('persists the choice and toggles the light class', () => {
    setTheme('light')
    expect(getTheme()).toBe('light')
    expect(localStorage.getItem('aegisos-theme')).toBe('light')
    expect(document.documentElement.classList.contains('light')).toBe(true)

    toggleTheme()
    expect(getTheme()).toBe('dark')
    expect(document.documentElement.classList.contains('light')).toBe(false)
  })

  it('notifies subscribers on change', () => {
    let calls = 0
    const unsubscribe = subscribeTheme(() => calls++)
    setTheme('light')
    expect(calls).toBe(1)
    unsubscribe()
    setTheme('dark')
    expect(calls).toBe(1)
  })
})
