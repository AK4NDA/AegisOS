import { useEffect, useReducer } from 'react'

export function formatCountdown(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds))
  const minutes = Math.floor(s / 60)
  const seconds = s % 60
  return `${minutes}:${String(seconds).padStart(2, '0')}`
}

export function useSecondsRemaining(deadline: number | null): number {
  const [, tick] = useReducer((x: number) => x + 1, 0)
  useEffect(() => {
    if (deadline === null) return
    const id = setInterval(() => {
      tick()
      if (Date.now() >= deadline) clearInterval(id)
    }, 1000)
    return () => clearInterval(id)
  }, [deadline])
  if (deadline === null) return 0
  return Math.max(0, Math.ceil((deadline - Date.now()) / 1000))
}
