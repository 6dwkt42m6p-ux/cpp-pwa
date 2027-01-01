import { describe, it, expect, vi } from 'vitest'
import { passExercise,
  emptyProgress, parseProgress, completeLesson, reopenLesson, visitLesson, markExercise, answerCard, setPlacement, setConcept,
  setSettings, setOpenUnit, closeUnit, erledigteUebungen,
} from './progress'
import type { PackedUnit, Progress } from './types'

const T1 = new Date('2026-03-01T10:00:00.000Z')
const T2 = new Date('2026-03-02T10:00:00.000Z')
const I1 = T1.toISOString(), I2 = T2.toISOString()

const einheit = (mehr: Partial<PackedUnit> = {}): PackedUnit => ({
  unit_id: 'e1', card_ids: ['c_a1', 'c_a2'], lesson_id: 'l_a1', lesson_reason: 'kern', exercise_id: null,
  signature: ['2026-03-01', 'p_a', 20, []], ...mehr,
})

/** Friert tief ein: jede Funktion muss ein neues Objekt liefern. */
function fest<T>(x: T): T {
  if (x && typeof x === 'object') { Object.values(x).forEach(fest); Object.freeze(x) }
  return x
}
const voll = (): Progress => fest({
  ...emptyProgress(),
  lessons: { l_a1: { completed: true, last_accessed: I1, updatedAt: I1 } },
  exercises: { u_a1: { passed: true, marked: false, updatedAt: I1 } },
  cards: { c_a1: { box: 2, due: '2026-03-04', updatedAt: I1 } },
  units: { e0: { day: '2026-02-28', lesson_id: null, exercise_id: 'u_a1', cards_count: 3, completedAt: I1 } },
  concepts: { b_a: { checked: true, updatedAt: I1 } },
  placement: { levels: { cpp: 2 }, updatedAt: I1 },
  lastCompletedLesson: 'l_a1', openUnit: einheit(),
})

describe('Lektionen', () => {
  it('abschließen merkt Zeit und zuletzt Abgeschlossenes', () => {
    const p = completeLesson(fest(emptyProgress()), 'l_a1', T1)
    expect(p.lessons.l_a1).toEqual({ completed: true, last_accessed: I1, updatedAt: I1 })
    expect(p.lastCompletedLesson).toBe('l_a1')
  })
  it('zurücknehmen lässt zuletzt Abgeschlossenes stehen, Unbekanntes bleibt unberührt', () => {
    const p = reopenLesson(voll(), 'l_a1', T2)
    expect(p.lessons.l_a1).toEqual({ completed: false, last_accessed: I2, updatedAt: I2 })
    expect(p.lastCompletedLesson).toBe('l_a1')
    const leer = emptyProgress()
    expect(reopenLesson(leer, 'x', T1)).toBe(leer)
  })
  it('ansehen ändert den Haken nicht und gilt nicht als neuere Änderung', () => {
    expect(visitLesson(voll(), 'l_a1', T2).lessons.l_a1).toEqual({ completed: true, last_accessed: I2, updatedAt: I1 })
    const neu = visitLesson(fest(emptyProgress()), 'l_a1', T2)
    expect(neu.lessons.l_a1).toEqual({ completed: false, last_accessed: I2, updatedAt: '1970-01-01T00:00:00.000Z' })
    expect(neu.lastCompletedLesson).toBeNull()
  })
})

describe('Übungen', () => {
  it('vormerken behält Bestandenes und merkt es nicht vor', () => {
    expect(markExercise(voll(), 'u_a1', true, T2).exercises.u_a1).toEqual({ passed: true, marked: false, updatedAt: I2 })
    expect(markExercise(voll(), 'u_a2', true, T2).exercises.u_a2).toEqual({ passed: false, marked: true, updatedAt: I2 })
  })
  it('Vorgemerktes zählt als erledigt', () => {
    const p = markExercise(voll(), 'u_a2', true, T2)
    expect(erledigteUebungen(p)).toEqual({ u_a1: { passed: true }, u_a2: { passed: true } })
    expect(erledigteUebungen(markExercise(p, 'u_a2', false, T2)).u_a2).toEqual({ passed: false })
  })
})

