import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest'
import { baueAbgleich } from './abgleich'
import { githubGegenstelle } from './gegenstelle'
import { mergeProgress } from './merge'
import { answerCard, completeLesson, emptyProgress, markExercise, setOpenUnit, setSettings } from './progress'
import { oeffneLernstand, PROGRESS_KEY, type Aenderung } from './progressStore'
import { antwort, stubGithub, TEST_TOKEN } from './testdaten'
import type { Progress } from './types'

const T = new Date('2026-03-01T10:00:00.000Z')
const fertig = (id: string, now = T): Aenderung => p => completeLesson(p, id, now)
const lektionen = (p: Progress) => Object.keys(p.lessons).sort()
const MIN = 60_000

let github: ReturnType<typeof stubGithub>
let enden: (() => void)[]

/** Ein anderes Gerät: eigener Speicher. Der echte teilt sich im Test einen localStorage und dient für zwei Fenster. */
function speicher() {
  let stand = { progress: emptyProgress(), problem: null, sicherungen: [] }
  const hoerer = new Set<() => void>()
  return {
    stand: () => stand, erneutSpeichern() {},
    subscribe(f: () => void) { hoerer.add(f); return () => { hoerer.delete(f) } },
    update(f: Aenderung) {
      const progress = f(stand.progress)
      if (progress === stand.progress) return
      stand = { ...stand, progress }
      hoerer.forEach(g => g())
    },
  }
}
function geraet(name: string, lernstand: ReturnType<typeof speicher> = speicher()) {
  const ab = baueAbgleich({ name, gegenstelle: githubGegenstelle(() => TEST_TOKEN), lernstand, ruheMs: 5_000, fehlerMs: 5_000, fehlerMaxMs: 15 * MIN })
  return { ...lernstand, ab, p: () => lernstand.stand().progress,
    an() { const ende = ab.starte(); enden.push(ende); return ende } }
}
const warte = (ms = 0) => vi.advanceTimersByTimeAsync(ms)
const dort = () => JSON.parse(github.datei!.text) as Progress
const schreiben = () => github.abrufe.filter(a => a === 'PUT').length
function sichtbar(wert: 'visible' | 'hidden') {
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(wert)
  document.dispatchEvent(new Event('visibilitychange'))
}

beforeEach(() => { vi.useFakeTimers({ now: T }); enden = []; github = stubGithub() })
afterEach(() => { enden.forEach(f => f()); vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); localStorage.clear() })

describe('Zwei Geräte', () => {
  it('beide haben am Ende alles, ohne weitere Abrufe', async () => {
    const a = geraet('a'), b = geraet('b')
    a.update(fertig('ä1')); b.update(fertig('b1'))
    b.update(p => answerCard(p, 'c', true, '2026-03-01', T))
    a.an(); b.an()
    await warte(MIN)
    sichtbar('visible')
    await warte(MIN)
    expect(lektionen(a.p())).toEqual(['b1', 'ä1'])
    expect(mergeProgress(a.p(), b.p())).toBe(a.p())
    expect(mergeProgress(b.p(), a.p())).toBe(b.p())
    expect(mergeProgress(dort(), a.p())).toEqual(dort())
    expect(a.ab.stand()).toMatchObject({ ausstehend: false, laeuft: false, fehler: null })
    const ruhig = github.abrufe.length
    await warte(120 * MIN)
    expect(github.abrufe).toHaveLength(ruhig)
  })
  it('leeres Gerät legt nichts an', async () => {
    const a = geraet('a')
    a.an()
    await warte(MIN)
    expect(github.abrufe).toEqual(['GET'])
    expect(a.ab.stand()).toMatchObject({ ausstehend: false, fehler: null })
  })
  it('die offene Einheit verlässt das Gerät nicht und kommt nicht von dort', async () => {
    const einheit = (unit_id: string) => ({ unit_id, card_ids: [], lesson_id: 'x', lesson_reason: null, exercise_id: null, signature: ['2026-03-01'] as [string] })
    github.setze(JSON.stringify(setOpenUnit(fertig('fern')(emptyProgress()), einheit('fremd'))))
    const a = geraet('a')
    a.update(p => setOpenUnit(fertig('a1')(p), einheit('eigene')))
    a.an()
    await warte()
    expect(a.p().openUnit?.unit_id).toBe('eigene')
    expect(dort().openUnit).toBeNull()
    const ruhig = github.abrufe.length
    a.update(p => setOpenUnit(p, null))
    await warte(MIN)
    expect(github.abrufe).toHaveLength(ruhig)
  })
  it('Uhr eine Stunde falsch: die spätere Änderung des anderen Geräts gewinnt nach dem Abgleich', async () => {
    const a = geraet('a'), b = geraet('b')
    a.update(p => markExercise(p, 'u', true, new Date(T.getTime() + 60 * MIN)))
    a.update(p => setSettings(p, { tellerrand_pct: 40 }, new Date(T.getTime() + 60 * MIN)))
    a.an(); await warte()
    b.an(); await warte()
    b.update(p => markExercise(p, 'u', false, T))
    b.update(p => setSettings(p, { tellerrand_pct: 10 }, T))
    await warte(6_000)
    await a.ab.jetzt()
    expect(a.p().exercises.u.marked).toBe(false)
    expect(a.p().settings.tellerrand_pct).toBe(10)
  })
})

