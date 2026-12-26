import { useEffect, useRef, useState } from 'react'
import { shouldAnimate } from '@shared/ui/effects'
import { prefersReducedMotion, readEffectsEnabled } from '../lib/preferences'

export function AnimatedNumber({
  value,
  format = (next) => String(Math.round(next)),
  duration = 520
}: {
  value: number
  format?: (value: number) => string
  duration?: number
}) {
  const [display, setDisplay] = useState(value)
  const previous = useRef(value)

  useEffect(() => {
    const from = previous.current
    previous.current = value
    if (!shouldAnimate(readEffectsEnabled(), prefersReducedMotion()) || from === value) {
      setDisplay(value)
      return
    }

    let frame = 0
    const started = performance.now()
    const tick = (now: number): void => {
      const progress = Math.min(1, (now - started) / duration)
      const eased = 1 - (1 - progress) ** 3
      setDisplay(from + (value - from) * eased)
      if (progress < 1) {
        frame = window.requestAnimationFrame(tick)
      }
    }
    frame = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(frame)
  }, [duration, value])

  return <span>{format(display)}</span>
}
