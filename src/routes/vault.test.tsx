// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClientProvider } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createQueryClient } from '../infrastructure/query-client'
import { VaultDesktop } from './vault'

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
;(globalThis as Record<string, unknown>).ResizeObserver ??= ResizeObserverStub

const proto = window.HTMLElement.prototype as unknown as Record<string, unknown>
proto.hasPointerCapture ??= () => false
proto.setPointerCapture ??= () => {}
proto.releasePointerCapture ??= () => {}
proto.scrollIntoView ??= () => {}

function renderVault() {
  return render(
    <QueryClientProvider client={createQueryClient()}>
      <VaultDesktop />
    </QueryClientProvider>,
  )
}

async function openTrash(user_: ReturnType<typeof userEvent.setup>) {
  const { container } = renderVault()
  const icon = container.querySelector('[data-desktop-icon="trash"]') as HTMLElement
  await user_.click(icon)
  return container
}

afterEach(cleanup)

describe('VaultDesktop', () => {
  it('renders the taskbar, explorer window, and dock', () => {
    renderVault()
    expect(screen.getByText('AegisOS')).toBeTruthy()
    expect(screen.getByLabelText('File Explorer Window')).toBeTruthy()
    expect(screen.getByText('AES-256 ENCRYPTED VOLUME · 42.8 GB / 100 GB')).toBeTruthy()
    expect(screen.getByText('AUDIT: ON · 2026-12-19 17:51 UTC')).toBeTruthy()
  })

  it('lists owned documents and shows the inspector', () => {
    renderVault()
    expect(screen.getAllByText('My Documents').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Border_Checkpoint_Memo.txt').length).toBeGreaterThan(0)
    expect(screen.getByText('Document Metadata')).toBeTruthy()
  })

  it('filters the document list through the taskbar search', async () => {
    const user_ = userEvent.setup()
    renderVault()
    await user_.type(screen.getByPlaceholderText(/search dossiers/i), 'Field_Relay')
    expect(screen.getAllByText('Field_Relay_Notes_Q4.txt').length).toBeGreaterThan(0)
    expect(screen.queryByText('Border_Checkpoint_Memo.txt')).toBeNull()
  })

  it('hides documents above the selected clearance level', async () => {
    const user_ = userEvent.setup()
    renderVault()
    await user_.selectOptions(screen.getByRole('combobox'), 'LVL 2 · RESTRICTED')
    expect(screen.getAllByText('Border_Checkpoint_Memo.txt').length).toBeGreaterThan(0)
    expect(screen.queryByText('Field_Relay_Notes_Q4.txt')).toBeNull()
    expect(screen.queryByText('Asset_Vetting_Dossier.docx')).toBeNull()
  })

  it('opens the trash view from the desktop icon and gates it by clearance', async () => {
    const user_ = userEvent.setup()
    await openTrash(user_)
    expect(screen.getAllByText('Draft_Wiretap_Log_04.pdf').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Vendor_NDA_Old.pdf').length).toBeGreaterThan(0)
    expect(screen.queryByText('Nightwatch_Annex_Draft.pdf')).toBeNull()
    expect(
      screen.getAllByRole('button', { name: 'Purge Permanently' }).length,
    ).toBeGreaterThanOrEqual(2)
  })

  it('offers a sign out control when the session provides one', async () => {
    const user_ = userEvent.setup()
    const onSignOut = vi.fn()
    render(
      <QueryClientProvider client={createQueryClient()}>
        <VaultDesktop onSignOut={onSignOut} />
      </QueryClientProvider>,
    )
    await user_.click(screen.getByRole('button', { name: 'Log out' }))
    expect(onSignOut).toHaveBeenCalledTimes(1)
  })

  it('purges a trashed document after confirmation', async () => {
    const user_ = userEvent.setup()
    await openTrash(user_)
    await user_.click(
      screen.getAllByRole('button', { name: 'Purge Permanently' })[0] as HTMLElement,
    )

    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText('Purge Permanently?')).toBeTruthy()
    await user_.click(within(dialog).getByRole('button', { name: 'Purge Permanently' }))

    expect(screen.queryByText('Draft_Wiretap_Log_04.pdf')).toBeNull()
    expect(screen.getAllByText('Vendor_NDA_Old.pdf').length).toBeGreaterThan(0)
  })
})
