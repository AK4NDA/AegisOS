import { cva, type VariantProps } from 'class-variance-authority'
import type { HTMLAttributes } from 'react'
import { classificationFor } from '../../lib/classification'
import { cn } from '../../lib/utils'

const stampVariants = cva(
  'inline-flex items-center gap-1 rounded-md border-2 font-mono uppercase bg-surface-container',
  {
    variants: {
      size: {
        sm: 'px-1.5 py-px text-[10px]',
        md: 'px-gutter-sm py-0.5 text-mono-sm',
      },
    },
    defaultVariants: { size: 'md' },
  },
)

export interface ClassificationStampProps
  extends Omit<HTMLAttributes<HTMLSpanElement>, 'children'>, VariantProps<typeof stampVariants> {
  /** Numeric clearance 1 to 5. Out of range values fall back to level 1. */
  level: number
}

/**
 * The signature clearance stamp. Level drives color through the single
 * classification module; the label always renders as text, never color alone.
 */
export function ClassificationStamp({
  level,
  size,
  className,
  ...props
}: ClassificationStampProps) {
  const info = classificationFor(level)
  return (
    <span className={cn(stampVariants({ size }), info.classes, className)} {...props}>
      {info.label}
    </span>
  )
}

export { stampVariants }
