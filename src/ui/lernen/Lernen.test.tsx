import { act, StrictMode, useEffect, useState } from 'react'
import { describe, it, expect, afterEach, vi } from 'vitest'
import { zeige, raeumeAuf, stubMedia, klick } from '../../test-hilfen'
import { completeLesson, emptyProgress, markExercise, setPlacement } from '../../lib/progress'
import type { Bundle, Progress } from '../../lib/types'
import type { AppState } from '../../lib/useAppState'
import type { Route } from '../shell/route'
import Lernen from './Lernen'
import { lernpaket } from './testpaket'

const jetzt = new Date('2027-01-01T10:00:00Z')

let stand: { progress: Progress; route: Route; verlauf: string[]; aenderungen: number }
const schliesse = vi.fn()

function Rahmen({ start, route: erste, bundle }: { start: Progress; route: Route; bundle: Bundle }) {
  const [progress, setProgress] = useState(start)
  const [route, setRoute] = useState(erste)
  const [update] = useState(() => (f: (p: Progress) => Progress) => { stand.aenderungen++; setProgress(f) })
  const gehe = (r: Route, ersetzen?: boolean) => {
    stand.verlauf.push(`${r.detail ?? '-'}${ersetzen ? ' ersetzt' : ''}`)
    setRoute(r)
  }
  useEffect(() => { Object.assign(stand, { progress, route }) }, [progress, route])
  return <Lernen app={{ progress, update } as unknown as AppState} bundle={bundle} route={route} gehe={gehe}
    schliesse={(b) => { schliesse(b); setRoute({ bereich: b }) }} darstellung="dunkel" waehleDarstellung={() => {}} />
}

async function oeffne(detail?: string, { progress = emptyProgress(), breit = false, bundle = lernpaket() } = {}) {
  stubMedia((q) => breit && q.includes('900px'))
  stand = { progress, route: { bereich: 'lernen', detail }, verlauf: [], aenderungen: 0 }
  return zeige(<StrictMode><Rahmen start={progress} route={stand.route} bundle={bundle} /></StrictMode>)
}

const knopf = (el: Element, name: string | RegExp) => {
  const treffer = [...el.querySelectorAll('button')].find((b) => {
    const t = b.getAttribute('aria-label') ?? b.textContent ?? ''
    return typeof name === 'string' ? t === name : name.test(t)
  })
  if (!treffer) throw new Error(`Knopf fehlt: ${name}`)
  return treffer
}
const hat = (el: Element, name: string | RegExp) => { try { knopf(el, name); return true } catch { return false } }
const drueck = (el: Element, name: string | RegExp) => klick(knopf(el, name))
const text = (el: Element) => el.textContent ?? ''

afterEach(() => { raeumeAuf(); schliesse.mockClear() })

describe('Übersicht', () => {
  it('zeigt Kapitel mit Stand, klappt Schritte auf und öffnet sie als neuen Verlaufseintrag', async () => {
    const el = await oeffne()
    expect(text(el)).toContain('Weiter lernen')
    expect(text(el)).toContain('X2')
    expect(text(el)).toContain('0 von 2 Lektionen')
    expect(knopf(el, /Kapitel 1/).getAttribute('aria-expanded')).toBe('true')
    expect(knopf(el, /Kapitel 2/).getAttribute('aria-expanded')).toBe('false')
    await drueck(el, /Kapitel 2/)
    await drueck(el, /Lektion c/)
    expect(stand.verlauf).toEqual(['lesson:c'])
  })
  it('ersetzt eine ungültige Adresse durch den nächsten offenen Schritt', async () => {
    await oeffne('lesson:gibtesnicht', { progress: completeLesson(emptyProgress(), 'a', jetzt) })
    expect([...new Set(stand.verlauf)]).toEqual(['exercise:u1 ersetzt'])
    expect(stand.route.detail).toBe('exercise:u1')
  })
  it('geht auf die Übersicht, wenn nichts mehr offen ist', async () => {
    let p = emptyProgress()
    for (const id of ['a', 'b', 'c', 'd']) p = completeLesson(p, id, jetzt)
    for (const id of ['u1', 'u2']) p = markExercise(p, id, true, jetzt)
    const el = await oeffne('lesson:gibtesnicht', { progress: p })
    expect([...new Set(stand.verlauf)]).toEqual(['- ersetzt'])
    expect(text(el)).toContain('2 Übungen warten am Mac')
  })
})

