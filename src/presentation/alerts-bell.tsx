import { useQuery } from '@tanstack/react-query'
import { Bell } from 'lucide-react'
import { useNavigate } from 'react-router'
import { Badge } from '../components/ui/badge'
import { IconButton } from '../components/ui/icon-button'
import { can } from '../domain/gating'
import {
  ALERTS_OPEN_COUNT_POLL_MS,
  alertsOpenCount,
} from '../infrastructure/api/alerts'
import { queryKeys } from '../infrastructure/query-client'
import { strings } from '../strings'
import { useSession } from './session'

const COUNT_CAP = 99

export function AlertsBell() {
  const session = useSession()
  const navigate = useNavigate()
  const allowed =
    session.status === 'active' &&
    session.profile !== null &&
    can(session.profile.role, 'alerts.read')

  const query = useQuery({
    queryKey: queryKeys.alertsOpenCount,
    queryFn: alertsOpenCount,
    enabled: allowed,
    refetchInterval: ALERTS_OPEN_COUNT_POLL_MS,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
  })

  if (!allowed) return null

  const count = query.data?.open_count
  const label =
    count === undefined || count === 0
      ? strings['shell.alerts']
      : strings['shell.alertsOpen'].replace('{count}', String(Math.min(count, COUNT_CAP)))

  return (
    <span className="relative inline-flex">
      <IconButton
        tone="ghost"
        size="md"
        aria-label={label}
        onClick={() => navigate('/alerts')}
      >
        <Bell className="h-4 w-4" aria-hidden />
      </IconButton>
      {count !== undefined && count > 0 && (
        <Badge
          size="sm"
          tone="warning"
          className="pointer-events-none absolute -top-1 -right-1 min-w-4 justify-center px-1"
        >
          {count > COUNT_CAP ? `${COUNT_CAP}+` : count}
        </Badge>
      )}
    </span>
  )
}