describe('Karten', () => {
  const regel = vi.fn(() => ({ box: 3, due: '2026-03-11' }))
  it('nutzt ohne Angabe die Leitner-Regel des Planers', () => {
    expect(answerCard(voll(), 'c_neu', true, '2026-03-04', T2).cards.c_neu).toMatchObject({ box: 2, due: '2026-03-07' })
  })
  it('speichert, was die Kartenregel liefert', () => {
    const p = answerCard(voll(), 'c_a1', true, '2026-03-04', T2, regel)
    expect(regel).toHaveBeenCalledWith(voll().cards.c_a1, true, '2026-03-04')
    expect(p.cards.c_a1).toEqual({ box: 3, due: '2026-03-11', updatedAt: I2 })
  })
  it('neue Karte bekommt null als Stand', () => {
    answerCard(voll(), 'c_neu', false, '2026-03-04', T2, regel)
    expect(regel).toHaveBeenLastCalledWith(null, false, '2026-03-04')
  })
  it('heute schon beantwortete Karte bleibt unverändert', () => {
    const p = voll()
    expect(answerCard(p, 'c_a1', false, '2026-03-03', T2, regel)).toBe(p)
  })
})

describe('Einstellungen und Einstufung', () => {
  it('Anteil wird gerundet und begrenzt, Unsinn ignoriert', () => {
    const pct = (n: number) => setSettings(voll(), { tellerrand_pct: n }, T2).settings.tellerrand_pct
    expect([pct(-3), pct(33.4), pct(80), pct(NaN)]).toEqual([0, 33, 50, 20])
    expect(setSettings(voll(), { profile_id: 'p_b' }, T2).settings).toEqual({ profile_id: 'p_b', tellerrand_pct: 20, updatedAt: I2 })
  })
  it('Einstufung ersetzt die alte ganz', () => {
    expect(setPlacement(voll(), { cuda: 1 }, T2).placement).toEqual({ levels: { cuda: 1 }, updatedAt: I2 })
  })
})

describe('Tageseinheit', () => {
  it('bucht die offene Einheit genau einmal und lässt sie bis „Nächste Einheit“ stehen', () => {
    const p = closeUnit(voll(), T2)
    expect(p.units.e1).toEqual({ day: '2026-03-01', lesson_id: 'l_a1', exercise_id: null, cards_count: 2, completedAt: I2 })
    expect(p.openUnit?.unit_id).toBe('e1')
    expect(closeUnit(p, T2)).toBe(p)
    expect(setOpenUnit(p, null).openUnit).toBeNull()
  })
  it('ohne oder mit leerer Einheit passiert nichts', () => {
    const ohne = emptyProgress()
    expect(closeUnit(ohne, T1)).toBe(ohne)
    const leer = setOpenUnit(emptyProgress(), einheit({ card_ids: [], lesson_id: null }))
    expect(closeUnit(leer, T1)).toBe(leer)
  })
})

describe('Falsch gehende Uhr', () => {
  const frueher = new Date('2026-02-01T10:00:00.000Z')
  const knapp = '2026-03-01T10:00:00.001Z'
  it('jede Änderung ist jünger als der bisherige Eintrag', () => {
    const p = voll()
    expect(completeLesson(p, 'l_a1', frueher).lessons.l_a1.updatedAt).toBe(knapp)
    expect(reopenLesson(p, 'l_a1', frueher).lessons.l_a1.updatedAt).toBe(knapp)
    expect(markExercise(p, 'u_a1', true, frueher).exercises.u_a1.updatedAt).toBe(knapp)
    expect(answerCard(p, 'c_a1', true, '2026-03-04', frueher).cards.c_a1.updatedAt).toBe(knapp)
    expect(setPlacement(p, {}, frueher).placement!.updatedAt).toBe(knapp)
    expect(setSettings(setSettings(p, {}, T1), {}, frueher).settings.updatedAt).toBe(knapp)
  })
  it('zuletzt Abgeschlossenes merkt seine eigene Zeit, wenn sie vom Eintrag abweicht', () => {
    expect(completeLesson(voll(), 'l_a2', T2).lastCompletedAt).toBeUndefined()
    expect(completeLesson(voll(), 'l_a2', frueher)).toMatchObject({ lastCompletedLesson: 'l_a2', lastCompletedAt: knapp })
    expect(reopenLesson(voll(), 'l_a1', T2).lastCompletedAt).toBe(I1)
    expect(completeLesson(reopenLesson(voll(), 'l_a1', T2), 'l_a1', T2).lastCompletedAt).toBeUndefined()
  })
})