describe('Gleichzeitiges Schreiben', () => {
  it('liest neu, führt zusammen und verliert keine Seite', async () => {
    const a = geraet('a')
    a.update(fertig('a1'))
    github.stoere = (art, wann) => {
      if (art !== 'PUT' || wann !== 'vor') return
      github.stoere = null
      github.setze(JSON.stringify(fertig('b1')(emptyProgress())))
    }
    a.an()
    await warte(2_000)
    expect(lektionen(dort())).toEqual(['a1', 'b1'])
    expect(lektionen(a.p())).toEqual(['a1', 'b1'])
    expect(github.abrufe).toEqual(['GET', 'PUT', 'GET', 'PUT'])
  })
  it('gibt nach fünf Versuchen auf und versucht es später wieder', async () => {
    const a = geraet('a')
    a.update(fertig('a1'))
    github.stoere = (art, wann) => art === 'PUT' && wann === 'vor' ? antwort('{}', 409) : undefined
    a.an()
    await warte(4_000)
    expect(schreiben()).toBe(5)
    expect(a.ab.stand()).toMatchObject({ ausstehend: true, fehler: { art: 'geaendert' } })
    github.stoere = null
    await warte(10_000)
    expect(lektionen(dort())).toEqual(['a1'])
  })
  it('zwei Fenster mit gemeinsamem Speicher: alles kommt an, ein Inhalt nur einmal', async () => {
    const a = geraet('github', oeffneLernstand() as never), b = geraet('github', oeffneLernstand() as never)
    a.an(); b.an()
    await warte()
    const melde = () => window.dispatchEvent(new StorageEvent('storage', { key: PROGRESS_KEY }))
    a.update(fertig('a1')); melde()
    b.update(fertig('b1')); melde()
    await warte(MIN)
    expect(lektionen(dort())).toEqual(['a1', 'b1'])
    expect(lektionen(a.p())).toEqual(['a1', 'b1'])
    expect(schreiben()).toBeLessThanOrEqual(2)
    expect(JSON.parse(localStorage.getItem(PROGRESS_KEY)!)).toEqual(a.p())
    const ruhig = github.abrufe.length
    await warte(60 * MIN)
    expect(github.abrufe).toHaveLength(ruhig)
  })
  it.each([['fern'], []])('ein anderes Fenster schreibt während des Lesens: dessen Stand gilt (dort: %s)', async (...fern: string[]) => {
    const l = oeffneLernstand()
    const a = geraet('github', l as never)
    l.update(fertig('a1'))
    if (fern.length) github.setze(JSON.stringify(fertig('fern')(emptyProgress())))
    github.stoere = (art, wann) => { // das storage-Ereignis ist noch unterwegs
      if (art === 'GET' && wann === 'vor') localStorage.setItem(PROGRESS_KEY, JSON.stringify(fertig('b1')(l.stand().progress)))
    }
    a.an()
    await warte()
    expect(lektionen(JSON.parse(localStorage.getItem(PROGRESS_KEY)!))).toEqual(['a1', 'b1', ...fern])
    expect(lektionen(dort())).toEqual(['a1', 'b1', ...fern])
  })
})

