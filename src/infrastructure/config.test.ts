import { describe, expect, it } from 'vitest'
import { resolveApiBaseUrl } from './config'

describe('resolveApiBaseUrl', () => {
  it('defaults to /v1 when unset or empty', () => {
    expect(resolveApiBaseUrl(undefined)).toBe('/v1')
    expect(resolveApiBaseUrl('')).toBe('/v1')
    expect(resolveApiBaseUrl('   ')).toBe('/v1')
  })

  it('accepts a path starting with /', () => {
    expect(resolveApiBaseUrl('/api')).toBe('/api')
    expect(resolveApiBaseUrl('/v1/')).toBe('/v1')
  })

  it('accepts an absolute http or https URL', () => {
    expect(resolveApiBaseUrl('http://localhost:8000/v1')).toBe('http://localhost:8000/v1')
    expect(resolveApiBaseUrl('https://api.example.com')).toBe('https://api.example.com')
  })

  it('rejects values that are neither a path nor an absolute URL', () => {
    expect(() => resolveApiBaseUrl('notaurl')).toThrow('VITE_API_BASE_URL')
    expect(() => resolveApiBaseUrl('ftp://example.com')).toThrow('VITE_API_BASE_URL')
    expect(() => resolveApiBaseUrl('//evil.example.com')).toThrow('VITE_API_BASE_URL')
  })

  it('rejects absolute URLs carrying credentials, query, or hash', () => {
    expect(() => resolveApiBaseUrl('http://user:pass@host/v1')).toThrow('credentials')
    expect(() => resolveApiBaseUrl('http://host/v1?token=1')).toThrow('query')
    expect(() => resolveApiBaseUrl('https://host/v1#frag')).toThrow('hash')
  })
})
