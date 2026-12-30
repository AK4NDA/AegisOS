// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { AuthFrame } from './auth-frame'

afterEach(cleanup)

function renderFrame(props: Partial<Parameters<typeof AuthFrame>[0]> = {}) {
  return render(
    <AuthFrame
      context="SECURE WORKSTATION"
      footerStart="ENCRYPTED LINK"
      footerEnd="2026-12-30"
      {...props}
    >
      <p>card body</p>
    </AuthFrame>,
  )
}

describe('AuthFrame', () => {
  it('renders the status bar context, operator, and security footer', () => {
    renderFrame()
    expect(screen.getByText('AegisOS v4.2')).toBeTruthy()
    expect(screen.getByText('SECURE WORKSTATION')).toBeTruthy()
    expect(screen.getByText('NODE: DC-VAULT-09')).toBeTruthy()
    expect(screen.getByText('ENCRYPTED LINK')).toBeTruthy()
    expect(screen.getByText('2026-12-30')).toBeTruthy()
  })

  it('uses a custom operator label when provided', () => {
    renderFrame({ operator: 'NODE: TEST-01' })
    expect(screen.getByText('NODE: TEST-01')).toBeTruthy()
    expect(screen.queryByText('NODE: DC-VAULT-09')).toBeNull()
  })

  it('renders the card content and a theme toggle', () => {
    renderFrame()
    expect(screen.getByText('card body')).toBeTruthy()
    expect(
      screen.getByRole('button', { name: /switch to (light|dark) theme/i }),
    ).toBeTruthy()
  })
})
