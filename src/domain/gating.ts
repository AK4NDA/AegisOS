export const roles = ['admin', 'user', 'auditor'] as const
export type Role = (typeof roles)[number]

export const capabilities = [
  'vault.browse',
  'vault.search',
  'vault.shared',
  'folders.manage',
  'documents.upload',
  'documents.versions',
  'documents.restore',
  'documents.delete',
  'shares.manage',
  'users.manage',
  'audit.read',
  'audit.export',
  'audit.verify',
  'alerts.read',
  'alerts.acknowledge',
  'profile.read',
] as const
export type Capability = (typeof capabilities)[number]

const ROLE_CAPABILITIES: Record<Role, readonly Capability[]> = {
  user: [
    'vault.browse',
    'vault.search',
    'vault.shared',
    'folders.manage',
    'documents.upload',
    'documents.versions',
    'documents.restore',
    'documents.delete',
    'shares.manage',
    'profile.read',
  ],
  admin: ['users.manage', 'alerts.read', 'alerts.acknowledge', 'profile.read'],
  auditor: [
    'audit.read',
    'audit.export',
    'audit.verify',
    'alerts.read',
    'alerts.acknowledge',
    'profile.read',
  ],
}

const ROLE_SET = new Set<string>(roles)

export function isRole(value: string): value is Role {
  return ROLE_SET.has(value)
}

export function can(role: string, capability: Capability): boolean {
  if (!isRole(role)) return false
  return ROLE_CAPABILITIES[role].includes(capability)
}

export function clearanceAtLeast(clearance: number, minimum: number): boolean {
  return Number.isInteger(clearance) && clearance >= minimum
}

export function landingPathFor(role: string): string {
  if (role === 'user') return '/vault'
  if (role === 'admin') return '/users'
  if (role === 'auditor') return '/audit'
  return '/profile'
}
