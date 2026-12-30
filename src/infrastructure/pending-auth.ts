export interface PendingAuth {
  token: string
  expiresAt: number
}

export const RATE_LIMIT_BACKOFF_SECONDS = 5

let slot: PendingAuth | null = null

const listeners = new Set<() => void>()

function notify(): void {
  for (const listener of listeners) listener()
}

export function subscribePendingAuth(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function setPendingAuth(token: string, expiresInSeconds: number): void {
  const ttl = Number.isFinite(expiresInSeconds) && expiresInSeconds > 0 ? expiresInSeconds : 0
  slot = { token, expiresAt: Date.now() + ttl * 1000 }
  notify()
}

export function getPendingAuth(): PendingAuth | null {
  if (!slot) return null
  if (slot.expiresAt <= Date.now()) {
    slot = null
    return null
  }
  return slot
}

export function clearPendingAuth(): void {
  slot = null
  notify()
}
