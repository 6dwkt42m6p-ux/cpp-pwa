import { act, StrictMode } from 'react'
import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest'
import { zeige, raeumeAuf, stubMedia, klick } from '../../test-hilfen'
import { paket, stubAblage, antwort, TEST_TOKEN } from '../../lib/testdaten'
import { setToken } from '../../lib/contentStore'
import { PROGRESS_KEY } from '../../lib/progressStore'
import { completeLesson, emptyProgress, markExercise } from '../../lib/progress'
import type { Progress } from '../../lib/types'
import App from '../shell/App'

const knopf = (el: Element, name: string) => [...el.querySelectorAll('button')].find(b => b.textContent === name)!
const haupt = (el: Element) => el.querySelector('main')!.textContent!
const gespeichert = (): Progress => JSON.parse(localStorage.getItem(PROGRESS_KEY)!)
const schreibe = (p: Progress) => localStorage.setItem(PROGRESS_KEY, JSON.stringify(p))
const start = () => zeige(<StrictMode><App /></StrictMode>)
const auf = (bereich: string) => window.history.replaceState(null, '', `/#/${bereich}`)
/** Wie eine Änderung aus einem anderen Bereich oder Fenster. */
const aendere = (f: (p: Progress) => Progress) => act(async () => {
  schreibe(f(gespeichert()))
  window.dispatchEvent(new StorageEvent('storage', { key: PROGRESS_KEY }))
})
const erledige = (p: Progress) => markExercise(completeLesson(p, 'l_a1', new Date()), 'u_a1', true, new Date())
const faellig = (): Progress => ({ ...emptyProgress(), cards: {
  c_a1: { box: 1, due: '2026-01-01', updatedAt: '2026-01-01T00:00:00.000Z' },
  c_a2: { box: 1, due: '2026-01-02', updatedAt: '2026-01-01T00:00:00.000Z' },
} })

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] })
  vi.setSystemTime(new Date(2026, 2, 1, 12))
  stubMedia(() => false)
  stubAblage()
  const b = paket()
  b.cards.push({ ...b.cards[0], id: 'c_a2', front: 'Frage A2', back: 'Antwort **A2**' })
  vi.stubGlobal('fetch', vi.fn(async () => antwort(b)))
  setToken(TEST_TOKEN)
})
afterEach(() => { raeumeAuf(); vi.useRealTimers(); vi.restoreAllMocks() })

