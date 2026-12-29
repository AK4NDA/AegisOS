import { useId, type ReactNode } from 'react'
import { cn } from '../../lib/utils'
import { strings } from '../../strings'

export interface FormFieldProps {
  label: string
  htmlFor?: string
  hint?: string
  error?: string
  required?: boolean
  children: ReactNode
  className?: string
}

/** Label, control, hint and error wiring for one form field. */
export function FormField({
  label,
  htmlFor,
  hint,
  error,
  required,
  children,
  className,
}: FormFieldProps) {
  const autoId = useId()
  const id = htmlFor ?? autoId
  const hintId = `${id}-hint`
  const errorId = `${id}-error`

  return (
    <div className={cn('flex flex-col gap-1', className)}>
      <label htmlFor={id} className="font-label text-label-md text-on-surface">
        {label}
        {required && (
          <span className="text-error" aria-hidden="true">
            {' '}
            *
          </span>
        )}
        {required && <span className="sr-only"> ({strings['input.required']})</span>}
      </label>
      {children}
      {hint && !error && (
        <p id={hintId} className="text-body-sm text-on-surface-variant">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className="text-body-sm text-error">
          {error}
        </p>
      )}
    </div>
  )
}
