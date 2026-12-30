import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ToastInput } from '../../components/ui/toast'
import { configureErrorHandling, dispatchApiError, fieldErrorsFrom, isAuthPath } from './errors'
import { ApiError } from './types'

const navigate = vi.fn()
const toast = vi.fn<(input: ToastInput) => void>()
const clearSession = vi.fn()
const refreshSession = vi.fn()
let path = '/vault'

beforeEach(() => {
  vi.clearAllMocks()
  path = '/vault'
  configureErrorHandling({
    navigate,
    toast,
    clearSession,
    refreshSession,
    currentPath: () => path,
  })
})

describe('isAuthPath', () => {
  it('matches the auth routes and sub paths', () => {
    expect(isAuthPath('/login')).toBe(true)
    expect(isAuthPath('/mfa')).toBe(true)
    expect(isAuthPath('/mfa/enroll')).toBe(true)
    expect(isAuthPath('/vault')).toBe(false)
  })
})

describe('dispatchApiError', () => {
  it('401 outside auth paths clears session, toasts, and navigates', () => {
    dispatchApiError(new ApiError(401, 'Unauthorized'))
    expect(clearSession).toHaveBeenCalledOnce()
    expect(navigate).toHaveBeenCalledWith('/login')
    expect(toast).toHaveBeenCalledOnce()
  })

  it('401 on an auth path does nothing globally', () => {
    path = '/login'
    dispatchApiError(new ApiError(401, 'bad credentials'))
    expect(clearSession).not.toHaveBeenCalled()
    expect(navigate).not.toHaveBeenCalled()
  })

  it('403 with enrollment reason navigates to enroll without refreshing', () => {
    dispatchApiError(new ApiError(403, { reason: 'mfa_enrollment_required' }))
    expect(navigate).toHaveBeenCalledWith('/mfa/enroll')
    expect(clearSession).not.toHaveBeenCalled()
    expect(refreshSession).not.toHaveBeenCalled()
  })

  it('unpredicted 403 asks for a session refresh', () => {
    dispatchApiError(new ApiError(403, { reason: 'insufficient_clearance' }))
    expect(refreshSession).toHaveBeenCalledOnce()
    expect(navigate).not.toHaveBeenCalled()
    expect(toast).not.toHaveBeenCalled()
    expect(clearSession).not.toHaveBeenCalled()
  })

  it('429 locked surfaces fields without toast or retry signal', () => {
    dispatchApiError(new ApiError(429, { reason: 'locked', retry_after_seconds: 30 }))
    expect(toast).not.toHaveBeenCalled()
    expect(navigate).not.toHaveBeenCalled()
  })

  it('429 rate limit produces a backoff toast', () => {
    dispatchApiError(new ApiError(429, { reason: 'rate_limited' }))
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ tone: 'warning' }))
  })

  it('500 integrity failure raises a severe toast', () => {
    dispatchApiError(new ApiError(500, 'integrity check failed'))
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ tone: 'error' }))
  })

  it('404 passes through for inline not found rendering', () => {
    dispatchApiError(new ApiError(404, 'Not Found'))
    expect(navigate).not.toHaveBeenCalled()
    expect(toast).not.toHaveBeenCalled()
  })

  it('413 and 422 pass through for inline form errors', () => {
    dispatchApiError(new ApiError(413, 'File too large'))
    dispatchApiError(new ApiError(422, [{ loc: ['body', 'title'], msg: 'field required' }]))
    expect(navigate).not.toHaveBeenCalled()
    expect(toast).not.toHaveBeenCalled()
  })
})

describe('fieldErrorsFrom', () => {
  it('maps Pydantic loc arrays to field names', () => {
    const error = new ApiError(422, [
      { loc: ['body', 'title'], msg: 'field required' },
      { loc: ['body', 'metadata', 'owner'], msg: 'extra field' },
      { loc: ['query', 'limit'], msg: 'invalid' },
    ])
    expect(fieldErrorsFrom(error)).toEqual({
      title: 'field required',
      'metadata.owner': 'extra field',
      limit: 'invalid',
    })
  })

  it('returns empty for non array detail', () => {
    expect(fieldErrorsFrom(new ApiError(422, 'bad request'))).toEqual({})
  })
})
