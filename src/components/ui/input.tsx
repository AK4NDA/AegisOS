import { cva, type VariantProps } from 'class-variance-authority'
import type { InputHTMLAttributes } from 'react'
import { cn } from '../../lib/utils'

const inputVariants = cva(
  'w-full rounded-sm bg-surface-container text-on-surface font-body border border-outline-variant placeholder:text-outline transition-colors duration-100 ease-state hover:border-outline focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none disabled:opacity-50 disabled:pointer-events-none aria-invalid:border-error',
  {
    variants: {
      size: {
        sm: 'px-gutter-sm py-1 text-body-sm',
        md: 'px-gutter-md py-gutter-sm text-body-md',
      },
    },
    defaultVariants: { size: 'md' },
  },
)

export interface InputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size'>, VariantProps<typeof inputVariants> {}

export function Input({ className, size, ...props }: InputProps) {
  return <input className={cn(inputVariants({ size }), className)} {...props} />
}

export { inputVariants }
