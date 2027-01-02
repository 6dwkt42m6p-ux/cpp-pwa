import { act, useState } from 'react'
import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest'
import { zeige, raeumeAuf, stubMedia, klick } from '../../test-hilfen'
import { emptyProgress, markExercise } from '../../lib/progress'
import { LokalFehler, type Entwuerfe, type RunAntwort } from '../../lib/lokal'
import type { Progress } from '../../lib/types'
import type { AppState } from '../../lib/useAppState'
import type { Route } from '../shell/route'
import Heute from '../heute/Heute'
import Lernen from '../lernen/Lernen'
import Einrichtung from '../shell/Einrichtung'
import InhalteKarte from '../profil/InhalteKarte'
import { lernpaket } from '../lernen/testpaket'

const fake = vi.hoisted(() => ({ kopf: () => ({}), fuehreAus: vi.fn(), entwuerfe: vi.fn(), speichereEntwurf: vi.fn(),
  ungesichert: vi.fn((): string | null => null) }))
vi.mock('../../lib/lokal', async (original) => ({ ...await original<object>(), lokal: fake }))
// CodeMirror braucht echtes Layout; hier zählt nur, was hinein- und herausgeht.
vi.mock('./Editor', () => ({
  default: (p: { start: string; label: string; onAendern: (s: string) => void; onAusfuehren: () => void }) => (
    <textarea aria-label={p.label} defaultValue={p.start} onChange={(e) => p.onAendern(e.target.value)}
      onKeyDown={(e) => { if (e.metaKey && e.key === 'Enter') p.onAusfuehren() }} />
  ),
}))

const ok = (mehr: Partial<RunAntwort> = {}): RunAntwort =>
  ({ stdout: 'AUSGABE', stderr: '', art: 'ok', passed: true, feedback: 'Passt', expected: 'AUSGABE', ...mehr })

let stand: Progress

function Rahmen({ start, route: erste, heute }: { start: Progress; route: Route; heute?: boolean }) {
  const [progress, setProgress] = useState(start)
  const [route, setRoute] = useState(erste)
  const [update] = useState(() => (f: (p: Progress) => Progress) => setProgress((p) => (stand = f(p))))
  const props = { app: { progress, update } as unknown as AppState, bundle: lernpaket(), route, gehe: setRoute,
    schliesse: () => {}, darstellung: 'dunkel' as const, waehleDarstellung: () => {} }
  return heute ? <><Heute {...props} /><p>Ziel: {route.detail}</p></> : <Lernen {...props} />
}

async function oeffne(detail: string | undefined, { start = emptyProgress(), heute = false, breit = true } = {}) {
  stand = start
  stubMedia((q) => breit && (q.includes('900px') || q.includes('1280px')))
  return zeige(<Rahmen start={start} route={{ bereich: heute ? 'heute' : 'lernen', detail }} heute={heute} />)
}

const knopf = (el: Element, name: string | RegExp) => {
  const treffer = [...el.querySelectorAll('button')].find((b) => {
    const t = b.getAttribute('aria-label') ?? b.textContent ?? ''
    return typeof name === 'string' ? t === name : name.test(t)
  })
  if (!treffer) throw new Error(`Knopf fehlt: ${name}`)
  return treffer
}
const drueck = (el: Element, name: string | RegExp) => klick(knopf(el, name))
const text = (el: Element) => el.textContent ?? ''
// Außerhalb von act gewartet: innerhalb hält React die Aktualisierungen zurück, auch die des Nachladens.
async function warte(f: () => unknown) {
  for (let i = 0; i < 150; i++) {
    try { f(); return } catch { await pause(20) }
  }
  f()
}
const feld = (el: Element) => el.querySelector('textarea')!
const editor = async (el: Element) => { await warte(() => expect(feld(el)).toBeTruthy()); return feld(el) }
const tippe = (el: Element, wert: string) => act(async () => {
  Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(feld(el), wert)
  feld(el).dispatchEvent(new Event('input', { bubbles: true }))
})
const pause = (ms: number) => act(() => new Promise<void>((r) => setTimeout(r, ms)))

beforeEach(() => {
  fake.fuehreAus.mockReset().mockResolvedValue(ok())
  fake.entwuerfe.mockReset().mockResolvedValue({} satisfies Entwuerfe)
  fake.speichereEntwurf.mockReset().mockResolvedValue(undefined)
  fake.ungesichert.mockReset().mockReturnValue(null)
})
afterEach(() => { raeumeAuf() })

