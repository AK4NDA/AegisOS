import { cva, type VariantProps } from 'class-variance-authority'
import type { HTMLAttributes } from 'react'
import { cn } from '../../lib/utils'

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-sm font-label uppercase tracking-wide border',
  {
    variants: {
      size: {
        sm: 'px-1.5 py-px text-[10px]',
        md: 'px-gutter-sm py-px text-label-sm',
      },
      tone: {
        neutral: 'bg-surface-container-high text-on-surface-variant border-outline-variant',
        success: 'bg-success-container text-on-success-container border-success/40',
        warning: 'bg-warning-container text-on-warning-container border-warning/40',
        error: 'bg-error-container text-on-error-container border-error/40',
      },
    },
    defaultVariants: { size: 'md', tone: 'neutral' },
  },
)

export interface BadgeProps
  extends HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

export function Badge({ className, size, tone, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ size, tone }), className)} {...props} />
}

export { badgeVariants }
