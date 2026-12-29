import { cva, type VariantProps } from 'class-variance-authority'
import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { cn } from '../../lib/utils'

const iconButtonVariants = cva(
  'inline-flex items-center justify-center rounded-sm border transition-colors duration-100 ease-state cursor-pointer select-none disabled:opacity-50 disabled:pointer-events-none',
  {
    variants: {
      size: {
        sm: 'h-7 w-7',
        md: 'h-9 w-9',
      },
      tone: {
        primary:
          'bg-primary-container text-on-primary-container border-primary/50 hover:bg-primary hover:text-on-primary',
        secondary:
          'bg-surface-container-high text-on-surface border-outline-variant hover:bg-surface-container-highest',
        ghost:
          'bg-transparent text-on-surface-variant border-transparent hover:bg-surface-container hover:text-on-surface',
      },
    },
    defaultVariants: { size: 'md', tone: 'secondary' },
  },
)

export interface IconButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof iconButtonVariants> {
  /** Required: the accessible name for an icon only control. */
  'aria-label': string
  children: ReactNode
}

export function IconButton({ className, size, tone, type = 'button', ...props }: IconButtonProps) {
  return (
    <button type={type} className={cn(iconButtonVariants({ size, tone }), className)} {...props} />
  )
}

export { iconButtonVariants }
