import { useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, BadgeCheck, Timer } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { verifyMfa } from '../../infrastructure/api/auth'
import { getPendingAuth, clearPendingAuth } from '../../infrastructure/pending-auth'
import { landingPathFor } from '../../domain/gating'
import { strings } from '../../strings'
import { acceptProfile } from '../session'
import { formatCountdown, useSecondsRemaining } from './countdown'
import { authFailure, type AuthFailure } from './errors'

const EXPIRY_TICK_MS = 500

const codeInputClass =
  'w-full rounded-sm border border-outline-variant bg-surface-container-lowest px-gutter-md py-gutter-md text-center font-mono text-headline-md tabular-nums tracking-widest text-on-surface placeholder:text-outline focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary'

const primaryButtonClass =
  'inline-flex w-full items-center justify-center gap-gutter-sm rounded-sm border border-primary/50 bg-primary-container px-gutter-lg py-gutter-md font-label text-label-lg text-on-primary-container transition-colors duration-100 hover:bg-primary hover:text-on-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50 disabled:pointer-events-none'

export function MfaForm() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const codeId = useId()
  const [expiresAt] = useState(() => getPendingAuth()?.expiresAt ?? null)
  const [code, setCode] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [failure, setFailure] = useState<AuthFailure | null>(null)
  const expiredNotified = useRef(false)

  const remaining = useSecondsRemaining(expiresAt)
  const lockRemaining = useSecondsRemaining(failure?.lockDeadline ?? null)
  const backoffRemaining = useSecondsRemaining(failure?.backoffDeadline ?? null)
  const throttled = lockRemaining > 0 || backoffRemaining > 0

  useEffect(() => {
    if (expiresAt === null) return
    const id = setInterval(() => {
      if (getPendingAuth() !== null || expiredNotified.current) return
      expiredNotified.current = true
      navigate('/login', { state: { notice: 'mfa_expired' }, replace: true })
    }, EXPIRY_TICK_MS)
    return () => clearInterval(id)
  }, [expiresAt, navigate])

  const showFailure =
    failure !== null &&
    (throttled || (failure.lockDeadline === null && failure.backoffDeadline === null))

  if (expiresAt === null) {
    return <Navigate to="/login" replace />
  }

  async function submit(value: string): Promise<void> {
    const pending = getPendingAuth()
    if (!pending) {
      navigate('/login', { state: { notice: 'mfa_expired' }, replace: true })
      return
    }
    setSubmitting(true)
    setFailure(null)
    try {
      const profile = await verifyMfa(pending.token, value)
      clearPendingAuth()
      acceptProfile(queryClient, profile)
      navigate(landingPathFor(profile.role))
    } catch (error) {
      setFailure(authFailure(error, strings['auth.invalidCode']))
      setCode('')
    } finally {
      setSubmitting(false)
    }
  }

  function onCodeChange(value: string): void {
    const digits = value.replace(/\D/g, '').slice(0, 6)
    setCode(digits)
    setFailure((prev) => {
      if (!prev) return null
      const hasDeadline = prev.lockDeadline !== null || prev.backoffDeadline !== null
      return hasDeadline && throttled ? prev : null
    })
    if (digits.length === 6 && !submitting && !throttled) {
      void submit(digits)
    }
  }

  function backToSignIn(): void {
    clearPendingAuth()
    navigate('/login')
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (code.length === 6 && !submitting && !throttled) void submit(code)
      }}
      className="flex flex-col gap-gutter-lg"
      noValidate
    >
      <div className="flex flex-col gap-gutter-xs">
        <div className="flex items-center justify-between">
          <label htmlFor={codeId} className="font-label text-label-md text-on-surface">
            {strings['auth.mfaCodeLabel']}
          </label>
          <span className="inline-flex items-center gap-gutter-xs font-mono text-mono-sm tabular-nums text-on-surface-variant">
            <Timer className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>{formatCountdown(remaining)}</span>
          </span>
        </div>
        <input
          id={codeId}
          name="code"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          value={code}
          onChange={(e) => onCodeChange(e.target.value)}
          disabled={submitting || throttled}
          placeholder="000000"
          className={codeInputClass}
        />
      </div>

      {showFailure && failure && (
        <div
          role="alert"
          className="flex items-center gap-gutter-sm rounded-sm border border-tertiary-container bg-tertiary-container/20 px-gutter-md py-gutter-sm"
        >
          <span className="shrink-0 font-body text-body-sm text-tertiary">
            {failure.message}
            {failure.lockDeadline !== null && (
              <span aria-hidden="true"> {formatCountdown(lockRemaining)}</span>
            )}
          </span>
        </div>
      )}

      <div className="flex flex-col gap-gutter-sm">
        <button
          type="submit"
          disabled={submitting || throttled || code.length !== 6}
          className={primaryButtonClass}
        >
          <BadgeCheck className="h-4 w-4" aria-hidden="true" />
          <span className="font-label text-label-lg">
            {submitting ? strings['auth.mfaVerifying'] : strings['auth.verifyCode']}
          </span>
        </button>

        <div className="flex items-center justify-between pt-gutter-xs">
          <button
            type="button"
            onClick={backToSignIn}
            className="inline-flex items-center gap-gutter-xs font-label text-label-md text-on-surface-variant transition-colors hover:text-on-surface"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>{strings['auth.backToSignIn']}</span>
          </button>
        </div>
      </div>
    </form>
  )
}
