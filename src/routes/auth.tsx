import { LogOut, QrCode, ShieldLock, Smartphone } from 'lucide-react'
import type { MfaEnrollStart } from '../infrastructure/api/types'
import { AuthFrame } from '../presentation/auth/auth-frame'
import { EnrollForm } from '../presentation/auth/enroll-form'
import { LoginForm } from '../presentation/auth/login-form'
import { MfaForm } from '../presentation/auth/mfa-form'
import { useSignOut } from '../presentation/session'
import { strings } from '../strings'

function CardHeader({
  icon: Icon,
  title,
  subtitle,
}: {
  icon: typeof ShieldLock
  title: string
  subtitle: string
}) {
  return (
    <header className="flex flex-col items-center gap-gutter-sm border-b border-outline-variant pb-gutter-lg text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-sm border border-outline-variant bg-surface-container-lowest">
        <Icon className="h-6 w-6 text-primary" aria-hidden="true" />
      </div>
      <div className="flex flex-col gap-gutter-xs">
        <h1 className="font-headline text-headline-lg text-balance text-on-surface">{title}</h1>
        <p className="font-body text-body-sm text-pretty text-on-surface-variant">{subtitle}</p>
      </div>
    </header>
  )
}

export function LoginPage() {
  return (
    <AuthFrame
      context="SECURE WORKSTATION"
      footerStart={strings['auth.footerAuthorized']}
      footerEnd="AUDIT: AUD-2026-1219-8841"
    >
      <CardHeader
        icon={ShieldLock}
        title={strings['auth.bootTitle']}
        subtitle={strings['auth.bootSubtitle']}
      />
      <LoginForm />
    </AuthFrame>
  )
}

export function MfaPage() {
  return (
    <AuthFrame
      context="TWO-STEP VERIFICATION"
      footerStart={strings['auth.footerChallenge']}
      footerEnd="AUDIT: AUD-2026-1219-8842"
    >
      <CardHeader
        icon={Smartphone}
        title={strings['auth.mfaHeading']}
        subtitle={strings['auth.mfaSubtitle']}
      />
      <MfaForm />
    </AuthFrame>
  )
}

export function EnrollPage({ previewData }: { previewData?: MfaEnrollStart } = {}) {
  const signOut = useSignOut()
  return (
    <AuthFrame
      context="AUTHENTICATOR ENROLLMENT"
      operator="FBI-4092-VANCE"
      footerStart={strings['auth.footerEnroll']}
      footerEnd="AUDIT: AUD-2026-1219-8843"
      wide
    >
      <header className="flex items-start justify-between gap-gutter-md border-b border-outline-variant pb-gutter-lg">
        <div className="flex items-center gap-gutter-md">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-sm border border-outline-variant bg-surface-container-lowest">
            <QrCode className="h-5 w-5 text-primary" aria-hidden="true" />
          </div>
          <div className="flex flex-col gap-gutter-xs">
            <h1 className="font-headline text-headline-lg text-on-surface">
              {strings['auth.enrollHeading']}
            </h1>
            <p className="font-body text-body-sm text-on-surface-variant">
              {strings['auth.enrollSubtitle']}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-gutter-sm">
          <span className="rounded-sm border border-outline-variant bg-surface-container-lowest px-gutter-sm py-0.5 font-mono text-mono-sm text-on-surface-variant">
            {strings['auth.enrollRequired']}
          </span>
          <button
            type="button"
            onClick={() => void signOut()}
            className="inline-flex items-center gap-gutter-xs rounded-sm border border-outline-variant bg-surface-container-lowest px-gutter-sm py-1 font-label text-label-md text-on-surface-variant transition-colors hover:text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>{strings['shell.logout']}</span>
          </button>
        </div>
      </header>
      <EnrollForm previewData={previewData} />
    </AuthFrame>
  )
}
