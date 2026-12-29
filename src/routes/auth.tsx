import { Card } from '../components/ui/card'
import { strings } from '../strings'

function AuthPlaceholder({ title }: { title: string }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-page-margin">
      <Card className="flex w-full max-w-md flex-col gap-gutter-md p-gutter-lg">
        <h1 className="font-headline text-headline-md text-on-surface">{title}</h1>
        <p className="text-body-md text-on-surface-variant">{strings['auth.comingSoon']}</p>
      </Card>
    </main>
  )
}

export function LoginPage() {
  return <AuthPlaceholder title={strings['auth.signInTitle']} />
}

export function MfaPage() {
  return <AuthPlaceholder title={strings['auth.mfaTitle']} />
}

export function EnrollPage() {
  return <AuthPlaceholder title={strings['auth.enrollTitle']} />
}
