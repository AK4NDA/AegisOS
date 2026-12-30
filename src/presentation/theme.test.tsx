// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import { getTheme, setTheme } from '../infrastructure/theme'
import { ThemeToggle } from './theme'

afterEach(() => {
  cleanup()
  localStorage.clear()
  document.documentElement.classList.remove('light')
  setTheme('dark')
})

describe('ThemeToggle', () => {
  it('offers to switch to light while dark is active', () => {
    render(<ThemeToggle />)
    expect(screen.getByRole('button', { name: 'Switch to light theme' })).toBeTruthy()
  })

  it('switches the document theme and persists the choice', async () => {
    const user_ = userEvent.setup()
    render(<ThemeToggle />)
    await user_.click(screen.getByRole('button', { name: 'Switch to light theme' }))

    expect(getTheme()).toBe('light')
    expect(document.documentElement.classList.contains('light')).toBe(true)
    expect(localStorage.getItem('aegisos-theme')).toBe('light')
    expect(screen.getByRole('button', { name: 'Switch to dark theme' })).toBeTruthy()
  })

  it('toggles back to dark on a second click', async () => {
    const user_ = userEvent.setup()
    render(<ThemeToggle />)
    const button = screen.getByRole('button', { name: 'Switch to light theme' })
    await user_.click(button)
    await user_.click(screen.getByRole('button', { name: 'Switch to dark theme' }))

    expect(getTheme()).toBe('dark')
    expect(document.documentElement.classList.contains('light')).toBe(false)
  })
})