describe('parseProgress', () => {
  it('null ist ein leerer Stand, Gespeichertes kommt gleich zurück', () => {
    expect(parseProgress(null)).toEqual(emptyProgress())
    expect(parseProgress(JSON.stringify(emptyProgress()))).toEqual(emptyProgress())
    expect(parseProgress(JSON.stringify(voll()))).toEqual(voll())
  })
  it('unbekannte Zusatzfelder gehen nicht verloren', () => {
    expect(parseProgress(JSON.stringify({ ...voll(), neu: 1 }))).toMatchObject({ neu: 1 })
  })
  const kaputt: [string, unknown][] = [
    ['anderes v', { ...voll(), v: 2 }],
    ['Liste statt Verzeichnis', { ...voll(), lessons: [] }],
    ['fehlender Teil', { ...voll(), cards: undefined }],
    ['Text statt Haken', { ...voll(), lessons: { l: { completed: 'ja', last_accessed: I1, updatedAt: I1 } } }],
    ['Zeit ohne UTC', { ...voll(), concepts: { b: { checked: true, updatedAt: '2026-03-01 10:00:00' } } }],
    ['unmöglicher Tag', { ...voll(), cards: { c: { box: 1, due: '2026-02-30', updatedAt: I1 } } }],
    ['Datum in anderer Schreibweise', { ...voll(), cards: { c: { box: 1, due: '1.3.2026', updatedAt: I1 } } }],
    ['Fach 6', { ...voll(), cards: { c: { box: 6, due: '2026-03-01', updatedAt: I1 } } }],
    ['unbekanntes Thema', { ...voll(), placement: { levels: { kochen: 1 }, updatedAt: I1 } }],
    ['Einheit ohne Tag', { ...voll(), openUnit: einheit({ signature: ['morgen'] }) }],
    ['Anteil über dem Höchstwert', { ...voll(), settings: { profile_id: 'p', tellerrand_pct: 90, updatedAt: I1 } }],
    ['null', null], ['Zahl', 3], ['Liste', []],
  ]
  it.each(kaputt)('lehnt ab: %s', (_, x) => expect(() => parseProgress(JSON.stringify(x))).toThrow())
  it.each(['', '{', 'Hallo'])('lehnt Text ab, der kein JSON ist: %j', x => expect(() => parseProgress(x)).toThrow())
})

describe('passExercise', () => {
  const jetzt = new Date('2027-01-02T08:00:00Z')
  it('bucht bestanden und nimmt die Vormerkung weg', () => {
    const p = passExercise(markExercise(emptyProgress(), 'u', true, new Date('2027-01-01T08:00:00Z')), 'u', jetzt)
    expect(p.exercises.u).toEqual({ passed: true, marked: false, updatedAt: '2027-01-02T08:00:00.000Z' })
  })
  it('ändert nichts, wenn schon bestanden und nicht vorgemerkt', () => {
    const p = passExercise(emptyProgress(), 'u', jetzt)
    expect(passExercise(p, 'u', new Date('2027-01-03T08:00:00Z'))).toBe(p)
  })
})

describe('setConcept', () => {
  it('setzt und entfernt den Haken, auch bei nachgehender Uhr mit jüngerem Stempel', () => {
    const an = setConcept(emptyProgress(), 'b_a', true, T2)
    expect(an.concepts).toEqual({ b_a: { checked: true, updatedAt: I2 } })
    const aus = setConcept(an, 'b_a', false, T1)
    expect(aus.concepts.b_a.checked).toBe(false)
    expect(aus.concepts.b_a.updatedAt > I2).toBe(true)
  })
})
