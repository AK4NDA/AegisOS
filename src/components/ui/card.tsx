import type { HTMLAttributes } from 'react'
import { cn } from '../../lib/utils'

export interface CardProps extends HTMLAttributes<HTMLDivElement> {}

export function Card({ className, ...props }: CardProps) {
  return (
    <div
      className={cn(
        'rounded-md border border-outline-variant bg-surface-container text-on-surface',
        className,
      )}
      {...props}
    />
  )
}
