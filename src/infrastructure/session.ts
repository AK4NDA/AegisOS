interface GrantSlot {
  token: string
  expiresAt: number
  epoch: number
}

let epoch = 0
let grantSlot: GrantSlot | null = null
let anonymousOverride = false
let forbiddenRefreshUsed = false

const listeners = new Set<() => void>()

function notify(): void {
  for (const listener of listeners) listener()
}

export function subscribeSession(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function sessionEpoch(): number {
  return epoch
}

export function getStepUpGrant(): string | null {
  if (!grantSlot || grantSlot.epoch !== epoch || grantSlot.expiresAt <= Date.now()) {
    grantSlot = null
    return null
  }
  return grantSlot.token
}

export function setStepUpGrant(token: string, expiresInSeconds: number): void {
  grantSlot = { token, expiresAt: Date.now() + expiresInSeconds * 1000, epoch }
  notify()
}

export function bumpSessionEpoch(): void {
  epoch += 1
  grantSlot = null
  forbiddenRefreshUsed = false
  notify()
}

export function forbiddenRefreshAvailable(): boolean {
  return !forbiddenRefreshUsed
}

export function markForbiddenRefreshUsed(): void {
  forbiddenRefreshUsed = true
}

export function resetForbiddenRefresh(): void {
  forbiddenRefreshUsed = false
}

export function markAnonymous(): void {
  anonymousOverride = true
  notify()
}

export function clearAnonymousOverride(): void {
  anonymousOverride = false
  notify()
}

export function isAnonymousOverride(): boolean {
  return anonymousOverride
}
