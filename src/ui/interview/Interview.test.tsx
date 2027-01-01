import { act, StrictMode, useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { klick, raeumeAuf, stubMedia, zeige } from '../../test-hilfen'
import { emptyProgress, markExercise, passExercise } from '../../lib/progress'
import type { Bundle, Progress } from '../../lib/types'
import type { AppState } from '../../lib/useAppState'
import type { Route } from '../shell/route'
import Interview from './Interview'
import { interviewpaket } from './testpaket'

const T = new Date('2027-01-01T10:00:00Z')
let stand: { progress: Progress; verlauf: string[] }
const schliesse = vi.fn()

function Rahmen({ start, route: erste, bundle }: { start: Progress; route: Route; bundle: Bundle }) {
  const [progress, setProgress] = useState(start)
  const [route, setRoute] = useState(erste)
  const [update] = useState(() => (f: (p: Progress) => Progress) => setProgress((p) => (stand.progress = f(p))))
  const gehe = (r: Route, ersetzen?: boolean) => {
    stand.verlauf.push(`${r.bereich === 'interview' ? '' : `${r.bereich}:`}${r.detail ?? '-'}${ersetzen ? ' ersetzt' : ''}`)
    setRoute(r)
  }
  return <Interview app={{ progress, update } as unknown as AppState} bundle={bundle} route={route} gehe={gehe}
    schliesse={(b) => { schliesse(b); setRoute({ bereich: b }) }} darstellung="dunkel" waehleDarstellung={() => {}} />
}

async function oeffne(detail?: string, { progress = emptyProgress(), bundle = interviewpaket() } = {}) {
  stubMedia(() => false)
  stand = { progress, verlauf: [] }
  return zeige(<StrictMode><Rahmen start={progress} route={{ bereich: 'interview', detail }} bundle={bundle} /></StrictMode>)
}

const finde = (el: Element, name: string | RegExp) => [...el.querySelectorAll('button')].find((b) => {
  const t = b.textContent ?? ''
  return typeof name === 'string' ? t === name : name.test(t)
})
const drueck = (el: Element, name: string | RegExp) => {
  const b = finde(el, name)
  if (!b) throw new Error(`Knopf fehlt: ${name}`)
  return klick(b)
}
const text = (el: Element) => el.textContent ?? ''
const feld = (el: Element, label: string) => {
  const l = [...el.querySelectorAll('label')].find((x) => x.textContent === label)
  if (!l) throw new Error(`Feld fehlt: ${label}`)
  return el.querySelector<HTMLTextAreaElement>(`[id="${l.htmlFor}"]`)!
}
const tippe = (el: Element, label: string, wert: string) => act(async () => {
  Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(feld(el, label), wert)
  feld(el, label).dispatchEvent(new Event('input', { bubbles: true }))
})
const prompt = async (el: Element) => { await drueck(el, 'Ansehen'); return text(el.querySelector('.ct-prompt-text')!) }

afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); raeumeAuf(); schliesse.mockClear() })

describe('Übersicht', () => {
  it('zeigt Profil, Fälle des Profils und auf Wunsch alle; STAR fehlt am iPhone', async () => {
    const el = await oeffne()
    expect(text(el)).toContain('Profil: Profil A')
    expect(text(el)).toContain('Fall f1')
    expect(text(el)).not.toContain('Fall f2')
    expect(text(el)).not.toContain('STAR')
    await klick(el.querySelector('input[role=switch]')!)
    expect(text(el)).toContain('Fall f2')
    await drueck(el, /Fall f2/)
    expect(stand.verlauf).toEqual(['fall:f2'])
    await drueck(el, 'Übersicht')
    expect(schliesse).toHaveBeenCalledWith('interview')
    expect(text(el)).toContain('Fall f2') // der Schalter bleibt
  })
  it('sagt, wenn das Profil keine Fälle hat', async () => {
    const bundle = interviewpaket()
    bundle.cases = bundle.cases.slice(1)
    expect(text(await oeffne(undefined, { bundle }))).toContain('Für dieses Profil gibt es noch keine Fälle.')
  })
  it('Zeitlimit-Übungen: Interviewkapitel zuerst, Bestandenes und laufende Uhr gekennzeichnet', async () => {
    localStorage.setItem('cpp_zeitlimit', JSON.stringify({ z1: Date.now() - 1000 }))
    const el = await oeffne(undefined, { progress: passExercise(emptyProgress(), 'z13', T) })
    const zeilen = [...el.querySelectorAll('ol')][1].querySelectorAll('li')
    expect([...zeilen].map(text)).toEqual(['✓Übung z13K13 · 15 min · bestanden', 'Übung z1K1 · 15 min · Uhr läuft'])
  })
  it.each(['fall:weg', 'zeit:weg', 'zeit:u1', 'star'])('ersetzt %s durch die Übersicht', async (detail) => {
    const el = await oeffne(detail)
    expect([...new Set(stand.verlauf)]).toEqual(['- ersetzt'])
    expect(text(el)).toContain('Designfälle')
  })
  it('direkt geöffnet führt „Übersicht“ ohne Verlauf zurück', async () => {
    const el = await oeffne('frage')
    await drueck(el, 'Übersicht')
    expect(schliesse).not.toHaveBeenCalled()
    expect(stand.verlauf).toEqual(['- ersetzt'])
  })
})

