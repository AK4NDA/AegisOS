const DEFAULT_API_BASE_URL = '/v1'

export interface AppConfig {
  apiBaseUrl: string
}

export function resolveApiBaseUrl(raw: string | undefined): string {
  const value = raw?.trim() || DEFAULT_API_BASE_URL
  const isPath = value.startsWith('/') && !value.startsWith('//')
  const isAbsolute = /^https?:\/\//.test(value)
  if (!isPath && !isAbsolute) {
    throw new Error(
      `Invalid VITE_API_BASE_URL "${value}": expected a path starting with / or an absolute http(s) URL`,
    )
  }
  if (isAbsolute) {
    const url = new URL(value)
    if (url.username || url.password || url.search || url.hash) {
      throw new Error(
        `Invalid VITE_API_BASE_URL "${value}": credentials, query, and hash are not allowed`,
      )
    }
  }
  return value.replace(/\/+$/, '')
}

export function loadConfig(): AppConfig {
  return { apiBaseUrl: resolveApiBaseUrl(import.meta.env.VITE_API_BASE_URL) }
}