describe('Lektion', () => {
  it('bucht den Besuch genau einmal, auch im StrictMode und nach Umschalten', async () => {
    const el = await oeffne('lesson:a')
    await drueck(el, 'Vergleich')
    expect(stand.aenderungen).toBe(1)
    expect(stand.progress.lessons.a.completed).toBe(false)
  })
  it('zeigt Erklärung, Analogie und Kernpunkte; Vergleich schmal umschaltbar', async () => {
    const el = await oeffne('lesson:a')
    for (const t of ['Erklärung a', 'Wie ein Beispiel', 'Punkt a', 'Schritt 1 von 4']) expect(text(el)).toContain(t)
    await drueck(el, 'Vergleich')
    expect(text(el)).toContain('int c;')
    expect(text(el)).not.toContain('auto cpp{1};')
    await drueck(el, 'C++')
    expect(text(el)).toContain('auto cpp{1};')
    expect(text(el)).toContain('auto neu{2};')
    expect(text(el)).not.toContain('int c;')
    await drueck(el, 'Python')
    expect(text(el)).toContain('py = 1')
    expect(text(el)).toContain('Hinweis zu Python')
  })
  it('breit stehen die Sprachen nebeneinander und die Kapitelschritte links', async () => {
    const el = await oeffne('lesson:a', { breit: true })
    await drueck(el, 'Vergleich')
    for (const t of ['int c;', 'auto cpp{1};', 'py = 1']) expect(text(el.querySelector('.ct-platz')!)).toContain(t)
    expect(el.querySelector('.ct-neben > :first-child')!.textContent).toContain('Lektion b')
    await drueck(el, /Lektion b/)
    expect(stand.verlauf).toEqual(['lesson:b ersetzt'])
  })
  it('Beispiel: erst raten, dann aufdecken', async () => {
    const el = await oeffne('lesson:a')
    await drueck(el, 'Beispiel')
    expect(text(el)).toContain('Was gibt das aus?')
    expect(text(el)).not.toContain('AUSGABE-A')
    await drueck(el, 'Ausgabe aufdecken')
    expect(text(el)).toContain('AUSGABE-A')
  })
  it('ohne weitere Abschnitte gibt es keinen Umschalter', async () => {
    const el = await oeffne('lesson:b')
    expect(el.querySelector('.ct-segment')).toBeNull()
    expect(text(el)).toContain('Erklärung b')
  })
  it('Abschließen bucht und geht weiter; Überspringen bucht nicht', async () => {
    const el = await oeffne('lesson:a')
    await drueck(el, 'Abschließen & weiter')
    expect(stand.progress.lessons.a.completed).toBe(true)
    expect(stand.verlauf).toEqual(['exercise:u1 ersetzt'])
    const zwei = await oeffne('lesson:b')
    await drueck(zwei, 'Überspringen')
    expect(stand.progress.lessons.b.completed).toBe(false)
    expect(stand.route.detail).toBe('summary:k1')
  })
  it('der Haken lässt sich zurücknehmen', async () => {
    const el = await oeffne('lesson:a', { progress: completeLesson(emptyProgress(), 'a', jetzt) })
    expect(hat(el, 'Abschließen & weiter')).toBe(false)
    await drueck(el, 'Als nicht abgeschlossen markieren')
    expect(stand.progress.lessons.a.completed).toBe(false)
    expect(hat(el, 'Abschließen & weiter')).toBe(true)
  })
  it('aus der Übersicht geöffnet führt „Übersicht“ über den Verlauf zurück', async () => {
    const el = await oeffne()
    await drueck(el, 'Lektion öffnen')
    await drueck(el, 'Übersicht')
    expect(schliesse).toHaveBeenCalledWith('lernen')
    expect(text(el)).toContain('Weiter lernen')
  })
  it('direkt geöffnet (etwa aus „Heute“) führt „Übersicht“ trotzdem zur Übersicht', async () => {
    const el = await oeffne('lesson:a')
    await drueck(el, 'Übersicht')
    expect(schliesse).not.toHaveBeenCalled()
    expect(stand.verlauf).toEqual(['- ersetzt'])
    expect(text(el)).toContain('Weiter lernen')
  })
})

