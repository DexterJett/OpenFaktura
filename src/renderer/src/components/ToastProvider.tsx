import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react'
import { CheckCircle2, Info, X, XCircle } from 'lucide-react'
import {
  TOAST_DURATION_MS,
  createToastId,
  dismissToast,
  enqueueToast,
  type ToastRecord,
  type ToastTone
} from '@shared/ui/toastQueue'

interface ToastContextValue {
  push: (tone: ToastTone, message: string) => void
  success: (message: string) => void
  error: (message: string) => void
  info: (message: string) => void
}

const ToastContext = createContext<ToastContextValue | null>(null)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastRecord[]>([])
  const timers = useRef(new Map<string, number>())

  const remove = useCallback((id: string) => {
    const timer = timers.current.get(id)
    if (timer) {
      window.clearTimeout(timer)
      timers.current.delete(id)
    }
    setToasts((current) => dismissToast(current, id))
  }, [])

  const push = useCallback(
    (tone: ToastTone, message: string) => {
      const trimmed = message.trim()
      if (!trimmed) {
        return
      }
      const toast: ToastRecord = { id: createToastId(), tone, message: trimmed }
      setToasts((current) => enqueueToast(current, toast))
      const timer = window.setTimeout(() => remove(toast.id), TOAST_DURATION_MS)
      timers.current.set(toast.id, timer)
    },
    [remove]
  )

  const value = useMemo<ToastContextValue>(
    () => ({
      push,
      success: (message) => push('success', message),
      error: (message) => push('error', message),
      info: (message) => push('info', message)
    }),
    [push]
  )

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed right-5 bottom-5 z-50 flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-2">
        {toasts.map((toast) => (
          <ToastCard key={toast.id} toast={toast} onClose={() => remove(toast.id)} />
        ))}
      </div>
    </ToastContext.Provider>
  )
}

function ToastCard({ toast, onClose }: { toast: ToastRecord; onClose: () => void }) {
  const Icon = toast.tone === 'success' ? CheckCircle2 : toast.tone === 'error' ? XCircle : Info
  const accent =
    toast.tone === 'success' ? 'bg-success' : toast.tone === 'error' ? 'bg-rose' : 'bg-accent'

  return (
    <div className="toast-enter pointer-events-auto flex overflow-hidden rounded-2xl border border-line bg-panel shadow-lg">
      <span className={`w-1.5 shrink-0 ${accent}`} />
      <div className="flex min-w-0 flex-1 items-start gap-3 px-3 py-3">
        <Icon className="mt-0.5 h-4 w-4 shrink-0 text-ink" strokeWidth={1.8} />
        <p className="min-w-0 flex-1 text-sm text-ink">{toast.message}</p>
        <button
          type="button"
          className="rounded-lg p-1 text-muted transition hover:bg-paper hover:text-ink"
          onClick={onClose}
          aria-label="Hinweis schliessen"
        >
          <X className="h-4 w-4" strokeWidth={1.8} />
        </button>
      </div>
    </div>
  )
}

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext)
  if (!context) {
    throw new Error('ToastProvider fehlt.')
  }
  return context
}
