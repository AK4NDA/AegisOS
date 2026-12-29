import { describe, expect, it } from 'vitest'
import { can, clearanceAtLeast, isRole, landingPathFor } from './gating'

describe('can', () => {
  it('grants officers the vault capabilities', () => {
    expect(can('user', 'vault.browse')).toBe(true)
    expect(can('user', 'documents.upload')).toBe(true)
    expect(can('user', 'shares.manage')).toBe(true)
    expect(can('user', 'profile.read')).toBe(true)
  })

  it('denies officers admin and auditor capabilities', () => {
    expect(can('user', 'users.manage')).toBe(false)
    expect(can('user', 'audit.read')).toBe(false)
    expect(can('user', 'alerts.acknowledge')).toBe(false)
  })

  it('grants admin user management and alerts only', () => {
    expect(can('admin', 'users.manage')).toBe(true)
    expect(can('admin', 'alerts.read')).toBe(true)
    expect(can('admin', 'alerts.acknowledge')).toBe(true)
    expect(can('admin', 'vault.browse')).toBe(false)
    expect(can('admin', 'audit.read')).toBe(false)
  })

  it('grants auditor audit and alerts only', () => {
    expect(can('auditor', 'audit.read')).toBe(true)
    expect(can('auditor', 'audit.export')).toBe(true)
    expect(can('auditor', 'audit.verify')).toBe(true)
    expect(can('auditor', 'vault.browse')).toBe(false)
    expect(can('auditor', 'users.manage')).toBe(false)
  })

  it('denies unknown roles and unknown capabilities fail closed', () => {
    expect(can('superuser', 'vault.browse')).toBe(false)
    expect(can('', 'profile.read')).toBe(false)
  })
})

describe('clearanceAtLeast', () => {
  it('compares integer clearance levels', () => {
    expect(clearanceAtLeast(4, 3)).toBe(true)
    expect(clearanceAtLeast(3, 4)).toBe(false)
    expect(clearanceAtLeast(4, 4)).toBe(true)
  })

  it('rejects non integer input', () => {
    expect(clearanceAtLeast(2.5, 2)).toBe(false)
    expect(clearanceAtLeast(Number.NaN, 1)).toBe(false)
  })
})

describe('landingPathFor', () => {
  it('maps roles to their landing routes', () => {
    expect(landingPathFor('user')).toBe('/vault')
    expect(landingPathFor('admin')).toBe('/users')
    expect(landingPathFor('auditor')).toBe('/audit')
  })

  it('falls back to profile for unknown roles', () => {
    expect(landingPathFor('unknown')).toBe('/profile')
  })
})

describe('isRole', () => {
  it('accepts only the three known roles', () => {
    expect(isRole('user')).toBe(true)
    expect(isRole('admin')).toBe(true)
    expect(isRole('auditor')).toBe(true)
    expect(isRole('root')).toBe(false)
  })
})
