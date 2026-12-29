import type { ReactNode } from 'react'
import { cn } from '../../lib/utils'

export interface EmptyStateProps {
  icon?: ReactNode
  title: string
  description?: string
  action?: ReactNode
  className?: string
}

export function EmptyState({ icon, title, description, action, className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center gap-gutter-md rounded-md border border-dashed border-outline-variant bg-surface-container-low px-gutter-xl py-section text-center',
        className,
      )}
    >
      {icon && (
        <div className="text-on-surface-variant" aria-hidden="true">
          {icon}
        </div>
      )}
      <div className="flex flex-col gap-1">
        <p className="font-headline text-title-lg text-on-surface">{title}</p>
        {description && (
          <p className="max-w-md text-body-md text-on-surface-variant">{description}</p>
        )}
      </div>
      {action}
    </div>
  )
}
