export type StatusTone = 'slate' | 'amber' | 'emerald' | 'rose' | 'teal'

const TONE_BY_STATUS: Record<string, StatusTone> = {
  draft: 'slate',
  open: 'amber',
  paid: 'emerald',
  overdue: 'rose',
  canceled: 'slate',
  sent: 'amber',
  accepted: 'emerald',
  rejected: 'rose',
  expired: 'slate',
  in_progress: 'amber',
  completed: 'emerald',
  invoiced: 'teal',
  unbilled: 'amber',
  billed: 'emerald',
  signed: 'emerald',
  active: 'emerald',
  paused: 'slate'
}

export function statusTone(status: string): StatusTone {
  return TONE_BY_STATUS[status] ?? 'slate'
}
