import * as DialogPrimitive from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import { cva, type VariantProps } from 'class-variance-authority'
import type { ComponentProps, ReactNode } from 'react'
import { cn } from '../../lib/utils'
import { strings } from '../../strings'
import { IconButton } from './icon-button'

export const Drawer = DialogPrimitive.Root
export const DrawerTrigger = DialogPrimitive.Trigger
export const DrawerClose = DialogPrimitive.Close

const drawerVariants = cva(
  'fixed top-0 z-50 flex h-full w-96 max-w-[calc(100vw-2rem)] flex-col border-outline-variant bg-surface-container-high text-on-surface shadow-lg',
  {
    variants: {
      side: {
        right:
          'right-0 border-l data-[state=open]:animate-drawer-in-right data-[state=closed]:animate-drawer-out-right',
        left: 'left-0 border-r data-[state=open]:animate-drawer-in-left data-[state=closed]:animate-drawer-out-left',
      },
    },
    defaultVariants: { side: 'right' },
  },
)

export interface DrawerContentProps
  extends ComponentProps<typeof DialogPrimitive.Content>, VariantProps<typeof drawerVariants> {
  title: string
  description?: string
}

export function DrawerContent({
  className,
  side,
  title,
  description,
  children,
  ...props
}: DrawerContentProps) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="fixed inset-0 z-40 bg-scrim/70 animate-fade-in" />
      <DialogPrimitive.Content className={cn(drawerVariants({ side }), className)} {...props}>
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
        <div className="flex-1 overflow-y-auto px-gutter-lg py-gutter-md">{children}</div>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  )
}

export function DrawerBody({ className, ...props }: ComponentProps<'div'>) {
  return <div className={cn('flex flex-col gap-gutter-md', className)} {...props} />
}

export function DrawerFooter({ className, ...props }: ComponentProps<'div'>) {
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