describe('Fragen und Simulation', () => {
  it('baut den Prompt je Art aus Frage und Code', async () => {
    const el = await oeffne('frage')
    await drueck(el, 'Beispielfrage 2')
    expect(feld(el, 'Deine Frage').value).toBe('Beispielfrage 2')
    expect(await prompt(el)).toBe('FRAGE Hintergrund 1\n\nMeine Frage:\nBeispielfrage 2')
    await drueck(el, 'Code prüfen')
    await tippe(el, 'Dein Code', 'int x;')
    expect(finde(el, 'Beispielfrage 1')).toBeUndefined()
    expect(await prompt(el)).toBe('REVIEW Hintergrund 1\n\nMeine Frage:\nBeispielfrage 2\n\nMein Code:\n```cpp\nint x;\n```')
    await drueck(el, 'Vorbereitung')
    expect(await prompt(el)).toContain('VORBEREITUNG Rolle A Hintergrund 1')
  })
  it('kopiert Start-Prompt und Fazit-Anfrage', async () => {
    const kopiert = vi.fn(async () => {})
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText: kopiert } })
    const el = await oeffne('simulation')
    await drueck(el, 'Start-Prompt kopieren')
    expect(kopiert).toHaveBeenLastCalledWith(expect.stringMatching(/^SIMULATION Rolle A .*Start: Thema C$/s))
    await drueck(el, 'Fazit-Anfrage kopieren')
    expect(kopiert).toHaveBeenLastCalledWith('FAZIT Rolle A')
  })
  it.each(['frage', 'simulation'])('ohne Vorlagen im Paket schickt %s ins Profil', async (detail) => {
    const el = await oeffne(detail, { bundle: { ...interviewpaket(), prompts: undefined } })
    expect(text(el)).toContain('Lade die Inhalte im Profil neu')
    await drueck(el, 'Zum Profil')
    expect(stand.verlauf).toEqual(['profil:-'])
  })
})

describe('Designfall', () => {
  it('Leitfragen und Musterantwort erst nach Antippen, der Prompt ohne Musterantwort', async () => {
    const el = await oeffne('fall:f1')
    expect(text(el)).toContain('Aufgabe f1')
    for (const t of ['Leitfrage f1', 'Kriterium f1', 'MUSTER f1']) expect(text(el)).not.toContain(t)
    await drueck(el, 'Leitfragen und Rubrik')
    await drueck(el, 'Musterantwort')
    for (const t of ['Leitfrage f1', 'Kriterium f1', 'MUSTER f1']) expect(text(el)).toContain(t)
    await tippe(el, 'Dein Entwurf', 'Mein Weg')
    await drueck(el, 'Claude fragen')
    const p = await prompt(el)
    expect(p).toBe('FALL Rolle A Fall f1 Aufgabe f1 - Kriterium f1 Entwurf: Mein Weg')
  })
  it('behält den Entwurf je Fall', async () => {
    await tippe(await oeffne('fall:f1'), 'Dein Entwurf', 'Mein Weg')
    raeumeAufOhneSpeicher()
    expect(feld(await oeffne('fall:f1'), 'Dein Entwurf').value).toBe('Mein Weg')
    expect(feld(await oeffne('fall:f2'), 'Dein Entwurf').value).toBe('')
  })
  it('sagt, wenn sich der Entwurf nicht speichern lässt, und behält die Eingabe', async () => {
    const el = await oeffne('fall:f1')
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('voll', 'QuotaExceededError') })
    await tippe(el, 'Dein Entwurf', 'Mein Weg')
    expect(text(el.querySelector('[role=alert]')!)).toContain('ließ sich nicht speichern')
    expect(feld(el, 'Dein Entwurf').value).toBe('Mein Weg')
  })
})

