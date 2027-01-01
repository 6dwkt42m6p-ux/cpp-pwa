import { act, useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { klick, raeumeAuf, stubMedia, zeige } from '../../test-hilfen'
import { emptyProgress } from '../../lib/progress'
import { LokalFehler, type StarGeschichten } from '../../lib/lokal'
import type { Progress } from '../../lib/types'
import type { AppState } from '../../lib/useAppState'
import type { Route } from '../shell/route'
import Interview from '../interview/Interview'
import { interviewpaket } from '../interview/testpaket'

const fake = vi.hoisted(() => ({ kopf: () => ({}), fuehreAus: vi.fn(), entwuerfe: vi.fn(), speichereEntwurf: vi.fn(),
  ungesichert: () => null, star: vi.fn(), speichereStar: vi.fn() }))
vi.mock('../../lib/lokal', async (original) => ({ ...await original<object>(), lokal: fake }))
vi.mock('./Editor', () => ({ default: (p: { start: string; label: string }) => <textarea aria-label={p.label} defaultValue={p.start} /> }))

const GEHEIM = 'GEHEIMES BEISPIEL'
const note = { title: 'Alte Geschichte', situation: GEHEIM, task: 't', action: 'a', result: 'r' }
let server: StarGeschichten
let stand: Progress

function Rahmen({ detail }: { detail?: string }) {
  const [progress, setProgress] = useState(emptyProgress)
  const [route, setRoute] = useState<Route>({ bereich: 'interview', detail })
  const [update] = useState(() => (f: (p: Progress) => Progress) => setProgress((p) => (stand = f(p))))
  return <Interview app={{ progress, update } as unknown as AppState} bundle={interviewpaket()} route={route} gehe={setRoute}
    schliesse={(b) => setRoute({ bereich: b })} darstellung="dunkel" waehleDarstellung={() => {}} />
}

const oeffne = (detail?: string) => { stubMedia(() => true); return zeige(<Rahmen detail={detail} />) }
const text = (el: Element) => el.textContent ?? ''
const finde = (el: Element, name: string) => [...el.querySelectorAll('button')].find((b) => b.textContent === name)
const drueck = (el: Element, name: string) => {
  const b = finde(el, name)
  if (!b) throw new Error(`Knopf fehlt: ${name}`)
  return klick(b)
}
const pause = (ms: number) => act(() => new Promise<void>((r) => setTimeout(r, ms)))
async function warte(f: () => unknown) {
  for (let i = 0; i < 150; i++) { try { f(); return } catch { await pause(20) } }
  f()
}
const feld = (el: Element, label: RegExp) => {
  const l = [...el.querySelectorAll('label')].find((x) => label.test(text(x)))
  if (!l) throw new Error(`Feld fehlt: ${label}`)
  return el.querySelector<HTMLInputElement | HTMLTextAreaElement>(`[id="${l.htmlFor}"]`)!
}
const tippe = (el: Element, label: RegExp, wert: string) => act(async () => {
  const f = feld(el, label)
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(f), 'value')!.set!.call(f, wert)
  f.dispatchEvent(new Event('input', { bubbles: true }))
})
const starOffen = async () => {
  const el = await oeffne('star')
  await warte(() => expect(finde(el, 'Neue Geschichte')).toBeTruthy())
  return el
}
const verwirfAlles = async (el: Element) => { await drueck(el, 'Verwerfen'); await drueck(el, 'Ja, verwerfen') }

beforeEach(() => {
  server = { n1: { ...note, updatedAt: '2027-01-01T10:00:00Z' } }
  fake.fuehreAus.mockReset()
  fake.entwuerfe.mockReset().mockResolvedValue({})
  fake.speichereEntwurf.mockReset().mockResolvedValue(undefined)
  fake.star.mockReset().mockImplementation(async () => structuredClone(server))
  fake.speichereStar.mockReset().mockImplementation(async (id: string, n: typeof note | null) => {
    if (n) server[id] = { ...n, updatedAt: '2027-01-02T10:00:00Z' }
    else delete server[id]
  })
})
afterEach(() => { vi.restoreAllMocks(); raeumeAuf() })