describe('Übung', () => {
  it('Tipps einzeln, Lösung erst nach Rückfrage', async () => {
    const el = await oeffne('exercise:u1')
    for (const t of ['Aufgabe u1', 'int start;', 'Mittel', 'Ziel u1']) expect(text(el)).toContain(t)
    expect(text(el)).not.toContain('Erster Tipp')
    await drueck(el, 'Tipp anzeigen (1 von 2)')
    expect(text(el)).toContain('Erster Tipp')
    expect(text(el)).not.toContain('Zweiter Tipp')
    await drueck(el, 'Nächster Tipp (2 von 2)')
    expect(text(el)).toContain('Zweiter Tipp')
    await drueck(el, 'Lösung anzeigen')
    expect(text(el)).not.toContain('int loesung;')
    await drueck(el, 'Lösung zeigen')
    expect(text(el)).toContain('int loesung;')
  })
  it('schaltet auf Python um und merkt sich die Wahl', async () => {
    const el = await oeffne('exercise:u1')
    await drueck(el, 'Python')
    expect(text(el)).toContain('start_py')
    expect(text(el)).not.toContain('int start;')
    expect(localStorage.getItem('cpp_code_sprache')).toBe('python')
    expect(text(await oeffne('exercise:u1'))).toContain('start_py')
  })
  it('vormerken bucht nichts als bestanden und geht weiter', async () => {
    const el = await oeffne('exercise:u1')
    await drueck(el, 'Für den Mac vormerken & weiter')
    expect(stand.progress.exercises.u1).toMatchObject({ passed: false, marked: true })
    expect(stand.route.detail).toBe('lesson:b')
  })
  it('Vorgemerktes ist als solches gekennzeichnet und lässt sich zurücknehmen', async () => {
    const el = await oeffne('exercise:u1', { progress: markExercise(emptyProgress(), 'u1', true, jetzt) })
    expect(text(el)).toContain('Für den Mac vorgemerkt')
    expect(text(el)).not.toContain('Bestanden')
    await drueck(el, 'Vormerkung zurücknehmen')
    expect(stand.progress.exercises.u1.marked).toBe(false)
  })
  it('Bestandenes heißt „Bestanden“, zeigt die Lösung und braucht kein Vormerken', async () => {
    const p = { ...emptyProgress(), exercises: { u1: { passed: true, marked: false, updatedAt: jetzt.toISOString() } } }
    const el = await oeffne('exercise:u1', { progress: p })
    expect(text(el)).toContain('Bestanden')
    expect(text(el)).toContain('int loesung;')
    expect(hat(el, /vormerken/)).toBe(false)
    expect(hat(el, 'Weiter')).toBe(true)
  })
  it('führt bei Übungen mit Zeitlimit in den Zeitmodus', async () => {
    const bundle = lernpaket()
    bundle.exercises[1].time_limit_min = 15
    expect(hat(await oeffne('exercise:u1', { bundle }), /Zeitlimit/)).toBe(false)
    const el = await oeffne('exercise:u2', { bundle })
    await drueck(el, 'Mit Zeitlimit üben (15 min)')
    expect(stand.verlauf[0]).toBe('zeit:u2')
  })
})

describe('Kapitelabschluss', () => {
  it('Zahlen, Kernpunkte, Offenes und Sprung ins nächste Kapitel', async () => {
    const p = markExercise(completeLesson(emptyProgress(), 'a', jetzt), 'u1', true, jetzt)
    const el = await oeffne('summary:k1', { progress: p })
    for (const t of ['1/2', '0/1', '1 vorgemerkt', 'Punkt a', 'Punkt b', 'Noch offen', 'Übung u1']) expect(text(el)).toContain(t)
    await drueck(el, 'X2: Kapitel 2 starten')
    expect(stand.route.detail).toBe('lesson:c')
  })
  it('Eingestuftes steht nicht unter „Noch offen“', async () => {
    const el = await oeffne('summary:k2', { progress: setPlacement(emptyProgress(), { cpp: 1 }, jetzt) })
    expect(text(el)).not.toContain('Noch offen')
    expect(text(el)).toContain('Laut Einstufung bekannte')
  })
  it('am Ende: Vorgemerktes verhindert den Glückwunsch', async () => {
    let p = emptyProgress()
    for (const id of ['a', 'b', 'c', 'd']) p = completeLesson(p, id, jetzt)
    for (const id of ['u1', 'u2']) p = markExercise(p, id, true, jetzt)
    const el = await oeffne('summary:k3', { progress: p })
    expect(text(el)).toContain('2 Übungen warten am Mac')
    expect(text(el)).not.toContain('Glückwunsch')
    const bestanden = Object.fromEntries(['u1', 'u2'].map((id) => [id, { passed: true, marked: false, updatedAt: jetzt.toISOString() }]))
    await act(async () => {})
    expect(text(await oeffne('summary:k3', { progress: { ...p, exercises: bestanden } }))).toContain('Glückwunsch')
  })
})
