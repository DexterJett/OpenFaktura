import { statusTone, type StatusTone } from '@shared/ui/statusTone'

const TONE_CLASS: Record<StatusTone, string> = {
  slate: 'bg-slate/12 text-slate',
  amber: 'bg-amber/14 text-amber',
  emerald: 'bg-emerald/14 text-emerald',
  rose: 'bg-rose/14 text-rose',
  teal: 'bg-accent/12 text-accent'
}

const DOT_CLASS: Record<StatusTone, string> = {
  slate: 'bg-slate',
  amber: 'bg-amber',
  emerald: 'bg-emerald',
  rose: 'bg-rose',
  teal: 'bg-accent'
}

export function StatusBadge({ status, label }: { status: string; label: string }) {
  const tone = statusTone(status)
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium tracking-wide ${TONE_CLASS[tone]}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${DOT_CLASS[tone]}`} />
      {label}
    </span>
  )
}