describe('Übung am Mac', () => {
  it('zeigt den Editor statt des Vormerkens und bucht das Bestehen', async () => {
    const el = await oeffne('exercise:u1', { start: markExercise(emptyProgress(), 'u1', true, new Date()) })
    expect((await editor(el)).value).toBe('int start;')
    expect(text(el)).not.toContain('Für den Mac vormerken')
    expect(text(el)).not.toContain('Ausführen geht am Mac')
    await drueck(el, 'Kompilieren & Ausführen')
    expect(fake.fuehreAus).toHaveBeenCalledWith({ code: 'int start;', lang: 'cpp', exercise_id: 'u1' })
    expect(text(el)).toContain('AUSGABE')
    expect(text(el)).toContain('Passt')
    expect(stand.exercises.u1).toMatchObject({ passed: true, marked: false })
    knopf(el, 'Weiter')
  })
  it('„Claude fragen“ nimmt den Code aus dem Editor, nicht die Lösung', async () => {
    const el = await oeffne('exercise:u1')
    await editor(el)
    await tippe(el, 'int meiner;')
    await drueck(el, 'Claude fragen')
    await drueck(el, 'Ansehen')
    const prompt = text(el.querySelector('.ct-prompt-text')!)
    expect(prompt).toContain('int meiner;')
    expect(prompt).not.toContain('int loesung;')
  })
  it('falsch und Kompilierfehler buchen nichts; ⌘↩ führt aus; geänderter Code wird genannt', async () => {
    fake.fuehreAus.mockResolvedValue(ok({ passed: false, feedback: 'Zeile 1' }))
    const el = await oeffne('exercise:u1')
    await editor(el)
    await act(async () => { feld(el).dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', metaKey: true, bubbles: true })) })
    expect(text(el)).toContain('Output nicht wie erwartet: Zeile 1')
    await tippe(el, 'anders')
    expect(text(el)).toContain('Code seitdem geändert')
    fake.fuehreAus.mockResolvedValue(ok({ art: 'compile', passed: false, stderr: 'fehler: x' }))
    await drueck(el, 'Kompilieren & Ausführen')
    expect(text(el)).toContain('Kompilierfehler:fehler: x')
    expect(stand.exercises.u1).toBeUndefined()
  })
  it('zeigt einen Serverfehler als Satz und lässt erneut ausführen', async () => {
    fake.fuehreAus.mockRejectedValueOnce(new LokalFehler('Es läuft schon ein Programm.'))
    const el = await oeffne('exercise:u1')
    await editor(el)
    await drueck(el, 'Kompilieren & Ausführen')
    expect(el.querySelector('[role="alert"]')!.textContent).toBe('Es läuft schon ein Programm.')
    await drueck(el, 'Kompilieren & Ausführen')
    expect(text(el)).toContain('Passt')
  })
  it('lädt den Entwurf, speichert nach 0,5 s und beim Verlassen, je Sprache', async () => {
    fake.entwuerfe.mockResolvedValue({ u1: { cpp: 'mein', python: 'mein_py' } })
    const el = await oeffne('exercise:u1')
    expect((await editor(el)).value).toBe('mein')
    await tippe(el, 'mein 2')
    expect(fake.speichereEntwurf).not.toHaveBeenCalled()
    await pause(650)
    expect(fake.speichereEntwurf.mock.calls).toEqual([['u1', 'cpp', 'mein 2', false]])
    await tippe(el, 'mein 3')
    await drueck(el, 'Python')
    expect(fake.speichereEntwurf).toHaveBeenLastCalledWith('u1', 'cpp', 'mein 3', false)
    expect((await editor(el)).value).toBe('mein_py')
  })
  it('speichert beim Verbergen der Seite sofort', async () => {
    const el = await oeffne('exercise:u1')
    await editor(el)
    await tippe(el, 'kurz vor dem Schließen')
    await act(async () => { window.dispatchEvent(new Event('pagehide')) })
    expect(fake.speichereEntwurf).toHaveBeenLastCalledWith('u1', 'cpp', 'kurz vor dem Schließen', true)
  })
  it('„Zurücksetzen“ fragt nach, setzt den Starter-Code und löscht den Entwurf', async () => {
    fake.entwuerfe.mockResolvedValue({ u1: { cpp: 'mein' } })
    const el = await oeffne('exercise:u1')
    await editor(el)
    await drueck(el, 'Zurücksetzen')
    expect(feld(el).value).toBe('mein')
    await drueck(el, 'Ja, zurücksetzen')
    expect(feld(el).value).toBe('int start;')
    expect(fake.speichereEntwurf).toHaveBeenLastCalledWith('u1', 'cpp', null, false)
  })
  it('führt die Musterlösung aus, ohne sie zu buchen oder in den Entwurf zu schreiben', async () => {
    const el = await oeffne('exercise:u1')
    await editor(el)
    expect(text(el)).not.toContain('Musterlösung ausführen')
    await drueck(el, 'Lösung anzeigen')
    await drueck(el, 'Lösung zeigen')
    await warte(() => knopf(el, 'Musterlösung ausführen'))
    await drueck(el, 'Musterlösung ausführen')
    expect(fake.fuehreAus.mock.calls).toEqual([[{ code: 'int loesung;', lang: 'cpp', exercise_id: 'u1' }]])
    expect(text(el)).toContain('AUSGABE')
    expect(stand.exercises.u1).toBeUndefined()
    expect(feld(el).value).toBe('int start;')
    expect(fake.speichereEntwurf).not.toHaveBeenCalled()
  })
  it('zeigt ohne geladene Entwürfe keinen Editor, damit nichts überschrieben wird', async () => {
    fake.entwuerfe.mockRejectedValueOnce(new LokalFehler('Der lokale Server antwortet nicht.'))
    const el = await oeffne('exercise:u1')
    await warte(() => expect(text(el)).toContain('Der lokale Server antwortet nicht.'))
    expect(el.querySelector('textarea')).toBeNull()
    await drueck(el, 'Erneut versuchen')
    await editor(el)
  })
  it('meldet, wenn der Entwurf nicht gespeichert werden konnte', async () => {
    fake.speichereEntwurf.mockRejectedValue(new LokalFehler('Voll.'))
    const el = await oeffne('exercise:u1')
    await editor(el)
    await tippe(el, 'x')
    await pause(650)
    expect(text(el)).toContain('Entwurf nicht gespeichert: Voll.')
  })
  it('meldet das auch nach der Rückkehr in die Übung', async () => {
    fake.entwuerfe.mockResolvedValue({ u1: { cpp: 'MEIN CODE' } })
    fake.ungesichert.mockReturnValue('Voll.')
    const el = await oeffne('exercise:u1')
    expect((await editor(el)).value).toBe('MEIN CODE')
    expect(text(el)).toContain('Entwurf nicht gespeichert: Voll.')
  })
})

describe('Beispiel am Mac', () => {
  it('lässt ändern und ausführen, ohne Übung, und behält das Aufdecken', async () => {
    const el = await oeffne('lesson:a')
    await drueck(el, 'Beispiel')
    expect((await editor(el)).value).toBe('int main() {}')
    knopf(el, 'Ausgabe aufdecken')
    await tippe(el, '__global__ void f();')
    await drueck(el, 'Ausführen')
    expect(fake.fuehreAus).toHaveBeenCalledWith({ code: '__global__ void f();', lang: 'cpp', runner: 'cuda_emu' })
    expect(text(el)).toContain('Output:AUSGABE')
    await drueck(el, 'Python')
    expect((await editor(el)).value).toBe('py = 1')
    await drueck(el, 'Ausführen')
    expect(fake.fuehreAus).toHaveBeenLastCalledWith({ code: 'py = 1', lang: 'python' })
  })
})

describe('Rahmen am Mac', () => {
  it('„Heute“ listet Vorgemerktes und öffnet es; Bestandenes fehlt', async () => {
    const start = markExercise(markExercise(emptyProgress(), 'u1', true, new Date()), 'u2', true, new Date())
    start.exercises.u2 = { passed: true, marked: false, updatedAt: new Date().toISOString() }
    const el = await oeffne(undefined, { start, heute: true })
    await warte(() => expect(text(el)).toContain('Vorgemerkt'))
    const liste = el.querySelector('.ct-vorgemerkt-liste')!
    expect(liste.querySelectorAll('button')).toHaveLength(1)
    await klick(liste.querySelector('button')!)
    expect(text(el)).toContain('Ziel: exercise:u1')
  })
  it('braucht für die Inhalte kein Token, fragt es im Profil aber für den Abgleich ab', async () => {
    const app = { bundle: lernpaket(), neuLaden: vi.fn(), status: { phase: 'einrichten', laedt: false, hatToken: false, paketFehler: null } }
    const el = await zeige(<><Einrichtung app={app as unknown as AppState} /><InhalteKarte app={app as unknown as AppState} /></>)
    expect(text(el)).not.toMatch(/Ohne Token kommen keine neuen Inhalte/)
    expect(text(el)).toContain('Ohne Token gibt es keinen Abgleich mit dem iPhone')
    expect(text(el)).toContain('Read and write')
    await drueck(el, 'Erneut versuchen')
    await drueck(el, 'Nach neuen Inhalten suchen')
    expect(app.neuLaden).toHaveBeenCalledTimes(2)
  })
})