describe('Änderung während des Laufs', () => {
  it.each(['GET', 'PUT'])('beim %s: geht nicht verloren und wird nachgereicht', async wo => {
    const a = geraet('a')
    a.update(fertig('a1'))
    github.stoere = (art, wann) => {
      if (art !== wo || wann !== 'nach') return
      github.stoere = null
      a.update(fertig('a2'))
    }
    a.an()
    await warte(6_000)
    expect(lektionen(dort())).toEqual(['a1', 'a2'])
    expect(a.ab.stand().ausstehend).toBe(false)
  })
})

describe('Fehler', () => {
  it.each(['vor', 'nach'])('Netz bricht beim Schreiben ab, %s der Ausführung: Stand bleibt, ein Commit', async wann => {
    const a = geraet('a')
    a.update(fertig('a1'))
    github.stoere = (art, w) => { if (art === 'PUT' && w === wann) { github.stoere = null; throw new TypeError('weg') } }
    a.an()
    await warte()
    expect(a.ab.stand()).toMatchObject({ ausstehend: true, fehler: { art: 'offline' } })
    await warte(5_000)
    expect(a.ab.stand()).toMatchObject({ ausstehend: false, fehler: null })
    expect(lektionen(dort())).toEqual(['a1'])
    expect(github.datei!.sha).toBe('s1')
  })
  it.each([
    ['{kaputt', 'format'], ['', 'format'], ['{"v":1}', 'format'], ['null', 'format'], [JSON.stringify({ ...emptyProgress(), v: 2 }), 'version'],
  ])('fremder Stand %j wird nie überschrieben', async (text, art) => {
    github.setze(text)
    const a = geraet('a')
    a.update(fertig('a1'))
    a.an()
    await warte(30 * MIN)
    await a.ab.jetzt()
    expect(schreiben()).toBe(0)
    expect(github.datei!.text).toBe(text)
    expect(lektionen(a.p())).toEqual(['a1'])
    expect(a.ab.stand()).toMatchObject({ ausstehend: true, fehler: { art } })
  })
  it.each([401, 403, 429, 500])('Lesen scheitert mit %s: nie schreiben', async status => {
    const a = geraet('a')
    a.update(fertig('a1'))
    github.stoere = () => antwort('', status)
    a.an()
    await warte(MIN)
    expect(schreiben()).toBe(0)
    expect(a.ab.stand().ausstehend).toBe(true)
  })
  it('wachsender Abstand, kein Dauerfeuer, auch nicht durch ständige Anlässe', async () => {
    const a = geraet('a')
    a.update(fertig('a1'))
    github.stoere = () => { throw new TypeError('weg') }
    a.an()
    for (let i = 0; i < 360; i++) { await warte(10_000); window.dispatchEvent(new Event('focus')) } // eine Stunde
    expect(github.abrufe.length).toBeLessThan(16)
    expect(github.abrufe.length).toBeGreaterThan(5)
    github.stoere = null
    window.dispatchEvent(new Event('online'))
    await warte()
    expect(lektionen(dort())).toEqual(['a1'])
  })
  it('fehlende Rechte: kein Nachfragen von selbst; Fremdes kommt trotzdem an, „Jetzt“ wirkt sofort', async () => {
    github.setze(JSON.stringify(fertig('fern')(emptyProgress())))
    github.stoere = art => art === 'PUT' ? antwort('{}', 403) : undefined
    const a = geraet('a')
    a.update(fertig('a1'))
    a.an()
    await warte(60 * MIN)
    expect(schreiben()).toBe(1)
    expect(a.ab.stand()).toMatchObject({ ausstehend: true, fehler: { art: 'nurLesen' } })
    expect(lektionen(a.p())).toEqual(['a1', 'fern'])
    github.stoere = null
    await a.ab.jetzt()
    expect(lektionen(dort())).toEqual(['a1', 'fern'])
    expect(a.ab.stand()).toMatchObject({ ausstehend: false, fehler: null })
  })
  it('hält die Wartezeit von GitHub ein', async () => {
    const a = geraet('a')
    github.stoere = () => antwort('', 429, { 'retry-after': '600' })
    a.an()
    await warte(9 * MIN)
    expect(github.abrufe).toHaveLength(1)
    await warte(2 * MIN)
    expect(github.abrufe).toHaveLength(2)
  })
  it('voller Speicher: gleicht trotzdem ab, ohne sich im Kreis zu drehen', async () => {
    const echt = Storage.prototype.setItem
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('voll', 'QuotaExceededError') })
    const a = geraet('github', oeffneLernstand() as never)
    a.update(fertig('a1'))
    github.setze(JSON.stringify(fertig('fern')(emptyProgress())))
    a.an()
    await warte(60 * MIN)
    expect(lektionen(dort())).toEqual(['a1', 'fern'])
    expect(github.abrufe).toEqual(['GET', 'PUT'])
    expect(a.ab.stand().ausstehend).toBe(false)
    Storage.prototype.setItem = echt
  })
})

