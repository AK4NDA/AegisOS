import { cva, type VariantProps } from 'class-variance-authority'
import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { cn } from '../../lib/utils'

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-gutter-xs rounded-sm font-label text-label-lg border transition-colors duration-100 ease-state cursor-pointer select-none disabled:opacity-50 disabled:pointer-events-none',
  {
    variants: {
      size: {
        sm: 'px-gutter-sm py-1',
        md: 'px-gutter-md py-gutter-sm',
        lg: 'px-gutter-lg py-gutter-sm',
      },
      tone: {
        primary:
          'bg-primary-container text-on-primary-container border-primary/50 hover:bg-primary hover:text-on-primary',
        secondary:
          'bg-surface-container-high text-on-surface border-outline-variant hover:bg-surface-container-highest',
        ghost:
          'bg-transparent text-on-surface-variant border-transparent hover:bg-surface-container hover:text-on-surface',
        destructive:
          'bg-tertiary-container text-on-tertiary-container border-tertiary/50 hover:bg-tertiary hover:text-on-tertiary',
      },
    },
    defaultVariants: { size: 'md', tone: 'primary' },
  },
)

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  children?: ReactNode
}

export function Button({ className, size, tone, type = 'button', ...props }: ButtonProps) {
  return <button type={type} className={cn(buttonVariants({ size, tone }), className)} {...props} />
}

export { buttonVariants }
