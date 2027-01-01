import { act, StrictMode, useState } from 'react'
import { describe, it, expect, afterEach, vi } from 'vitest'
import { zeige, raeumeAuf, stubMedia, klick } from '../../test-hilfen'
import { completeLesson, emptyProgress, passExercise, setPlacement } from '../../lib/progress'
import type { Bundle, Progress } from '../../lib/types'
import type { AppState } from '../../lib/useAppState'
import type { Route } from '../shell/route'
import { lernpaket } from '../lernen/testpaket'
import Fortschritt from './Fortschritt'

const jetzt = new Date('2027-01-01T10:00:00Z')
const gehe = vi.fn<(r: Route) => void>()
let stand: Progress

function Rahmen({ start, bundle }: { start: Progress; bundle: Bundle }) {
  const [progress, setProgress] = useState(start)
  const update = (f: (p: Progress) => Progress) => setProgress(p => (stand = f(p)))
  return <Fortschritt app={{ progress, update } as unknown as AppState} bundle={bundle} route={{ bereich: 'fortschritt' }}
    gehe={gehe} schliesse={() => {}} darstellung="dunkel" waehleDarstellung={() => {}} />
}

async function oeffne({ progress = emptyProgress(), breit = false, bundle = lernpaket() } = {}) {
  stubMedia(q => breit && q.includes('900px'))
  stand = progress
  return zeige(<StrictMode><Rahmen start={progress} bundle={bundle} /></StrictMode>)
}

const knopf = (el: Element, name: RegExp) => {
  const b = [...el.querySelectorAll('button')].find(x => name.test(x.textContent ?? ''))
  if (!b) throw new Error(`Knopf fehlt: ${name}`)
  return b
}
const text = (el: Element) => el.textContent ?? ''
const kennzahlen = (el: Element) => [...el.querySelectorAll('.ct-kennzahl')].map(k => text(k))

const halb = () => passExercise(completeLesson(completeLesson(emptyProgress(), 'a', jetzt), 'b', jetzt), 'u1', jetzt)
const alles = () => ['c', 'd'].reduce((p, id) => completeLesson(p, id, jetzt), passExercise(halb(), 'u2', jetzt))

afterEach(() => { raeumeAuf(); gehe.mockClear(); vi.useRealTimers() })

describe('Gesamtstand', () => {
  it('zeigt Prozent, Schwerpunkt und Kennzahlen', async () => {
    vi.useFakeTimers({ now: jetzt, toFake: ['Date'] })
    const el = await oeffne({ progress: halb() })
    expect(text(el)).toContain('50 %')
    expect(text(el)).toContain('Schwerpunkt Profil A')
    expect(kennzahlen(el)).toEqual(['1Tag Serie', '2/4Lektionen', '1/2Übungen', '0Einheiten'])
  })
  it('führt mit „Weitermachen“ zum nächsten offenen Schritt', async () => {
    const el = await oeffne({ progress: halb() })
    await klick(knopf(el, /^Weitermachen$/))
    expect(gehe).toHaveBeenCalledWith({ bereich: 'lernen', detail: 'lesson:c' })
  })
  it('sagt es, wenn alles geschafft ist', async () => {
    const el = await oeffne({ progress: alles() })
    expect(text(el)).toContain('Alle Lektionen und Übungen sind geschafft.')
    expect(text(el)).toContain('100 %')
    expect(() => knopf(el, /^Weitermachen$/)).toThrow()
  })
})

describe('Kapitel', () => {
  it('zeigt Stand je Kapitel und öffnet den Einstieg unter Lernen', async () => {
    const el = await oeffne({ progress: halb() })
    expect(text(knopf(el, /Kapitel 1/))).toContain('2/2 Lektionen · 1/1 Übungen')
    expect(text(knopf(el, /Kapitel 1/))).toContain('fertig')
    await klick(knopf(el, /Kapitel 3/))
    expect(gehe).toHaveBeenCalledWith({ bereich: 'lernen', detail: 'lesson:d' })
  })
  it('kennzeichnet vollständig Eingestuftes', async () => {
    const el = await oeffne({ progress: setPlacement(emptyProgress(), { cpp: 1 }, jetzt) })
    expect(text(knopf(el, /Kapitel 2/))).toContain('eingestuft')
    expect(text(knopf(el, /Kapitel 1/))).not.toContain('eingestuft')
  })
})

describe('Skill-Matrix', () => {
  it('ist breit eine Tabelle, schmal eine Liste, und nennt den Schwerpunkt als Text', async () => {
    const breit = await oeffne({ breit: true, progress: halb() })
    const zeile = [...breit.querySelectorAll('tbody tr')].find(r => text(r).startsWith('C++'))!
    expect(text(zeile)).toContain('Schwerpunkt')
    expect([...zeile.querySelectorAll('td')].map(text)).toEqual(['1 %', '2', '50 %', '2/4', '0', '1/2', '0/0'])
    raeumeAuf()
    const schmal = await oeffne({ progress: halb() })
    expect(schmal.querySelector('table')).toBeNull()
    const eintrag = [...schmal.querySelectorAll('.ct-thema')].find(r => text(r).startsWith('C++'))!
    expect(text(eintrag)).toContain('Schwerpunkt')
    expect(text(eintrag)).toContain('Lektionen 2/4')
  })
})

describe('Konzepte', () => {
  it('hakt an, zählt und speichert', async () => {
    const el = await oeffne()
    expect(text(el)).toContain('0/1 Konzepte sicher')
    await act(async () => el.querySelector<HTMLInputElement>('input[type=checkbox]')!.click())
    expect(stand.concepts.b_a.checked).toBe(true)
    expect(text(el)).toContain('1/1 Konzepte sicher')
  })
})

describe('Nachschlagen', () => {
  it('rendert Inhalte erst beim Aufklappen', async () => {
    const el = await oeffne({ bundle: { ...lernpaket(), comparisons: [['ALT', 'NEU']] } })
    expect(el.querySelector('.ct-code')).toBeNull()
    expect(text(el)).not.toContain('ALT')
    await klick(knopf(el, /Kurzvergleich/))
    expect(text(el)).toContain('ALT')
    await klick(knopf(el, /Spickzettel/))
    expect([...el.querySelectorAll('.ct-code code')].map(text)).toEqual(['int c;', 'auto cpp{1};', 'py = 1', 'auto neu{2};'])
    expect(text(el)).toContain('Lektion a')
  })
  it('zeigt mit einem alten Paket keinen leeren Kurzvergleich', async () => {
    expect(text(await oeffne())).not.toContain('Kurzvergleich')
  })
})