describe('Auslöser', () => {
  it('fünf Sekunden nach der letzten Änderung, zusammengefasst; ohne Änderung kein Abruf', async () => {
    const a = geraet('a')
    a.an()
    await warte()
    a.update(fertig('a1'))
    await warte(4_000)
    a.update(fertig('a2'))
    await warte(4_900)
    expect(github.abrufe).toEqual(['GET'])
    expect(a.ab.stand().ausstehend).toBe(true)
    await warte(200)
    expect(github.abrufe).toEqual(['GET', 'GET', 'PUT'])
    await warte(60 * MIN)
    expect(github.abrufe).toHaveLength(3)
  })
  it('beim Verbergen sofort, aber nur mit Änderungen; bei Rückkehr immer', async () => {
    const a = geraet('a')
    a.an()
    await warte(MIN)
    sichtbar('hidden')
    await warte()
    expect(github.abrufe).toHaveLength(1)
    a.update(fertig('a1'))
    sichtbar('hidden')
    await warte()
    expect(schreiben()).toBe(1)
    github.setze(JSON.stringify(fertig('fern')(dort())))
    await warte(MIN)
    sichtbar('visible')
    window.dispatchEvent(new Event('focus'))
    await warte()
    expect(lektionen(a.p())).toEqual(['a1', 'fern'])
    expect(github.abrufe.filter(x => x === 'GET')).toHaveLength(3)
  })
  it('nach einem Neustart ohne Netz: Ausstehendes bleibt sichtbar, Abgeglichenes gilt weiter', async () => {
    const l = speicher()
    const a = geraet('a', l)
    a.update(fertig('a1'))
    const ende = a.an()
    await warte()
    ende()
    const zuletzt = a.ab.stand().zuletzt
    github.stoere = () => { throw new TypeError('weg') }
    expect(geraet('a', l).ab.stand()).toMatchObject({ ausstehend: false, zuletzt })
    l.update(fertig('a2'))
    const neu = geraet('a', l)
    neu.an()
    await warte()
    expect(neu.ab.stand()).toMatchObject({ ausstehend: true, zuletzt, fehler: { art: 'offline' } })
  })
  it('nach dem Ende ändert und schreibt ein noch laufender Abruf nichts', async () => {
    github.setze(JSON.stringify(fertig('fern')(emptyProgress())))
    const a = geraet('a')
    a.update(fertig('a1'))
    a.an()()
    await warte(60 * MIN)
    expect(schreiben()).toBe(0)
    expect(lektionen(a.p())).toEqual(['a1'])
    expect(a.ab.stand().laeuft).toBe(false)
  })
})
