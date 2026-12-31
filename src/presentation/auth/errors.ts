import { ApiError } from '../../infrastructure/api/types'
import { RATE_LIMIT_BACKOFF_SECONDS } from '../../infrastructure/pending-auth'
import { strings } from '../../strings'

export interface AuthFailure {
  message: string
  lockDeadline: number | null
  backoffDeadline: number | null
}

const NO_DEADLINES = { lockDeadline: null, backoffDeadline: null } as const

export function authFailure(error: unknown, unauthorizedMessage: string): AuthFailure {
  if (!(error instanceof ApiError)) {
    return { message: strings['auth.requestFailed'], ...NO_DEADLINES }
  }
  if (error.status === 401) {
    return { message: unauthorizedMessage, ...NO_DEADLINES }
  }
  if (error.status === 429) {
    if (error.reason === 'locked') {
      if (error.retryAfterSeconds === undefined || error.retryAfterSeconds <= 0) {
        return { message: strings['auth.locked'], ...NO_DEADLINES }
      }
      return {
        message: strings['auth.locked'],
        lockDeadline: error.receivedAt + error.retryAfterSeconds * 1000,
        backoffDeadline: null,
      }
    }
    return {
      message: strings['auth.rateLimited'],
      lockDeadline: null,
      backoffDeadline: error.receivedAt + RATE_LIMIT_BACKOFF_SECONDS * 1000,
    }
  }
  if (error.status === 0) {
    return { message: strings['auth.networkError'], ...NO_DEADLINES }
  }
  return { message: strings['auth.requestFailed'], ...NO_DEADLINES }
}
