export type ToastTone = 'success' | 'error' | 'info'

export interface ToastAction {
  label: string
  to: string
  invoiceId?: number
}

export interface ToastRecord {
  id: string
  tone: ToastTone
  message: string
  action?: ToastAction
  durationMs?: number
}

export const MAX_TOASTS = 4
export const TOAST_DURATION_MS = 3800

export function enqueueToast(queue: ToastRecord[], toast: ToastRecord, max = MAX_TOASTS): ToastRecord[] {
  const withoutDuplicate = queue.filter((item) => item.id !== toast.id)
  return [...withoutDuplicate, toast].slice(-max)
}

export function dismissToast(queue: ToastRecord[], id: string): ToastRecord[] {
  return queue.filter((item) => item.id !== id)
}

export function createToastId(now = Date.now(), random = Math.random()): string {
  return `toast-${now}-${Math.floor(random * 1_000_000)}`
}
