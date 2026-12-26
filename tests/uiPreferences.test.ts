import { describe, expect, it } from 'vitest'
import { parseEffectsEnabled, serializeEffectsEnabled, shouldAnimate } from '../src/shared/ui/effects'
import { statusTone } from '../src/shared/ui/statusTone'
import { nextThemeMode, parseThemeMode, resolveInitialTheme, themeLabel } from '../src/shared/ui/theme'
import { createToastId, dismissToast, enqueueToast, type ToastRecord } from '../src/shared/ui/toastQueue'

describe('theme preferences', () => {
  it('parses stored light and dark values', () => {
    expect(parseThemeMode('light')).toBe('light')
    expect(parseThemeMode('dark')).toBe('dark')
    expect(parseThemeMode('system')).toBeNull()
    expect(parseThemeMode(null)).toBeNull()
  })

  it('respects stored preference over system preference', () => {
    expect(resolveInitialTheme('light', true)).toBe('light')
    expect(resolveInitialTheme('dark', false)).toBe('dark')
  })

  it('falls back to the system preference on first load', () => {
    expect(resolveInitialTheme(null, true)).toBe('dark')
    expect(resolveInitialTheme(undefined, false)).toBe('light')
  })

  it('toggles between light and dark', () => {
    expect(nextThemeMode('light')).toBe('dark')
    expect(nextThemeMode('dark')).toBe('light')
    expect(themeLabel('light')).toBe('Hell')
    expect(themeLabel('dark')).toBe('Dunkel')
  })
})

describe('effects preferences', () => {
  it('keeps effects enabled by default', () => {
    expect(parseEffectsEnabled(null)).toBe(true)
    expect(parseEffectsEnabled('1')).toBe(true)
    expect(serializeEffectsEnabled(true)).toBe('1')
  })

  it('disables effects for explicit off values', () => {
    expect(parseEffectsEnabled('0')).toBe(false)
    expect(parseEffectsEnabled('false')).toBe(false)
    expect(parseEffectsEnabled('off')).toBe(false)
    expect(serializeEffectsEnabled(false)).toBe('0')
  })

  it('skips animation when effects are off or reduced motion is requested', () => {
    expect(shouldAnimate(true, false)).toBe(true)
    expect(shouldAnimate(false, false)).toBe(false)
    expect(shouldAnimate(true, true)).toBe(false)
  })
})

describe('toast queue', () => {
  const toast = (id: string): ToastRecord => ({ id, tone: 'success', message: id })

  it('appends toasts and keeps the newest entries', () => {
    const queue = enqueueToast(enqueueToast([], toast('a')), toast('b'))
    expect(queue.map((item) => item.id)).toEqual(['a', 'b'])
    const limited = ['a', 'b', 'c', 'd'].reduce((current, id) => enqueueToast(current, toast(id), 3), [] as ToastRecord[])
    expect(limited.map((item) => item.id)).toEqual(['b', 'c', 'd'])
  })

  it('replaces a toast with the same id and can dismiss entries', () => {
    const queue = enqueueToast([toast('a')], { id: 'a', tone: 'info', message: 'neu' })
    expect(queue).toHaveLength(1)
    expect(queue[0]?.message).toBe('neu')
    expect(dismissToast(queue, 'a')).toEqual([])
  })

  it('creates unique toast ids', () => {
    expect(createToastId(10, 0.5)).toBe('toast-10-500000')
  })
})

describe('status tones', () => {
  it('maps invoice and quote statuses to semantic colors', () => {
    expect(statusTone('draft')).toBe('slate')
    expect(statusTone('open')).toBe('amber')
    expect(statusTone('paid')).toBe('emerald')
    expect(statusTone('accepted')).toBe('emerald')
    expect(statusTone('overdue')).toBe('rose')
    expect(statusTone('in_progress')).toBe('amber')
    expect(statusTone('unknown')).toBe('slate')
  })
})
