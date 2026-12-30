import { useQueryClient } from '@tanstack/react-query'
import { Eye, EyeOff, LogIn } from 'lucide-react'
import { useId, useState, type FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { login } from '../../infrastructure/api/auth'
import { clearPendingAuth, setPendingAuth } from '../../infrastructure/pending-auth'
import { landingPathFor } from '../../domain/gating'
import { strings } from '../../strings'
import { acceptProfile } from '../session'
import { formatCountdown, useSecondsRemaining } from './countdown'
import { authFailure, type AuthFailure } from './errors'

function mfaExpiredNotice(state: unknown): boolean {
  return (
    typeof state === 'object' &&
    state !== null &&
    (state as { notice?: unknown }).notice === 'mfa_expired'
  )
}

const fieldInputClass =
  'w-full rounded-sm border border-outline-variant bg-surface-container-lowest px-gutter-md py-gutter-sm font-mono text-mono-md text-on-surface placeholder:text-outline focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary'

const primaryButtonClass =
  'inline-flex w-full items-center justify-center gap-gutter-sm rounded-sm border border-primary/50 bg-primary-container px-gutter-lg py-gutter-md font-label text-label-lg text-on-primary-container transition-colors duration-100 hover:bg-primary hover:text-on-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50 disabled:pointer-events-none'

export function LoginForm() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const location = useLocation()
  const [showMfaExpired] = useState(() => mfaExpiredNotice(location.state))
  const usernameId = useId()
  const passwordId = useId()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [failure, setFailure] = useState<AuthFailure | null>(null)

  const lockRemaining = useSecondsRemaining(failure?.lockDeadline ?? null)
  const backoffRemaining = useSecondsRemaining(failure?.backoffDeadline ?? null)
  const throttled = lockRemaining > 0 || backoffRemaining > 0
  const trimmedUsername = username.trim()
  const canSubmit =
    !submitting && !throttled && trimmedUsername.length > 0 && password.length > 0
  const showFailure =
    failure !== null &&
    (throttled || (failure.lockDeadline === null && failure.backoffDeadline === null))

  async function onSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    if (!canSubmit) return
    setSubmitting(true)
    setFailure(null)
    clearPendingAuth()
    try {
      const result = await login(trimmedUsername, password)
      if ('mfa_required' in result) {
        setPendingAuth(result.pending_token, result.expires_in)
        navigate('/mfa')
        return
      }
      acceptProfile(queryClient, result)
      if (!result.mfa_enrolled) {
        navigate('/mfa/enroll')
        return
      }
      navigate(landingPathFor(result.role))
    } catch (error) {
      setFailure(authFailure(error, strings['auth.invalidCredentials']))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={(e) => void onSubmit(e)} className="flex flex-col gap-gutter-lg" noValidate>
      {showMfaExpired && (
        <div
          role="status"
          className="flex items-center gap-gutter-sm rounded-sm border border-outline-variant bg-surface-container-low px-gutter-md py-gutter-sm"
        >
          <span className="font-body text-body-sm text-on-surface-variant">
            {strings['auth.mfaExpired']}
          </span>
        </div>
      )}

      <label htmlFor={usernameId} className="flex flex-col gap-gutter-xs">
        <span className="font-label text-label-md text-on-surface">
          {strings['auth.usernameId']}
        </span>
        <input
          id={usernameId}
          name="username"
          type="text"
          autoComplete="username"
          required
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          disabled={submitting || throttled}
          placeholder={strings['auth.usernameIdPlaceholder']}
          className={fieldInputClass}
        />
      </label>

      <label htmlFor={passwordId} className="flex flex-col gap-gutter-xs">
        <span className="font-label text-label-md text-on-surface">{strings['auth.passcode']}</span>
        <span className="relative flex items-center">
          <input
            id={passwordId}
            name="password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={submitting || throttled}
            placeholder={strings['auth.passcodePlaceholder']}
            className={`${fieldInputClass} pr-10`}
          />
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            disabled={submitting || throttled}
            aria-label={strings['auth.togglePasscode']}
            className="absolute right-gutter-sm p-gutter-xs text-outline hover:text-on-surface"
          >
            {showPassword ? (
              <Eye className="h-4 w-4" aria-hidden="true" />
            ) : (
              <EyeOff className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </span>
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

      <button type="submit" disabled={!canSubmit} className={primaryButtonClass}>
        <LogIn className="h-4 w-4" aria-hidden="true" />
        <span className="font-label text-label-lg">
          {submitting ? strings['auth.signingIn'] : strings['auth.signIn']}
        </span>
      </button>
    </form>
  )
}
