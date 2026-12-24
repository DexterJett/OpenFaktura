import { describe, expect, it } from 'vitest'
import { allocateNumber, formatNumberRange, incrementNumberRange } from '../src/shared/domain/numberRange'

describe('number ranges', () => {
  it('formats prefixes, years and padded sequences', () => {
    const date = new Date('2026-03-15T10:00:00Z')
    expect(
      formatNumberRange({ prefix: 'RE-', pattern: '{prefix}{year}-{number}', nextNumber: 7, padding: 4 }, date)
    ).toBe('RE-2026-0007')
    expect(
      formatNumberRange({ prefix: 'K-', pattern: '{prefix}{number:3}', nextNumber: 12, padding: 4 }, date)
    ).toBe('K-012')
  })

  it('allocates the current value and increments the range', () => {
    const allocated = allocateNumber(
      { prefix: 'AN-', pattern: '{prefix}{yy}-{number}', nextNumber: 3, padding: 4 },
      new Date('2026-01-01T00:00:00Z')
    )
    expect(allocated.value).toBe('AN-26-0003')
    expect(allocated.nextRange.nextNumber).toBe(4)
    expect(incrementNumberRange(allocated.nextRange).nextNumber).toBe(5)
  })
})