describe('Mit Zeitlimit am iPhone', () => {
  const uhr = (el: Element) => text(el.querySelector('[role=timer]')!)
  const weiter = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms) })

  it('zeigt die Aufgabe erst mit dem Start, zählt und sagt den Ablauf einmal an', async () => {
    vi.useFakeTimers({ now: T, toFake: ['Date', 'setInterval', 'clearInterval'] })
    const el = await oeffne('zeit:z1')
    expect(text(el)).toContain('15 Minuten')
    expect(text(el)).not.toContain('Aufgabe z1')
    await drueck(el, 'Start')
    for (const t of ['Aufgabe z1', 'int z1;']) expect(text(el)).toContain(t)
    expect(uhr(el)).toBe('15:00 Restzeit von 15 min')
    await weiter(61_000)
    expect(uhr(el)).toBe('13:59 Restzeit von 15 min')
    expect(text(el.querySelector('[role=status]')!)).toBe('')
    await weiter(14 * 60_000)
    expect(uhr(el)).toBe('00:01 über der Zeit (15 min)')
    expect(text(el.querySelector('[role=status]')!)).toBe('Zeit abgelaufen. Du kannst weiterarbeiten.')
  })
  it('läuft nach einem Neustart weiter, räumt das Intervall auf und lässt sich nach Rückfrage zurücksetzen', async () => {
    vi.useFakeTimers({ now: T, toFake: ['Date', 'setInterval', 'clearInterval'] })
    await drueck(await oeffne('zeit:z1'), 'Start')
    raeumeAufOhneSpeicher()
    expect(vi.getTimerCount()).toBe(0)
    vi.setSystemTime(T.getTime() + 5 * 60_000)
    const el = await oeffne('zeit:z1')
    expect(uhr(el)).toBe('10:00 Restzeit von 15 min')
    await drueck(el, 'Neu beginnen')
    expect(uhr(el)).toBe('10:00 Restzeit von 15 min')
    await drueck(el, 'Ja, neu beginnen')
    expect(finde(el, 'Start')).toBeTruthy()
    expect(text(el)).not.toContain('Aufgabe z1')
  })
  it('sagt, wenn sich der Start nicht speichern lässt', async () => {
    const el = await oeffne('zeit:z1')
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('voll', 'QuotaExceededError') })
    await drueck(el, 'Start')
    expect(text(el.querySelector('[role=alert]')!)).toContain('Der Start ließ sich nicht speichern')
    expect(text(el)).toContain('Aufgabe z1')
  })
  it('merkt für den Mac vor und nimmt es zurück; Bestandenes braucht das nicht', async () => {
    const el = await oeffne('zeit:z1')
    await drueck(el, 'Start')
    await drueck(el, 'Für den Mac vormerken')
    expect(stand.progress.exercises.z1).toMatchObject({ passed: false, marked: true })
    await drueck(el, 'Vormerkung zurücknehmen')
    expect(stand.progress.exercises.z1.marked).toBe(false)
    const zwei = await oeffne('zeit:z1', { progress: passExercise(markExercise(emptyProgress(), 'z1', true, T), 'z1', T) })
    expect(finde(zwei, /vormerken/)).toBeUndefined()
    expect(text(zwei)).toContain('✓ Bestanden')
  })
})

/** Wie ein Neustart der App: alles weg bis auf den Speicher. */
function raeumeAufOhneSpeicher() {
  const inhalt = Object.entries({ ...localStorage })
  raeumeAuf()
  for (const [k, v] of inhalt) localStorage.setItem(k, v)
}