describe('STAR-Geschichten', () => {
  it('von der Übersicht: Liste, Ändern, Speichern ohne Leerraum am Rand', async () => {
    const el = await oeffne()
    await drueck(el, 'Geschichten öffnen')
    await warte(() => expect(finde(el, 'Alte Geschichte')).toBeTruthy())
    expect(text(el)).toContain('nur auf diesem Mac')
    await drueck(el, 'Alte Geschichte')
    expect(feld(el, /^Situation/).value).toBe(GEHEIM)
    await tippe(el, /^Result/, ' neu ')
    expect(text(el)).toContain('Noch nicht gespeichert.')
    await drueck(el, 'Speichern')
    expect(fake.speichereStar).toHaveBeenCalledWith('n1', { ...note, result: 'neu' }, false)
    expect(text(el)).toContain('Gespeichert.')
  })
  it('legt mit eigener Kennung an; ohne Titel wird nichts gespeichert', async () => {
    const el = await starOffen()
    await drueck(el, 'Neue Geschichte')
    await tippe(el, /^Task/, 'Aufgabe')
    await drueck(el, 'Speichern')
    expect(text(el.querySelector('[role=alert]')!)).toBe('Ohne Titel wird nichts gespeichert.')
    await drueck(el, 'Alle Geschichten')
    expect(text(el.querySelector('[role=alert]')!)).toContain('Ergänze einen Titel')
    expect(fake.speichereStar).not.toHaveBeenCalled()
    await tippe(el, /^Titel/, 'Neu')
    await drueck(el, 'Speichern')
    const [id, n] = fake.speichereStar.mock.calls[0]
    expect(id).toMatch(/^[0-9a-f-]{36}$/)
    expect(n).toEqual({ title: 'Neu', situation: '', task: 'Aufgabe', action: '', result: '' })
    await drueck(el, 'Alle Geschichten')
    expect(fake.speichereStar).toHaveBeenCalledTimes(1)
    expect([...el.querySelectorAll('li')].map(text)).toEqual(['Neu', 'Alte Geschichte'])
  })
  it('löscht erst nach Rückfrage und legt dabei Geändertes nicht wieder an', async () => {
    const el = await starOffen()
    await drueck(el, 'Alte Geschichte')
    await tippe(el, /^Task/, 'anders')
    await drueck(el, 'Löschen')
    expect(fake.speichereStar).not.toHaveBeenCalled()
    await drueck(el, 'Ja, löschen')
    expect(fake.speichereStar.mock.calls).toEqual([['n1', null]])
    expect(text(el)).toContain('Noch keine Geschichte.')
    raeumeAuf()
    expect(server).toEqual({})
  })
  it('speichert Geändertes beim Wechsel zur Liste, beim Verlassen und beim Schließen', async () => {
    const el = await starOffen()
    await drueck(el, 'Alte Geschichte')
    await tippe(el, /^Task/, 'eins')
    await drueck(el, 'Alle Geschichten')
    expect(server.n1.task).toBe('eins')
    await drueck(el, 'Alte Geschichte')
    await tippe(el, /^Task/, 'zwei')
    await act(async () => { window.dispatchEvent(new Event('pagehide')) })
    expect(fake.speichereStar).toHaveBeenLastCalledWith('n1', { ...note, task: 'zwei' }, true)
    await tippe(el, /^Task/, 'drei')
    await drueck(el, 'Übersicht')
    expect(server.n1.task).toBe('drei')
  })
  it('hält Ungespeichertes ohne Titel oder nach einem Fehler bis zur Rückkehr bereit', async () => {
    const el = await starOffen()
    await drueck(el, 'Neue Geschichte')
    await tippe(el, /^Action/, 'ohne Titel')
    await drueck(el, 'Übersicht')
    await drueck(el, 'Geschichten öffnen')
    await warte(() => expect(feld(el, /^Action/).value).toBe('ohne Titel'))
    expect(text(el)).toContain('Noch nicht gespeichert.')
    await verwirfAlles(el)
    await drueck(el, 'Alte Geschichte')
    await tippe(el, /^Action/, 'Platte voll')
    fake.speichereStar.mockRejectedValue(new LokalFehler('Voll.'))
    await drueck(el, 'Speichern')
    expect(text(el.querySelector('[role=alert]')!)).toBe('Voll.')
    await drueck(el, 'Alle Geschichten')
    expect(feld(el, /^Action/).value).toBe('Platte voll')
    await drueck(el, 'Übersicht')
    await drueck(el, 'Geschichten öffnen')
    await warte(() => expect(feld(el, /^Action/).value).toBe('Platte voll'))
    await verwirfAlles(el)
    expect(feld(el, /^Action/).value).toBe('a')
  })
  it('sichert beim Schließen auch ohne Titel, eine leere Geschichte aber nicht', async () => {
    const el = await starOffen()
    await drueck(el, 'Neue Geschichte')
    await tippe(el, /^Action/, 'x')
    await tippe(el, /^Action/, ' ')
    await act(async () => { window.dispatchEvent(new Event('pagehide')) })
    expect(fake.speichereStar).not.toHaveBeenCalled()
    await tippe(el, /^Action/, 'noch da')
    await act(async () => { window.dispatchEvent(new Event('pagehide')) })
    expect(fake.speichereStar).toHaveBeenLastCalledWith(expect.any(String),
      { title: 'Ohne Titel', situation: '', task: '', action: 'noch da', result: '' }, true)
  })
  it('sichert beim Schließen auch aus einer anderen Ansicht: ohne Titel und nach gescheitertem Speichern', async () => {
    const el = await starOffen()
    await drueck(el, 'Neue Geschichte')
    await tippe(el, /^Action/, 'noch da')
    await drueck(el, 'Übersicht')
    expect(fake.speichereStar).not.toHaveBeenCalled()
    await act(async () => { window.dispatchEvent(new Event('pagehide')) })
    expect(Object.values(server).map((n) => n.title)).toEqual(['Alte Geschichte', 'Ohne Titel'])
    await drueck(el, 'Geschichten öffnen')
    await warte(() => expect(finde(el, 'Alte Geschichte')).toBeTruthy())
    await drueck(el, 'Alte Geschichte')
    await tippe(el, /^Task/, 'zweiter Versuch')
    fake.speichereStar.mockRejectedValueOnce(new LokalFehler('Voll.'))
    await drueck(el, 'Übersicht')
    expect(server.n1.task).toBe('t')
    await act(async () => { window.dispatchEvent(new Event('pagehide')) })
    expect(server.n1.task).toBe('zweiter Versuch')
  })
  it('behält bei geleertem Titel den alten und speichert beim bloßen Verbergen nicht', async () => {
    const el = await starOffen()
    await drueck(el, 'Alte Geschichte')
    await tippe(el, /^Titel/, '')
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
    await act(async () => { document.dispatchEvent(new Event('visibilitychange')) })
    expect(fake.speichereStar).not.toHaveBeenCalled()
    await act(async () => { window.dispatchEvent(new Event('pagehide')) })
    expect(server.n1.title).toBe('Alte Geschichte')
  })
  it('sperrt die Felder, solange gespeichert wird', async () => {
    const el = await starOffen()
    await drueck(el, 'Alte Geschichte')
    await tippe(el, /^Task/, 'neu')
    let fertig = () => {}
    fake.speichereStar.mockImplementationOnce(() => new Promise<void>((r) => { fertig = r }))
    await drueck(el, 'Speichern')
    expect(feld(el, /^Task/).matches(':disabled')).toBe(true)
    await act(async () => fertig())
    expect(feld(el, /^Task/).matches(':disabled')).toBe(false)
  })
  it('zeigt bei einem Ladefehler weder Liste noch Formular', async () => {
    fake.star.mockRejectedValueOnce(new LokalFehler('Die Datei ist beschädigt.'))
    const el = await oeffne('star')
    await warte(() => expect(text(el)).toContain('Die Datei ist beschädigt.'))
    expect(el.querySelector('input, textarea')).toBeNull()
    expect(finde(el, 'Neue Geschichte')).toBeUndefined()
    await drueck(el, 'Erneut versuchen')
    await warte(() => expect(finde(el, 'Alte Geschichte')).toBeTruthy())
  })
  it('Inhalte landen nie in localStorage, Lernstand oder einem Prompt', async () => {
    const setze = vi.spyOn(Storage.prototype, 'setItem')
    stand = emptyProgress()
    const el = await starOffen()
    await drueck(el, 'Alte Geschichte')
    await tippe(el, /^Action/, `${GEHEIM} 2`)
    await drueck(el, 'Speichern')
    await tippe(el, /^Result/, `${GEHEIM} 3`)
    await drueck(el, 'Übersicht')
    const prompts: string[] = []
    for (const weg of ['Frage vorbereiten', 'Simulation vorbereiten', 'Fall f1']) {
      await drueck(el, weg)
      if (weg === 'Fall f1') await drueck(el, 'Claude fragen')
      for (const b of [...el.querySelectorAll('button')].filter((x) => text(x) === 'Ansehen')) await klick(b)
      prompts.push(...[...el.querySelectorAll('.ct-prompt-text')].map(text))
      await drueck(el, 'Übersicht')
    }
    expect(prompts).toHaveLength(4)
    expect(prompts.join()).not.toContain(GEHEIM)
    expect(JSON.stringify(setze.mock.calls)).not.toContain(GEHEIM)
    expect(JSON.stringify({ ...localStorage })).not.toContain(GEHEIM)
    expect(JSON.stringify(stand)).not.toContain(GEHEIM)
  })
})

