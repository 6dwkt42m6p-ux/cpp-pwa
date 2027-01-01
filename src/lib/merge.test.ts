import { describe, it, expect } from 'vitest'
import { kanon, mergeProgress } from './merge'
import { completeLesson, emptyProgress, markExercise, parseProgress, reopenLesson, setOpenUnit, visitLesson } from './progress'
import type { Progress } from './types'

const zeit = (n: number) => new Date(Date.UTC(2026, 2, 1, 10, 0, n)).toISOString()
const um = (n: number) => new Date(zeit(n))

/** Kleiner fester Zufall (mulberry32), damit ein Fehlschlag wiederholbar ist. */
function wuerfel(saat: number) {
  const zahl = () => {
    saat = saat + 0x6D2B79F5 | 0
    let t = Math.imul(saat ^ saat >>> 15, 1 | saat)
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t
    return ((t ^ t >>> 14) >>> 0) / 4294967296
  }
  return { bis: (n: number) => Math.floor(zahl() * n), ja: () => zahl() < .5 }
}
/** Wenige Kennungen und Zeiten, damit Gleichstände häufig sind. */
function zufall(w: ReturnType<typeof wuerfel>): Progress {
  const t = () => zeit(w.bis(4))
  const je = <T>(ids: string[], f: () => T) => Object.fromEntries(ids.filter(w.ja).map(id => [id, f()]))
  const mehr = () => w.bis(4) ? {} : { zusatz: w.bis(3) }
  const letzte = [null, 'x', 'y', 'z'][w.bis(4)]
  const p: Progress & { neu?: number } = {
    v: 1,
    lessons: je(['x', 'y', 'constructor'], () => ({ completed: w.ja(), last_accessed: t(), updatedAt: t(), ...mehr() })),
    exercises: je(['u', 'v'], () => { const passed = w.ja(); return { passed, marked: !passed && w.ja(), updatedAt: t(), ...mehr() } }),
    cards: je(['c', 'd'], () => ({ box: 1 + w.bis(5), due: `2026-03-0${1 + w.bis(5)}`, updatedAt: t() })),
    units: je(['e1', 'e2'], () => ({ day: '2026-03-01', lesson_id: w.ja() ? 'x' : null, exercise_id: null, cards_count: w.bis(3), completedAt: t() })),
    concepts: je(['b'], () => ({ checked: w.ja(), updatedAt: t() })),
    placement: w.ja() ? { levels: { cpp: w.bis(4) }, updatedAt: t() } : null,
    settings: { profile_id: w.ja() ? 'p' : 'q', tellerrand_pct: w.bis(3), updatedAt: t() },
    lastCompletedLesson: letzte, openUnit: null,
  }
  if (!w.bis(4)) p.neu = w.bis(3)
  const eigene = letzte && Object.hasOwn(p.lessons, letzte) ? p.lessons[letzte].updatedAt : new Date(0).toISOString()
  const abweichend = t()
  if (letzte && w.ja() && abweichend !== eigene) p.lastCompletedAt = abweichend
  return p
}

describe('Rechenregeln an Zufallsständen', () => {
  const w = wuerfel(44)
  const faelle = Array.from({ length: 3000 }, () => [zufall(w), zufall(w), zufall(w)])
  it('kommutativ', () => {
    for (const [a, b] of faelle) expect(kanon(mergeProgress(a, b))).toBe(kanon(mergeProgress(b, a)))
  })
  it('assoziativ', () => {
    for (const [a, b, c] of faelle)
      expect(kanon(mergeProgress(mergeProgress(a, b), c))).toBe(kanon(mergeProgress(a, mergeProgress(b, c))))
  })
  it('idempotent; ohne Wirkung dasselbe Objekt', () => {
    for (const [a, b] of faelle) {
      expect(mergeProgress(a, structuredClone(a))).toBe(a)
      const ab = mergeProgress(a, b)
      expect(mergeProgress(ab, a)).toBe(ab)
      expect(mergeProgress(ab, b)).toBe(ab)
    }
  })
  it('das Ergebnis ist lesbar und enthält alle Einträge beider Seiten', () => {
    for (const [a, b] of faelle) {
      const ab = mergeProgress(a, b)
      expect(kanon(parseProgress(JSON.stringify(ab)))).toBe(kanon(ab))
      for (const art of ['lessons', 'exercises', 'cards', 'units', 'concepts'] as const)
        expect(Object.keys(ab[art]).sort()).toEqual([...new Set([...Object.keys(a[art]), ...Object.keys(b[art])])].sort())
    }
  })
})

describe('Einzelne Regeln', () => {
  const leer = emptyProgress()
  it('leerer Stand ändert nichts, auch nicht die Einstellungen', () => {
    const p = completeLesson(leer, 'x', um(1))
    expect(mergeProgress(p, emptyProgress())).toBe(p)
    expect(mergeProgress(emptyProgress(), p)).toEqual(p)
  })
  it('Ansehen schlägt keinen Haken, das letzte Ansehen zählt trotzdem', () => {
    const ab = mergeProgress(completeLesson(leer, 'x', um(1)), visitLesson(leer, 'x', um(9)))
    expect(ab.lessons.x).toEqual({ completed: true, last_accessed: zeit(9), updatedAt: zeit(1) })
  })
  it('zurückgenommener Haken bleibt zurückgenommen', () => {
    const p = completeLesson(leer, 'x', um(1))
    expect(mergeProgress(p, reopenLesson(p, 'x', um(2))).lessons.x.completed).toBe(false)
  })
  it('Bestandenes bleibt, auch gegen eine jüngere Vormerkung', () => {
    const bestanden: Progress = { ...leer, exercises: { u: { passed: true, marked: false, updatedAt: zeit(1) } } }
    expect(mergeProgress(bestanden, markExercise(leer, 'u', true, um(5))).exercises.u).toEqual({ passed: true, marked: false, updatedAt: zeit(5) })
  })
  it('zuletzt Abgeschlossenes: Zurücknehmen einer alten Lektion macht sie nicht wieder zur letzten', () => {
    const a = completeLesson(leer, 'x', um(1))
    const c = reopenLesson(completeLesson(a, 'z', um(2)), 'x', um(8))
    expect(mergeProgress(a, c).lastCompletedLesson).toBe('z')
    expect(mergeProgress(a, completeLesson(leer, 'y', um(5))).lastCompletedLesson).toBe('y')
  })
  it('die offene Einheit bleibt die eigene', () => {
    const einheit = { unit_id: 'e', card_ids: [], lesson_id: 'x', lesson_reason: null, exercise_id: null, signature: ['2026-03-01'] as [string] }
    const a = setOpenUnit(leer, einheit)
    expect(mergeProgress(a, leer).openUnit).toBe(einheit)
    expect(mergeProgress(leer, a)).toBe(leer)
  })
})
