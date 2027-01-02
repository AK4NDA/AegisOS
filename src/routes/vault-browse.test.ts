import { describe, expect, it } from 'vitest'
import {
  accessLabel,
  extensionForMime,
  formatFileSize,
  formatVaultTimestamp,
  hasKnownExtension,
  parseVaultBrowseState,
  serializeVaultBrowseState,
} from './vault-browse'

function params(query: string): URLSearchParams {
  return new URLSearchParams(query)
}

describe('parseVaultBrowseState', () => {
  it('defaults to the browse view with no filters on page 1 size 50', () => {
    expect(parseVaultBrowseState(params(''))).toEqual({
      view: 'browse',
      classification: null,
      owner: '',
      page: 1,
      size: 50,
    })
  })

  it('reads a fully populated state', () => {
    expect(
      parseVaultBrowseState(params('view=shared&classification=4&owner=asmith&page=3&size=25')),
    ).toEqual({
      view: 'shared',
      classification: 4,
      owner: 'asmith',
      page: 3,
      size: 25,
    })
  })

  it('falls back to browse for an unknown view', () => {
    expect(parseVaultBrowseState(params('view=nonsense')).view).toBe('browse')
  })

  it('rejects classification outside 1 to 5 and non integers', () => {
    expect(parseVaultBrowseState(params('classification=0')).classification).toBeNull()
    expect(parseVaultBrowseState(params('classification=6')).classification).toBeNull()
    expect(parseVaultBrowseState(params('classification=2.5')).classification).toBeNull()
    expect(parseVaultBrowseState(params('classification=abc')).classification).toBeNull()
  })

  it('rejects non integer or below 1 pages', () => {
    expect(parseVaultBrowseState(params('page=0')).page).toBe(1)
    expect(parseVaultBrowseState(params('page=-2')).page).toBe(1)
    expect(parseVaultBrowseState(params('page=1.5')).page).toBe(1)
    expect(parseVaultBrowseState(params('page=abc')).page).toBe(1)
  })

  it('rejects page sizes outside 25, 50, 100', () => {
    expect(parseVaultBrowseState(params('size=10')).size).toBe(50)
    expect(parseVaultBrowseState(params('size=100')).size).toBe(100)
  })

  it('trims owner and treats blank as unset', () => {
    expect(parseVaultBrowseState(params('owner=%20%20')).owner).toBe('')
    expect(parseVaultBrowseState(params('owner=%20asmith%20')).owner).toBe('asmith')
  })
})

describe('serializeVaultBrowseState', () => {
  it('omits default values', () => {
    expect(
      serializeVaultBrowseState({
        view: 'browse',
        classification: null,
        owner: '',
        page: 1,
        size: 50,
      }).toString(),
    ).toBe('')
  })

  it('round trips a populated state', () => {
    const state = {
      view: 'browse' as const,
      classification: 2 as const,
      owner: 'asmith',
      page: 4,
      size: 100 as const,
    }
    expect(parseVaultBrowseState(serializeVaultBrowseState(state))).toEqual(state)
  })
})

describe('accessLabel', () => {
  it('maps the three access bases', () => {
    expect(accessLabel('own')).toBe('Own')
    expect(accessLabel('shared')).toBe('Shared')
    expect(accessLabel('clearance')).toBe('Clearance')
  })
})

describe('formatVaultTimestamp', () => {
  it('formats an ISO timestamp as UTC minute precision', () => {
    expect(formatVaultTimestamp('2026-12-20T14:35:42.123Z')).toBe('2026-12-20 14:35 UTC')
  })

  it('returns the raw string when unparseable', () => {
    expect(formatVaultTimestamp('not-a-date')).toBe('not-a-date')
  })
})

describe('formatFileSize', () => {
  it('formats bytes, kilobytes, and megabytes', () => {
    expect(formatFileSize(512)).toBe('512 B')
    expect(formatFileSize(2048)).toBe('2.0 KB')
    expect(formatFileSize(1.5 * 1024 * 1024)).toBe('1.5 MB')
  })

  it('returns Unknown size for invalid or negative values', () => {
    expect(formatFileSize(Number.NaN)).toBe('Unknown size')
    expect(formatFileSize(-5)).toBe('Unknown size')
  })
})

describe('extensionForMime', () => {
  it('maps known mime types case insensitively', () => {
    expect(extensionForMime('application/pdf')).toBe('pdf')
    expect(extensionForMime('IMAGE/JPEG')).toBe('jpg')
    expect(extensionForMime('text/markdown')).toBe('md')
  })

  it('returns an empty string for unknown mime types', () => {
    expect(extensionForMime('application/x-unknown')).toBe('')
  })
})

describe('hasKnownExtension', () => {
  it('recognizes extensions from the mime map case insensitively', () => {
    expect(hasKnownExtension('Report.pdf')).toBe(true)
    expect(hasKnownExtension('Notes.MD')).toBe(true)
    expect(hasKnownExtension('sheet.xlsx')).toBe(true)
  })

  it('rejects unknown or missing extensions', () => {
    expect(hasKnownExtension('Report.v2')).toBe(false)
    expect(hasKnownExtension('no-extension')).toBe(false)
    expect(hasKnownExtension('trailing dot.')).toBe(false)
  })
})
