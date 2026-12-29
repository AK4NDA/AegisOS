import * as DialogPrimitive from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import type { ComponentProps, ReactNode } from 'react'
import { cn } from '../../lib/utils'
import { strings } from '../../strings'
import { IconButton } from './icon-button'

export const Modal = DialogPrimitive.Root
export const ModalTrigger = DialogPrimitive.Trigger
export const ModalClose = DialogPrimitive.Close

const sizes = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-2xl',
} as const

export interface ModalContentProps extends ComponentProps<typeof DialogPrimitive.Content> {
  size?: keyof typeof sizes
  /** Accessible dialog title; rendered visibly in the header. */
  title: string
  description?: string
}

export function ModalContent({
  className,
  size = 'md',
  title,
  description,
  children,
  ...props
}: ModalContentProps) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="fixed inset-0 z-40 bg-scrim/70 animate-fade-in" />
      <DialogPrimitive.Content
        className={cn(
          'fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 rounded-md border border-outline-variant bg-surface-container-high text-on-surface shadow-lg',
          'max-h-[85vh] overflow-y-auto p-0',
          'data-[state=open]:animate-modal-in',
          'data-[state=closed]:animate-modal-out',
          sizes[size],
          className,
        )}
        {...props}
      >
        <div className="flex items-start justify-between gap-gutter-md border-b border-outline-variant px-gutter-lg py-gutter-md">
          <div className="flex flex-col gap-0.5">
            <DialogPrimitive.Title className="font-headline text-title-lg">
              {title}
            </DialogPrimitive.Title>
            {description && (
              <DialogPrimitive.Description className="text-body-sm text-on-surface-variant">
                {description}
              </DialogPrimitive.Description>
            )}
          </div>
          <DialogPrimitive.Close asChild>
            <IconButton aria-label={strings['common.close']} size="sm" tone="ghost">
              <X className="h-4 w-4" aria-hidden="true" />
            </IconButton>
          </DialogPrimitive.Close>
        </div>
        <div className="px-gutter-lg py-gutter-md">{children}</div>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  )
}

export function ModalBody({ className, ...props }: ComponentProps<'div'>) {
  return <div className={cn('flex flex-col gap-gutter-md', className)} {...props} />
}

export function ModalFooter({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      className={cn(
        'flex items-center justify-end gap-gutter-sm border-t border-outline-variant px-gutter-lg py-gutter-md',
        className,
      )}
      {...props}
    />
  )
}

export type { ReactNode }
