import { cva, type VariantProps } from 'class-variance-authority'
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { cn } from '../../lib/utils'
import { subscribeToasts } from './toast-bus'

const toastVariants = cva(
  'flex w-full items-start gap-gutter-sm rounded-md border px-gutter-md py-gutter-sm shadow-lg',
  {
    variants: {
      tone: {
        info: 'border-outline-variant bg-surface-container-high text-on-surface',
        success: 'border-success/40 bg-success-container text-on-success-container',
        warning: 'border-warning/40 bg-warning-container text-on-warning-container',
        error: 'border-error/40 bg-error-container text-on-error-container',
      },
    },
    defaultVariants: { tone: 'info' },
  },
)

export interface ToastInput {
  title: string
  description?: string
  tone?: VariantProps<typeof toastVariants>['tone']
}

interface ToastItem extends ToastInput {
  id: number
}

interface ToastContextValue {
  toast: (input: ToastInput) => void
}

const ToastContext = createContext<ToastContextValue | null>(null)

export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>')
  return ctx
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])
  const [nextId, setNextId] = useState(0)

  const toast = useCallback(
    (input: ToastInput) => {
      const id = nextId
      setNextId((n) => n + 1)
      setItems((prev) => [...prev, { ...input, id }])
      window.setTimeout(() => {
        setItems((prev) => prev.filter((t) => t.id !== id))
      }, 5000)
    },
    [nextId],
  )

  const value = useMemo(() => ({ toast }), [toast])

  useEffect(() => subscribeToasts(toast), [toast])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed bottom-gutter-lg right-gutter-lg z-[60] flex w-80 flex-col gap-gutter-sm"
      >
        {items.map((item) => (
          <div
            key={item.id}
            role={item.tone === 'error' ? 'alert' : 'status'}
            className={cn(toastVariants({ tone: item.tone }))}
          >
            <div className="flex flex-1 flex-col gap-0.5">
              <p className="font-label text-label-lg">{item.title}</p>
              {item.description && <p className="text-body-sm opacity-90">{item.description}</p>}
            </div>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export { toastVariants }
