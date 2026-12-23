import { act, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

describe('main entry point', () => {
  afterEach(() => {
    document.body.innerHTML = ''
    vi.resetModules()
  })

  it('throws when the #root element is missing from the document', async () => {
    document.body.innerHTML = ''

    await expect(import('./main')).rejects.toThrow('Root element #root not found in index.html')
  })

  it('mounts the app into #root and renders the AegisOS heading', async () => {
    document.body.innerHTML = '<div id="root"></div>'

    await act(async () => {
      await import('./main')
    })

    expect(await screen.findByRole('heading', { name: 'AegisOS' })).toBeInTheDocument()
  })
})
