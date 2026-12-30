import { useEffect, useState, type ReactNode } from 'react'
import { ShieldLock } from 'lucide-react'
import { ThemeToggle } from '../theme'
import { cn } from '../../lib/utils'

function pad(n: number): string {
  return String(n).padStart(2, '0')
}

function UtcClock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(id)
  }, [])
  const stamp = `${now.getUTCFullYear()}-${pad(now.getUTCMonth() + 1)}-${pad(now.getUTCDate())} ${pad(now.getUTCHours())}:${pad(now.getUTCMinutes())} UTC`
  return <span className="font-mono text-mono-sm tabular-nums text-outline">{stamp}</span>
}

export interface AuthFrameProps {
  /** Mono context label in the status bar, e.g. SECURE WORKSTATION. */
  context: string
  /** Right side status text; defaults to the vault node id. */
  operator?: string
  footerStart: string
  footerEnd: string
  /** Wider card for the two column enrollment layout. */
  wide?: boolean
  children: ReactNode
}

export function AuthFrame({
  context,
  operator,
  footerStart,
  footerEnd,
  wide = false,
  children,
}: AuthFrameProps) {
  return (
    <div className="glow-auth flex min-h-screen flex-col justify-between bg-surface text-on-surface">
      <header className="flex h-12 items-center justify-between border-b border-outline-variant bg-surface-container-lowest px-gutter-xl">
        <div className="flex items-center gap-gutter-sm">
          <ShieldLock className="h-4 w-4 text-primary" aria-hidden="true" />
          <span className="font-headline text-title-md tracking-tight text-on-surface">
            AegisOS v4.2
          </span>
          <span className="text-outline-variant">|</span>
          <span className="font-mono text-mono-sm text-on-surface-variant">{context}</span>
        </div>
        <div className="flex items-center gap-gutter-lg">
          <ThemeToggle />
          <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
            {operator ?? 'NODE: DC-VAULT-09'}
          </span>
          <UtcClock />
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center p-gutter-xl">
        <section
          className={cn(
            'flex w-full flex-col gap-gutter-xl rounded-sm border border-outline-variant bg-surface-container p-gutter-xl',
            wide ? 'max-w-2xl' : 'max-w-md',
          )}
        >
          {children}
        </section>
      </main>

      <footer className="flex items-center justify-between gap-gutter-md border-t border-outline-variant bg-surface-container-lowest px-gutter-xl py-gutter-md">
        <span className="font-mono text-mono-sm text-outline">{footerStart}</span>
        <span className="font-mono text-mono-sm tabular-nums text-outline">{footerEnd}</span>
      </footer>
    </div>
  )
}
