import { NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import { ChevronDown } from 'lucide-react'
import { Badge } from '../components/ui/badge'
import { Button } from '../components/ui/button'
import { Card } from '../components/ui/card'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '../components/ui/dropdown-menu'
import { classificationFor } from '../lib/classification'
import { cn } from '../lib/utils'
import { strings } from '../strings'
import { can, type Capability } from '../domain/gating'
import { AlertsBell } from '../presentation/alerts-bell'
import { useSession, useSignOut } from '../presentation/session'
import { ThemeToggle } from '../presentation/theme'

interface NavItem {
  to: string
  label: string
  capability: Capability
}

const NAV_ITEMS: NavItem[] = [
  { to: '/vault', label: 'Vault', capability: 'vault.browse' },
  { to: '/search', label: 'Search', capability: 'vault.search' },
  { to: '/shared', label: 'Shared with me', capability: 'vault.shared' },
  { to: '/folders', label: 'Folders', capability: 'folders.manage' },
  { to: '/users', label: 'Users', capability: 'users.manage' },
  { to: '/audit', label: 'Audit log', capability: 'audit.read' },
  { to: '/alerts', label: 'Alerts', capability: 'alerts.read' },
  { to: '/profile', label: 'Profile', capability: 'profile.read' },
]

export function AppShell() {
  const session = useSession()
  const signOut = useSignOut()
  const navigate = useNavigate()
  const profile = session.profile
  const displayName = profile
    ? profile.display_name?.trim()
      ? profile.display_name
      : profile.username
    : null

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="flex items-center justify-between border-b border-outline-variant px-gutter-lg py-gutter-sm">
        <div className="flex items-center gap-gutter-md">
          <span className="font-headline text-headline-sm text-on-surface">AegisOS Vault</span>
          {profile && (
            <div className="flex items-center gap-gutter-sm">
              <span className="text-body-sm text-on-surface-variant">{displayName}</span>
              <Badge tone="neutral">{profile.role}</Badge>
              {profile.role === 'user' && (
                <Badge tone="neutral">{classificationFor(profile.clearance).label}</Badge>
              )}
            </div>
          )}
        </div>
        <div className="flex items-center gap-gutter-sm">
          <ThemeToggle />
          <AlertsBell />
          {profile && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button tone="secondary" size="sm" aria-label={displayName ?? undefined}>
                  {displayName}
                  <ChevronDown className="h-3.5 w-3.5" aria-hidden />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={() => navigate('/profile')}>
                  {strings['shell.profile']}
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => void signOut()}>
                  {strings['shell.logout']}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </header>
      <div className="flex flex-1">
        <nav
          aria-label={strings['shell.navLabel']}
          className="w-48 border-r border-outline-variant p-gutter-sm"
        >
          <ul className="flex flex-col gap-1">
            {NAV_ITEMS.filter((item) => profile && can(profile.role, item.capability)).map(
              (item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    className={({ isActive }) =>
                      cn(
                        'block rounded-sm px-gutter-sm py-gutter-xs text-body-sm text-on-surface-variant hover:bg-surface-container',
                        isActive && 'bg-surface-container-high text-on-surface',
                      )
                    }
                  >
                    {item.label}
                  </NavLink>
                </li>
              ),
            )}
          </ul>
        </nav>
        <main className="flex-1 p-gutter-lg">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

export function PlaceholderPage() {
  const location = useLocation()
  return (
    <Card className="flex max-w-lg flex-col gap-gutter-sm p-gutter-lg">
      <h1 className="font-headline text-headline-md text-on-surface">{location.pathname}</h1>
      <p className="text-body-md text-on-surface-variant">{strings['shell.placeholder']}</p>
    </Card>
  )
}
