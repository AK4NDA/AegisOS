import { loadConfig } from '../config'
import { dispatchApiError } from './errors'
import { ApiError, type ErrorDetail } from './types'

let apiBaseUrl: string | null = null

export function apiUrl(path: string): string {
  apiBaseUrl ??= loadConfig().apiBaseUrl
  return `${apiBaseUrl}${path}`
}

interface RequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown
}

function buildInit(options: RequestOptions | undefined): RequestInit {
  const { body, headers, ...rest } = options ?? {}
  const init: RequestInit = { ...rest, credentials: 'include', headers: { ...headers } }
  if (body instanceof FormData || body instanceof Blob) {
    init.body = body
  } else if (body !== undefined) {
    init.body = JSON.stringify(body)
    ;(init.headers as Record<string, string>)['Content-Type'] = 'application/json'
  }
  return init
}

async function toApiError(res: Response): Promise<ApiError> {
  const body: unknown = await res.json().catch(() => null)
  const detail =
    body !== null && typeof body === 'object' && 'detail' in body
      ? ((body as { detail: unknown }).detail as ErrorDetail)
      : typeof body === 'string'
        ? body
        : res.statusText || `HTTP ${res.status}`
  return new ApiError(res.status, detail)
}

async function request<T>(path: string, options?: RequestOptions): Promise<T> {
  let res: Response
  try {
    res = await fetch(apiUrl(path), buildInit(options))
  } catch (cause) {
    const error = new ApiError(0, 'Network request failed', { cause })
    dispatchApiError(error)
    throw error
  }
  if (!res.ok) {
    const error = await toApiError(res)
    dispatchApiError(error)
    throw error
  }
  if (res.status === 204) return undefined as T
  return (await res.json()) as T
}

export function apiGet<T>(path: string, options?: RequestOptions): Promise<T> {
  return request<T>(path, { ...options, method: 'GET' })
}

export function apiPost<T>(path: string, body?: unknown, options?: RequestOptions): Promise<T> {
  return request<T>(path, { ...options, method: 'POST', body })
}

export function apiPatch<T>(path: string, body?: unknown, options?: RequestOptions): Promise<T> {
  return request<T>(path, { ...options, method: 'PATCH', body })
}

export function apiDelete<T>(path: string, options?: RequestOptions): Promise<T> {
  return request<T>(path, { ...options, method: 'DELETE' })
}

export async function apiRequestBlob(
  path: string,
  options?: RequestOptions,
): Promise<{ blob: Blob; headers: Headers }> {
  let res: Response
  try {
    res = await fetch(apiUrl(path), buildInit(options))
  } catch (cause) {
    const error = new ApiError(0, 'Network request failed', { cause })
    dispatchApiError(error)
    throw error
  }
  if (!res.ok) {
    const error = await toApiError(res)
    dispatchApiError(error)
    throw error
  }
  return { blob: await res.blob(), headers: res.headers }
}

export function apiUpload<T>(path: string, formData: FormData): Promise<T> {
  return request<T>(path, { method: 'POST', body: formData })
}
