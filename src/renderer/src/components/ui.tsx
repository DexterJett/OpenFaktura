import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react'

export function PageHeader({
  title,
  subtitle,
  actions
}: {
  title: string
  subtitle?: string
  actions?: ReactNode
}) {
  return (
    <div className="mb-6 flex items-start justify-between gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-ink">{title}</h1>
        {subtitle ? <p className="mt-1 max-w-2xl text-sm text-muted">{subtitle}</p> : null}
      </div>
      {actions ? <div className="flex shrink-0 gap-2">{actions}</div> : null}
    </div>
  )
}

export function Card({
  children,
  className = '',
  hover = false
}: {
  children: ReactNode
  className?: string
  hover?: boolean
}) {
  return (
    <section
      className={`rounded-2xl border border-line bg-panel p-5 shadow-card ${
        hover ? 'transition duration-200 hover:-translate-y-0.5 hover:border-accent/40 hover:shadow-md' : ''
      } ${className}`}
    >
      {children}
    </section>
  )
}

export function Button({
  variant = 'primary',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'danger' | 'ghost' }) {
  const styles = {
    primary: 'bg-accent-fill text-white hover:bg-accent-fill-hover',
    secondary: 'border border-line bg-control text-ink hover:bg-paper',
    danger: 'bg-warn-fill text-white hover:opacity-90',
    ghost: 'text-muted hover:bg-paper hover:text-ink'
  }[variant]

  return (
    <button
      className={`inline-flex items-center justify-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition duration-150 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100 ${styles} ${className}`}
      {...props}
    />
  )
}

export function Field({
  label,
  children
}: {
  label: string
  children: ReactNode
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-muted">{label}</span>
      {children}
    </label>
  )
}

const controlClass =
  'w-full rounded-xl border border-line bg-control px-3 py-2 text-sm text-ink outline-none ring-accent/30 transition focus:ring-2'

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={controlClass} {...props} />
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={controlClass} {...props} />
}

export function Textarea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={`${controlClass} min-h-24 resize-y`} {...props} />
}

export function Banner({ tone, children }: { tone: 'error' | 'success' | 'info'; children: ReactNode }) {
  const styles = {
    error: 'border-warn/30 bg-warn/10 text-warn',
    success: 'border-accent/30 bg-accent/10 text-accent-dark',
    info: 'border-line bg-paper text-muted'
  }[tone]
  return <div className={`mb-4 rounded-xl border px-3 py-2 text-sm ${styles}`}>{children}</div>
}

export function EmptyState({
  title,
  text,
  icon,
  action
}: {
  title: string
  text: string
  icon?: ReactNode
  action?: ReactNode
}) {
  return (
    <div className="rounded-2xl border border-dashed border-line px-6 py-12 text-center">
      {icon ? (
        <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-accent/10 text-accent">
          {icon}
        </div>
      ) : null}
      <p className="font-medium text-ink">{title}</p>
      <p className="mt-1 text-sm text-muted">{text}</p>
      {action ? <div className="mt-4 flex justify-center">{action}</div> : null}
    </div>
  )
}

export function ListRow({
  selected,
  onClick,
  children
}: {
  selected?: boolean
  onClick?: () => void
  children: ReactNode
}) {
  const className = `w-full rounded-xl border px-3 py-3 text-left transition duration-150 ${
    selected ? 'border-accent bg-accent/8 shadow-sm' : 'border-line bg-control hover:border-accent/30 hover:bg-paper'
  }`

  if (onClick) {
    return (
      <button type="button" className={className} onClick={onClick}>
        {children}
      </button>
    )
  }

  return <div className={className}>{children}</div>
}

export function IconBadge({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-accent/10 text-accent">
      {children}
    </span>
  )
}
