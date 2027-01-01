import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest'
import { emptyProgress } from './progress'
import { serie } from './serie'
import type { Progress } from './types'

beforeEach(() => { vi.stubEnv('TZ', 'Europe/Berlin') })
afterEach(() => { vi.unstubAllEnvs() })

const lektion = (zeit: string) => ({ completed: false, last_accessed: zeit, updatedAt: zeit })
const einheit = (day: string) => ({ day, lesson_id: null, exercise_id: null, cards_count: 1, completedAt: `${day}T10:00:00.000Z` })
const mit = (mehr: Partial<Progress>): Progress => ({ ...emptyProgress(), ...mehr })
const tage = (...days: string[]) => mit({ units: Object.fromEntries(days.map(d => [d, einheit(d)])) })

describe('serie', () => {
  it('ist ohne Einträge 0', () => {
    expect(serie(emptyProgress(), '2027-01-01')).toBe(0)
  })
  it('zählt ab heute rückwärts bis zur ersten Lücke', () => {
    expect(serie(tage('2027-01-10', '2027-01-09', '2027-01-07'), '2027-01-10')).toBe(2)
  })
  it('beginnt gestern, wenn heute noch nichts war', () => {
    expect(serie(tage('2027-01-09', '2027-01-08'), '2027-01-10')).toBe(2)
  })
  it('ist 0, wenn auch gestern fehlt', () => {
    expect(serie(tage('2027-01-08'), '2027-01-10')).toBe(0)
  })
  it('nimmt Lektionen, bestandene Übungen und Einheiten, je Tag einmal', () => {
    const p = mit({
      lessons: { a: lektion('2027-01-10T08:00:00.000Z'), b: lektion('2027-01-10T09:00:00.000Z') },
      exercises: {
        u: { passed: true, marked: false, updatedAt: '2027-01-09T08:00:00.000Z' },
        v: { passed: false, marked: true, updatedAt: '2027-01-07T08:00:00.000Z' },
      },
      units: { x: einheit('2027-01-08') },
    })
    expect(serie(p, '2027-01-10')).toBe(3)
  })
  it('rechnet Zeitpunkte in den lokalen Tag um', () => {
    // 23:30 UTC ist in Berlin schon der nächste Tag.
    const p = mit({ lessons: { a: lektion('2027-01-09T23:30:00.000Z') } })
    expect(serie(p, '2027-01-11')).toBe(1)
    expect(serie(p, '2027-01-12')).toBe(0)
  })
  it('läuft über Monats- und Jahreswechsel', () => {
    expect(serie(tage('2027-03-01', '2027-02-28', '2027-02-27'), '2027-03-01')).toBe(3)
    expect(serie(tage('2027-01-01', '2026-12-31', '2026-12-30'), '2027-01-01')).toBe(3)
  })
  it('läuft über die Sommerzeitwechsel', () => {
    expect(serie(tage('2027-03-29', '2027-03-28', '2027-03-27'), '2027-03-29')).toBe(3)
    expect(serie(tage('2027-11-01', '2027-10-31', '2027-10-30'), '2027-11-01')).toBe(3)
    // Kurz nach Mitternacht vor und nach der Umstellung (UTC+1 bzw. UTC+2).
    const p = mit({ lessons: { a: lektion('2027-03-27T23:10:00.000Z'), b: lektion('2027-03-28T22:10:00.000Z') } })
    expect(serie(p, '2027-03-29')).toBe(2)
  })
})
