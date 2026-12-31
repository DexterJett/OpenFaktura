import { useEffect, useRef, useState } from 'react'
import {
  decimalHoursToHoursMinutes,
  hoursMinutesToDecimalHours,
  isHourUnit
} from '@shared/domain/quantity'
import { Input } from './ui'
import { useI18n } from '../i18n/I18nProvider'

const compactControlClass =
  'w-full min-w-0 rounded-xl border border-line bg-control px-2 py-2 text-center text-sm text-ink outline-none ring-accent/30 focus:ring-2'

export function QuantityInput({
  quantity,
  unit,
  disabled,
  decimalStep = '0.01',
  onChange
}: {
  quantity: number
  unit: string
  disabled?: boolean
  decimalStep?: string
  onChange: (quantity: number) => void
}) {
  if (isHourUnit(unit)) {
    return <DurationInput quantity={quantity} disabled={disabled} onChange={onChange} />
  }

  return (
    <Input
      disabled={disabled}
      type="number"
      step={decimalStep}
      value={Number.isFinite(quantity) ? quantity : 0}
      onChange={(event) => onChange(Number(event.target.value))}
    />
  )
}

function DurationInput({
  quantity,
  disabled,
  onChange
}: {
  quantity: number
  disabled?: boolean
  onChange: (quantity: number) => void
}) {
  const { t } = useI18n()
  const parsed = decimalHoursToHoursMinutes(quantity)
  const [hoursText, setHoursText] = useState(String(parsed.hours))
  const [minutesText, setMinutesText] = useState(String(parsed.minutes).padStart(2, '0'))
  const hoursFocused = useRef(false)
  const minutesFocused = useRef(false)

  useEffect(() => {
    if (hoursFocused.current || minutesFocused.current) {
      return
    }
    const next = decimalHoursToHoursMinutes(quantity)
    setHoursText(String(next.hours))
    setMinutesText(String(next.minutes).padStart(2, '0'))
  }, [quantity])

  function emit(hoursRaw: string, minutesRaw: string): void {
    const hours = parseWholeNumber(hoursRaw)
    const minutes = parseWholeNumber(minutesRaw)
    onChange(hoursMinutesToDecimalHours(hours, minutes))
  }

  function commitNormalized(hoursRaw: string, minutesRaw: string): void {
    const hours = parseWholeNumber(hoursRaw)
    const minutes = parseWholeNumber(minutesRaw)
    const carriedHours = hours + Math.floor(minutes / 60)
    const carriedMinutes = minutes % 60
    setHoursText(String(carriedHours))
    setMinutesText(String(carriedMinutes).padStart(2, '0'))
    onChange(hoursMinutesToDecimalHours(carriedHours, carriedMinutes))
  }

  return (
    <div className="flex items-center gap-1">
      <input
        aria-label={t('common.hours')}
        className={compactControlClass}
        disabled={disabled}
        inputMode="numeric"
        placeholder={t('common.hoursShort')}
        value={hoursText}
        onFocus={() => {
          hoursFocused.current = true
        }}
        onBlur={() => {
          hoursFocused.current = false
          commitNormalized(hoursText, minutesText)
        }}
        onChange={(event) => {
          const next = sanitizeWholeNumberInput(event.target.value)
          setHoursText(next)
          emit(next, minutesText)
        }}
      />
      <span className="shrink-0 text-sm font-medium text-muted">:</span>
      <input
        aria-label={t('common.minutes')}
        className={compactControlClass}
        disabled={disabled}
        inputMode="numeric"
        placeholder={t('common.minutesShort')}
        value={minutesText}
        onFocus={() => {
          minutesFocused.current = true
        }}
        onBlur={() => {
          minutesFocused.current = false
          commitNormalized(hoursText, minutesText)
        }}
        onChange={(event) => {
          const next = sanitizeWholeNumberInput(event.target.value)
          setMinutesText(next)
          emit(hoursText, next)
        }}
      />
    </div>
  )
}

function sanitizeWholeNumberInput(raw: string): string {
  return raw.replace(/[^\d]/g, '')
}

function parseWholeNumber(raw: string): number {
  if (!raw.trim()) {
    return 0
  }
  const parsed = Number(raw)
  if (!Number.isFinite(parsed) || parsed < 0) {
    return 0
  }
  return Math.floor(parsed)
}
