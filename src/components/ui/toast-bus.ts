import type { ToastInput } from './toast'

type Listener = (input: ToastInput) => void

const listeners = new Set<Listener>()

export function subscribeToasts(listener: Listener): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function emitToast(input: ToastInput): void {
  for (const listener of listeners) listener(input)
}
