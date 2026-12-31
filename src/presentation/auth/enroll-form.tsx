import { useQueryClient } from '@tanstack/react-query'
import { QrCode } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { mfaEnrollConfirm, mfaEnrollStart } from '../../infrastructure/api/auth'
import type { MfaEnrollStart } from '../../infrastructure/api/types'
import { landingPathFor } from '../../domain/gating'
import { strings } from '../../strings'
import { acceptProfile } from '../session'
import { formatCountdown, useSecondsRemaining } from './countdown'
import { authFailure, type AuthFailure } from './errors'

const codeInputClass =
  'w-full rounded-sm border border-outline-variant bg-surface-container-lowest px-gutter-md py-gutter-md text-center font-mono text-headline-md tabular-nums tracking-widest text-on-surface placeholder:text-outline focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary'

const primaryButtonClass =
  'inline-flex w-full items-center justify-center gap-gutter-sm rounded-sm border border-primary/50 bg-primary-container px-gutter-lg py-gutter-md font-label text-label-lg text-on-primary-container transition-colors duration-100 hover:bg-primary hover:text-on-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50 disabled:pointer-events-none'

function formatSecret(secret: string): string {
  const compact = secret.replace(/\s+/g, '')
  return compact.replace(/(.{4})/g, '$1 ').trim()
}

export function EnrollForm({ previewData }: { previewData?: MfaEnrollStart } = {}) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const codeId = useId()
  const [enroll, setEnroll] = useState<MfaEnrollStart | null>(previewData ?? null)
  const [loadFailed, setLoadFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [code, setCode] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [failure, setFailure] = useState<AuthFailure | null>(null)
  const [copied, setCopied] = useState(false)
  const startPromiseRef = useRef<Promise<MfaEnrollStart> | null>(null)

  const lockRemaining = useSecondsRemaining(failure?.lockDeadline ?? null)
  const backoffRemaining = useSecondsRemaining(failure?.backoffDeadline ?? null)
  const throttled = lockRemaining > 0 || backoffRemaining > 0
  const showFailure =
    failure !== null &&
    (throttled || (failure.lockDeadline === null && failure.backoffDeadline === null))

  useEffect(() => {
    if (previewData) return
    startPromiseRef.current ??= mfaEnrollStart()
    const promise = startPromiseRef.current
    let cancelled = false
    promise
      .then((data) => {
        if (!cancelled) setEnroll(data)
      })
      .catch(() => {
        if (!cancelled) setLoadFailed(true)
      })
    return () => {
      cancelled = true
    }
  }, [attempt, previewData])

  const copySecret = useCallback(async () => {
    if (!enroll) return
    try {
      await navigator.clipboard.writeText(enroll.secret)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }, [enroll])

  async function onSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    if (!enroll || code.length !== 6 || submitting || throttled) return
    setSubmitting(true)
    setFailure(null)
    try {
      const profile = await mfaEnrollConfirm(code)
      acceptProfile(queryClient, profile)
      navigate(landingPathFor(profile.role))
    } catch (error) {
      setFailure(authFailure(error, strings['auth.invalidCode']))
      setCode('')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="grid grid-cols-1 items-start gap-gutter-xl md:grid-cols-2">
      <div className="flex flex-col gap-gutter-md rounded-sm border border-outline-variant bg-surface-container-low p-gutter-lg">
        <div className="flex items-center gap-gutter-sm">
          <span className="inline-flex h-6 w-6 items-center justify-center rounded-sm bg-primary-container font-mono text-mono-sm text-on-primary-container">
            1
          </span>
          <h2 className="font-headline text-title-md text-on-surface">
            {strings['auth.enrollStep1']}
          </h2>
        </div>
        <p className="font-body text-body-sm text-on-surface-variant">
          {strings['auth.enrollStep1Body']}
        </p>

        {enroll === null && !loadFailed && (
          <p className="font-body text-body-sm text-outline">{strings['auth.enrollLoading']}</p>
        )}
        {loadFailed && (
          <div className="flex flex-col gap-gutter-sm">
            <p role="alert" className="font-body text-body-sm text-tertiary">
              {strings['auth.enrollStartFailed']}
            </p>
            <button
              type="button"
              onClick={() => {
                startPromiseRef.current = null
                setLoadFailed(false)
                setEnroll(null)
                setAttempt((n) => n + 1)
              }}
              className="self-start font-label text-label-md text-primary hover:underline"
            >
              {strings['common.retry']}
            </button>
          </div>
        )}

        {enroll && (
          <>
            <div className="self-center rounded-sm border border-outline-variant bg-on-primary p-gutter-md">
              <div
                role="img"
                aria-label="Authenticator enrollment QR code"
                className="flex items-center justify-center"
              >
                <QRCodeSVG value={enroll.otpauth_uri} size={144} aria-hidden="true" />
              </div>
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm uppercase text-outline">
                {strings['auth.enrollManualKey']}
              </span>
              <div className="flex items-center justify-between gap-gutter-sm rounded-sm border border-outline-variant bg-surface-container-lowest px-gutter-sm py-gutter-xs">
                <code className="font-mono text-mono-sm tracking-wider text-on-surface">
                  {formatSecret(enroll.secret)}
                </code>
                <button
                  type="button"
                  onClick={() => void copySecret()}
                  className="rounded-sm px-gutter-xs py-0.5 font-mono text-mono-sm text-primary hover:bg-surface-container"
                >
                  {copied ? strings['auth.enrollCopied'] : strings['auth.enrollCopy']}
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      <form
        onSubmit={(e) => void onSubmit(e)}
        className="flex flex-col gap-gutter-lg rounded-sm border border-outline-variant bg-surface-container-low p-gutter-lg"
        noValidate
      >
        <div className="flex items-center gap-gutter-sm">
          <span className="inline-flex h-6 w-6 items-center justify-center rounded-sm bg-primary-container font-mono text-mono-sm text-on-primary-container">
            2
          </span>
          <h2 className="font-headline text-title-md text-on-surface">
            {strings['auth.enrollStep2']}
          </h2>
        </div>
        <p className="font-body text-body-sm text-on-surface-variant">
          {strings['auth.enrollStep2Body']}
        </p>

        <label htmlFor={codeId} className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-on-surface">
            {strings['auth.enrollCodeLabel']}
          </span>
          <input
            id={codeId}
            name="code"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={code}
            onChange={(e) => {
              setCode(e.target.value.replace(/\D/g, '').slice(0, 6))
              setFailure((prev) => {
                if (!prev) return null
                const hasDeadline = prev.lockDeadline !== null || prev.backoffDeadline !== null
                return hasDeadline && throttled ? prev : null
              })
            }}
            disabled={submitting || !enroll || throttled}
            placeholder="000000"
            className={codeInputClass}
          />
        </label>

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

        <button
          type="submit"
          disabled={submitting || !enroll || throttled || code.length !== 6}
          className={primaryButtonClass}
        >
          <QrCode className="h-4 w-4" aria-hidden="true" />
          <span className="font-label text-label-lg">
            {submitting ? strings['auth.mfaVerifying'] : strings['auth.enrollSubmit']}
          </span>
        </button>
      </form>
    </div>
  )
}
