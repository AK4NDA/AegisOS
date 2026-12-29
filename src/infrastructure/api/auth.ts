import { apiGet, apiPost } from './client'
import type { LoginResult, MfaEnrollStart, StepUpConfirmResult, UserProfile } from './types'

export function login(username: string, password: string): Promise<LoginResult> {
  return apiPost<LoginResult>('/auth/login', { username, password })
}

export function verifyMfa(pendingToken: string, code: string): Promise<UserProfile> {
  return apiPost<UserProfile>('/auth/mfa/verify', { pending_token: pendingToken, code })
}

export function logout(): Promise<void> {
  return apiPost<void>('/auth/logout')
}

export function me(): Promise<UserProfile> {
  return apiGet<UserProfile>('/auth/me')
}

export function mfaEnrollStart(): Promise<MfaEnrollStart> {
  return apiPost<MfaEnrollStart>('/auth/mfa/enroll/start')
}

export function mfaEnrollConfirm(code: string): Promise<UserProfile> {
  return apiPost<UserProfile>('/auth/mfa/enroll/confirm', { code })
}

export function stepUpConfirm(challengeToken: string, code: string): Promise<StepUpConfirmResult> {
  return apiPost<StepUpConfirmResult>('/auth/step-up/confirm', {
    challenge_token: challengeToken,
    code,
  })
}