describe('Tageseinheit', () => {
  it('zeigt Lektion mit Grund und Übung, speichert die Einheit und führt zu beiden', async () => {
    const el = await start()
    expect(haupt(el)).toContain('Lektion A1')
    expect(haupt(el)).toContain('K1: Kapitel A · Grundlagen · kommt vor allem anderen')
    expect(haupt(el)).toContain('Übung A1')
    expect(haupt(el)).toContain('Die Einheit schließt sich selbst ab')
    expect(gespeichert().openUnit!.unit_id).toBe('2026-03-01-1')
    await klick(knopf(el, 'Zur Lektion'))
    expect(window.location.hash).toBe('#/lernen/lesson:l_a1')
    await act(async () => { window.history.replaceState(null, '', '/#/heute'); window.dispatchEvent(new Event('hashchange')) })
    await klick(knopf(el, 'Zur Übung'))
    expect(window.location.hash).toBe('#/lernen/exercise:u_a1')
  })

  it('überlebt das Neuladen, auch wenn die Lektion inzwischen erledigt ist', async () => {
    await start()
    const vorher = gespeichert().openUnit
    schreibe(completeLesson(gespeichert(), 'l_a1', new Date()))
    const el = await start()
    expect(gespeichert().openUnit).toEqual(vorher)
    expect(haupt(el)).toContain('Lektion A1')
    expect(haupt(el)).toContain('erledigt')
  })

  it('Karten: aufdecken, antworten, die nächste ist wieder zugedeckt', async () => {
    schreibe(faellig())
    const el = await start()
    expect(haupt(el)).toContain('0 von 2')
    expect(haupt(el)).toContain('Frage A1')
    expect(haupt(el)).not.toContain('Antwort A1')
    await klick(knopf(el, 'Antwort aufdecken'))
    expect(haupt(el)).toContain('Antwort A1')
    await klick(knopf(el, 'Gewusst'))
    expect(gespeichert().cards.c_a1).toMatchObject({ box: 2, due: '2026-03-04' })
    expect(haupt(el)).toContain('Frage A2')
    expect(haupt(el)).not.toContain('Antwort A2')
    await klick(knopf(el, 'Antwort aufdecken'))
    await klick(knopf(el, 'Nicht gewusst'))
    expect(gespeichert().cards.c_a2).toMatchObject({ box: 1, due: '2026-03-02' })
    expect(haupt(el)).toContain('Alle Karten dieser Einheit beantwortet.')
    expect(gespeichert().units).toEqual({})
  })

  it('schließt sich selbst ab, bucht genau einmal und wartet auf „Nächste Einheit“', async () => {
    const el = await start()
    await aendere(erledige)
    expect(haupt(el)).toContain('Einheit abgeschlossen.')
    expect(Object.keys(gespeichert().units)).toEqual(['2026-03-01-1'])
    const gebucht = gespeichert().units['2026-03-01-1']
    vi.setSystemTime(new Date(2026, 2, 1, 13))
    await aendere(p => p)
    await start()
    expect(gespeichert().units).toEqual({ '2026-03-01-1': gebucht })
    expect(haupt(el)).toContain('Lektion A1')
    await klick(knopf(el, 'Nächste Einheit'))
    // Die abgeschlossene Lektion schaltet ihre Karten frei
    expect(gespeichert().openUnit).toMatchObject({ unit_id: '2026-03-01-2', card_ids: ['c_a1', 'c_a2'], lesson_id: null })
    expect(haupt(el)).toContain('Keine offene Lektion.')
    for (let i = 0; i < 2; i++) {
      await klick(knopf(el, 'Antwort aufdecken'))
      await klick(knopf(el, 'Gewusst'))
    }
    await klick(knopf(el, 'Nächste Einheit'))
    // Nichts mehr offen: eine leere Einheit wird nicht festgehalten und nicht gebucht
    expect(haupt(el)).toContain('Heute steht nichts an')
    expect(gespeichert().openUnit).toBeNull()
    expect(Object.keys(gespeichert().units)).toEqual(['2026-03-01-1', '2026-03-01-2'])
  })

  it('zählt Vorgemerktes als erledigt und zeigt es anders als Bestandenes', async () => {
    const el = await start()
    await aendere(erledige)
    expect(haupt(el)).toContain('Für den Mac vorgemerkt')
    expect(haupt(el)).not.toContain('bestanden')
    await aendere(p => ({ ...p, exercises: { u_a1: { ...p.exercises.u_a1, passed: true } } }))
    expect(haupt(el)).toContain('bestanden')
    expect(haupt(el)).not.toContain('vorgemerkt')
  })

  it('bucht auch, wenn der letzte Teil erledigt wird und „Heute“ nicht offen ist', async () => {
    await start()
    raeumeHtml()
    auf('interview')
    await start()
    expect(gespeichert().units).toEqual({})
    await aendere(erledige)
    expect(Object.keys(gespeichert().units)).toEqual(['2026-03-01-1'])
  })

  it('bleibt ohne offene Teile leer und bucht nichts', async () => {
    schreibe({ ...erledige(emptyProgress()), cards: {
      c_a1: { box: 2, due: '2026-03-09', updatedAt: '2026-01-01T00:00:00.000Z' },
      c_a2: { box: 2, due: '2026-03-09', updatedAt: '2026-01-01T00:00:00.000Z' },
    } })
    const el = await start()
    expect(haupt(el)).toContain('Heute steht nichts an')
    expect(gespeichert().openUnit).toBeNull()
    expect(gespeichert().units).toEqual({})
  })

  it.each(['visibilitychange', 'focus'])('neuer Tag bei offener App (%s): neue Einheit', async ereignis => {
    const el = await start()
    vi.setSystemTime(new Date(2026, 2, 2, 7))
    await act(async () => { (ereignis === 'focus' ? window : document).dispatchEvent(new Event(ereignis)) })
    expect(gespeichert().openUnit!.unit_id).toBe('2026-03-02-1')
    expect(el.querySelector('header')!.textContent).toContain('2. März')
  })

  it('um Mitternacht ohne Zutun: fertige Einheit einmal gebucht, neue gebaut', async () => {
    schreibe(faellig())
    const el = await start()
    await klick(knopf(el, 'Antwort aufdecken'))
    await klick(knopf(el, 'Gewusst'))
    await act(async () => { await vi.advanceTimersByTimeAsync(12 * 3600_000 + 5000) })
    expect(gespeichert().openUnit!.signature[0]).toBe('2026-03-02')
    await act(async () => { await vi.advanceTimersByTimeAsync(24 * 3600_000) })
    expect(gespeichert().openUnit!.signature[0]).toBe('2026-03-03')
  })

  it('weist ohne Einstufung auf den Test im Profil hin', async () => {
    const el = await start()
    await klick(knopf(el, 'Zum Einstufungstest'))
    expect(window.location.hash).toBe('#/profil')
  })
})

/** Alte Oberfläche entfernen, den Speicher behalten (wie ein Neuladen). */
function raeumeHtml() {
  const behalten = { ...localStorage }
  raeumeAuf()
  Object.entries(behalten).forEach(([k, v]) => localStorage.setItem(k, v as string))
  stubMedia(() => false)
  stubAblage()
  vi.stubGlobal('fetch', vi.fn(async () => antwort(paket())))
}
