export type Role = 'admin' | 'user' | 'auditor'

export interface UserProfile {
  id: string
  username: string
  email: string
  display_name: string | null
  role: Role
  clearance: number
  is_active: boolean
  mfa_enrolled: boolean
  created_at: string
}

export type LoginResult =
  | UserProfile
  | { mfa_required: true; pending_token: string; expires_in: number }

export interface MfaEnrollStart {
  secret: string
  otpauth_uri: string
  qr_svg: string
}

export interface StepUpConfirmResult {
  grant_token: string
  expires_in: number
}

export type ErrorDetail = string | Record<string, unknown> | unknown[]

export class ApiError extends Error {
  readonly status: number
  readonly detail: ErrorDetail
  readonly reason?: string
  readonly retryAfterSeconds?: number
  readonly challengeToken?: string
  readonly grantToken?: string
  readonly expiresIn?: number
  readonly receivedAt: number

  constructor(status: number, detail: ErrorDetail, init?: { cause?: unknown }) {
    super(typeof detail === 'string' ? detail : `API error ${status}`)
    this.name = 'ApiError'
    this.status = status
    this.detail = detail
    this.receivedAt = Date.now()
    if (init?.cause !== undefined) this.cause = init.cause
    if (typeof detail === 'object' && detail !== null && !Array.isArray(detail)) {
      const d = detail as Record<string, unknown>
      if (typeof d.reason === 'string') this.reason = d.reason
      if (typeof d.retry_after_seconds === 'number') this.retryAfterSeconds = d.retry_after_seconds
      if (typeof d.challenge_token === 'string') this.challengeToken = d.challenge_token
      if (typeof d.grant_token === 'string') this.grantToken = d.grant_token
      if (typeof d.expires_in === 'number') this.expiresIn = d.expires_in
    }
  }
}
