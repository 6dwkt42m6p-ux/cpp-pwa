import { describe, it, expect } from 'vitest'
import { bucheFertige, halteEinheit, kartentext, planeEinheit, profilFuer, tagVon } from './einheit'
import { completeLesson, emptyProgress, markExercise, parseProgress, setPlacement, setSettings, answerCard } from './progress'
import { paket } from './testdaten'

const NOW = new Date('2026-03-01T10:00:00Z')
const HEUTE = '2026-03-01'
const MORGEN = '2026-03-02'
const b = paket()
const gehalten = () => halteEinheit(emptyProgress(), b, HEUTE, NOW)
const fertig = () => markExercise(completeLesson(gehalten(), 'l_a1', NOW), 'u_a1', true, NOW)

describe('Einheit halten', () => {
  it('speichert die gebaute Einheit mit Tag, Profil, Anteil und Einstufung', () => {
    const p = setPlacement(emptyProgress(), { cuda: 0, cpp: 0 }, NOW)
    const u = halteEinheit(p, b, HEUTE, NOW).openUnit!
    expect(u.signature).toEqual([HEUTE, 'p_a', 20, [['cpp', 0], ['cuda', 0]]])
    expect(u).toMatchObject({ unit_id: `${HEUTE}-1`, lesson_id: 'l_a1', exercise_id: 'u_a1', card_ids: [] })
  })
  it('bleibt gleich (auch nach Speichern und Laden), solange sich die Signatur nicht ändert', () => {
    const p = parseProgress(JSON.stringify(gehalten()))
    expect(halteEinheit(p, b, HEUTE, NOW)).toBe(p)
    const weiter = completeLesson(p, 'l_a1', NOW)
    expect(planeEinheit(weiter, b, HEUTE).unit!.lesson!.id).toBe('l_a1')
    expect(halteEinheit(weiter, b, HEUTE, NOW)).toBe(weiter)
  })
  it('wird bei neuem Tag, Anteil oder Einstufung neu gebaut', () => {
    const p = gehalten()
    expect(halteEinheit(p, b, MORGEN, NOW).openUnit!.unit_id).toBe(`${MORGEN}-1`)
    expect(halteEinheit(setSettings(p, { tellerrand_pct: 30 }, NOW), b, HEUTE, NOW).openUnit!.signature[2]).toBe(30)
    expect(halteEinheit(setPlacement(p, { cpp: 1 }, NOW), b, HEUTE, NOW).openUnit!.signature[3]).toEqual([['cpp', 1]])
  })
  it('bleibt stehen, wenn ein anderes Fenster schon einen Tag weiter ist, sonst überschrieben sich beide endlos', () => {
    const p = halteEinheit(gehalten(), b, MORGEN, NOW)
    expect(halteEinheit(p, b, HEUTE, NOW)).toBe(p)
    expect(planeEinheit(p, b, HEUTE).unit!.unit_id).toBe(`${MORGEN}-1`)
    expect(halteEinheit(setSettings(p, { tellerrand_pct: 30 }, NOW), b, HEUTE, NOW).openUnit!.signature[0]).toBe(HEUTE)
  })
  it('wird neu gebaut, wenn ein Teil im Paket nicht mehr existiert', () => {
    const p = gehalten()
    const neu = { ...b, exercises: [] }
    expect(halteEinheit(p, neu, HEUTE, NOW).openUnit!.exercise_id).toBeNull()
  })
  it('hält eine leere Einheit nicht fest und ändert dann nichts', () => {
    const leer = { ...b, curriculum: [], exercises: [], cards: [] }
    const p = emptyProgress()
    expect(halteEinheit(p, leer, HEUTE, NOW)).toBe(p)
    expect(halteEinheit(gehalten(), leer, MORGEN, NOW).openUnit).toBeNull()
  })
  it('nimmt ohne passendes Profil das erste', () => {
    expect(profilFuer(b.profiles, 'fehlt')!.id).toBe('p_a')
    expect(profilFuer([], 'fehlt')).toBeUndefined()
  })
})

describe('Selbstabschluss', () => {
  it('bucht erst, wenn alle Teile erledigt sind, und nur einmal', () => {
    const halb = completeLesson(gehalten(), 'l_a1', NOW)
    expect(bucheFertige(halb, NOW)).toBe(halb)
    const p = bucheFertige(fertig(), NOW)
    expect(Object.keys(p.units)).toEqual([`${HEUTE}-1`])
    expect(bucheFertige(p, new Date())).toBe(p)
  })
  it('bucht eine fertige Einheit von gestern, bevor sie ersetzt wird', () => {
    const p = halteEinheit(fertig(), b, MORGEN, NOW)
    expect(p.units[`${HEUTE}-1`].day).toBe(HEUTE)
    expect(p.openUnit!.unit_id).toBe(`${MORGEN}-2`)
  })
  it('zählt Karten erst, wenn sie beantwortet sind', () => {
    const start = { ...emptyProgress(), cards: { c_a1: { box: 1, due: HEUTE, updatedAt: NOW.toISOString() } } }
    const p = markExercise(completeLesson(halteEinheit(start, b, HEUTE, NOW), 'l_a1', NOW), 'u_a1', true, NOW)
    expect(p.openUnit!.card_ids).toEqual(['c_a1'])
    expect(bucheFertige(p, NOW)).toBe(p)
    expect(Object.keys(bucheFertige(answerCard(p, 'c_a1', true, HEUTE, NOW), NOW).units)).toHaveLength(1)
  })
})

describe('Hilfen', () => {
  it('Tag ist der lokale Tag', () => {
    expect(tagVon(new Date(2026, 0, 5, 0, 5))).toBe('2026-01-05')
    expect(tagVon(new Date(2026, 11, 31, 23, 55))).toBe('2026-12-31')
  })
  it('doppelte Unterstriche außerhalb von Code bleiben sichtbar', () => {
    expect(kartentext('Kernel (__x__) und `__y__`')).toBe('Kernel (\\_\\_x\\_\\_) und `__y__`')
    expect(kartentext('```\n__z__\n```')).toBe('```\n__z__\n```')
  })
})
