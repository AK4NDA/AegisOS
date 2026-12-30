// @vitest-environment jsdom
import { QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it } from 'vitest'
import { createQueryClient } from '../infrastructure/query-client'
import { clearPendingAuth } from '../infrastructure/pending-auth'
import { EnrollPreviewPage, MfaPreviewPage } from './previews'

function renderPage(element: React.ReactElement) {
  return render(
    <QueryClientProvider client={createQueryClient()}>
      <MemoryRouter>{element}</MemoryRouter>
    </QueryClientProvider>,
  )
}

afterEach(() => {
  cleanup()
  clearPendingAuth()
})

describe('preview routes', () => {
  it('MfaPreviewPage seeds a pending token and renders the challenge form', async () => {
    renderPage(<MfaPreviewPage />)
    expect(await screen.findByText('Enter verification code')).toBeTruthy()
    expect(screen.getByLabelText(/code/i)).toBeTruthy()
  })

  it('EnrollPreviewPage renders the enroll form with mock QR data and no API call', async () => {
    renderPage(<EnrollPreviewPage />)
    expect(await screen.findByText('Set up two-step verification')).toBeTruthy()
    expect(screen.getByText('JBSW Y3DP EHPK 3PXP')).toBeTruthy()
  })
})
