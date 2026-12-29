import { AlertTriangle } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '../../lib/utils'
import { strings } from '../../strings'

export interface ErrorBannerProps {
  title?: string
  description?: string
  action?: ReactNode
  className?: string
}

export function ErrorBanner({
  title = strings['errorBanner.title'],
  description = strings['errorBanner.description'],
  action,
  className,
}: ErrorBannerProps) {
  return (
    <div
      role="alert"
      className={cn(
        'flex items-start gap-gutter-sm rounded-md border border-error/40 bg-error-container px-gutter-md py-gutter-sm text-on-error-container',
        className,
      )}
    >
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div className="flex flex-1 flex-col gap-0.5">
        <p className="font-label text-label-lg">{title}</p>
        {description && <p className="text-body-sm">{description}</p>}
      </div>
      {action}
    </div>
  )
}