describe('Zeitlimit am Mac', () => {
  const MIN = 60_000
  const bestanden = { stdout: '1', stderr: '', art: 'ok', passed: true, feedback: 'Passt', expected: '1' }
  /** Öffnet die Übung `vor` ms nach dem Start. */
  const laufend = async (vor: number) => {
    localStorage.setItem('cpp_zeitlimit', JSON.stringify({ z1: Date.now() - vor }))
    const el = await oeffne('zeit:z1')
    await warte(() => expect(finde(el, 'Kompilieren & Ausführen')).toBeTruthy())
    return el
  }
  it('in der Zeit bestanden: bucht, hält die Uhr an und beendet den Versuch', async () => {
    fake.fuehreAus.mockResolvedValue(bestanden)
    const el = await laufend(5 * MIN)
    expect(text(el)).not.toContain('Für den Mac vormerken')
    await drueck(el, 'Kompilieren & Ausführen')
    expect(text(el)).toContain('In der Zeit bestanden.')
    expect(stand.exercises.z1.passed).toBe(true)
    expect(localStorage.getItem('cpp_zeitlimit')).toBe('{}')
    await drueck(el, 'Neuer Versuch')
    expect(text(el)).toContain('Schon einmal bestanden')
  })
  it('nach Ablauf bestanden heißt „über der Zeit“', async () => {
    fake.fuehreAus.mockResolvedValue(bestanden)
    const el = await laufend(16 * MIN)
    await drueck(el, 'Kompilieren & Ausführen')
    expect(text(el)).toContain('Bestanden, aber über der Zeit.')
  })
  it('maßgeblich ist der Zeitpunkt des Ausführens, nicht das Ende des Kompilierens', async () => {
    let fertig!: (a: typeof bestanden) => void
    fake.fuehreAus.mockReturnValue(new Promise((r) => { fertig = r }))
    const el = await laufend(15 * MIN - 2_000)
    await drueck(el, 'Kompilieren & Ausführen')
    const spaeter = Date.now() + 5_000
    vi.spyOn(Date, 'now').mockReturnValue(spaeter)
    await act(async () => fertig(bestanden))
    expect(text(el)).toContain('In der Zeit bestanden.')
  })
  it('nicht bestanden lässt die Uhr laufen', async () => {
    fake.fuehreAus.mockResolvedValue({ ...bestanden, passed: false })
    const el = await laufend(MIN)
    await drueck(el, 'Kompilieren & Ausführen')
    expect(text(el)).not.toContain('In der Zeit bestanden')
    expect(finde(el, 'Neu beginnen')).toBeTruthy()
  })
})
