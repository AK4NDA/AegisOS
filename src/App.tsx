import { Gallery } from './routes/gallery'

export function App() {
  if (import.meta.env.DEV && window.location.pathname === '/__gallery') {
    return <Gallery />
  }
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-page-margin">
      <div className="flex max-w-md flex-col items-center gap-gutter-md text-center">
        <h1 className="font-headline text-headline-lg text-on-surface">AegisOS Vault</h1>
        <p className="text-body-md text-on-surface-variant">
          Classified document platform. The design system gallery lives at{' '}
          <code className="font-mono text-mono-sm text-primary">/__gallery</code> in development.
        </p>
      </div>
    </main>
  )
}
