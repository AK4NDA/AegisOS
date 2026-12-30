import { apiGet } from './client'

export interface OpenAlertCount {
  open_count: number
}

export const ALERTS_OPEN_COUNT_POLL_MS = 60_000

export function alertsOpenCount(): Promise<OpenAlertCount> {
  return apiGet<OpenAlertCount>('/alerts/open-count')
}
