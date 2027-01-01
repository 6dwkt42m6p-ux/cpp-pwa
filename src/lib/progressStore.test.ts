import { describe, it, expect, afterEach, vi } from 'vitest'
import { oeffneLernstand, DEFEKT, VOR_IMPORT, PROGRESS_KEY } from './progressStore'
import { completeLesson, emptyProgress, markExercise } from './progress'
import { setToken } from './contentStore'
import { TEST_TOKEN } from './testdaten'

const T = new Date('2026-03-01T10:00:00.000Z')
const fertig = (id: string) => (p: ReturnType<typeof emptyProgress>) => completeLesson(p, id, T)
const text = (...ids: string[]) => JSON.stringify(ids.reduce((p, id) => completeLesson(p, id, T), emptyProgress()))
const gespeichert = () => JSON.parse(localStorage.getItem(PROGRESS_KEY)!)
const lektionen = (p: { lessons: object }) => Object.keys(p.lessons)
const unter = (praefix: string) => Object.keys(localStorage).filter(k => k.startsWith(praefix))
/** Was der Browser im anderen Fenster auslöst. */
const ereignis = (key: string | null = PROGRESS_KEY) => window.dispatchEvent(new StorageEvent('storage', { key }))

let offen: (() => void)[] = []
function oeffne() {
  const l = oeffneLernstand()
  const gemeldet = vi.fn()
  offen.push(l.subscribe(gemeldet))
  return Object.assign(l, { gemeldet })
}
/** Speicher voll: nur Schreiben scheitert. */
function speicherVoll(nur: (key: string) => boolean = () => true) {
  const echt = Storage.prototype.setItem
  return vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, k, v) {
    if (nur(k)) throw new DOMException('voll', 'QuotaExceededError')
    echt.call(this, k, v)
  })
}

afterEach(() => { offen.forEach(f => f()); offen = []; vi.restoreAllMocks(); localStorage.clear() })

describe('Speichern', () => {
  it('Öffnen allein schreibt nichts; eine Änderung ist sofort gespeichert und gemeldet', () => {
    const l = oeffne()
    expect(localStorage).toHaveLength(0)
    l.update(fertig('l_a1'))
    expect(lektionen(gespeichert())).toEqual(['l_a1'])
    expect(l.stand().progress).toEqual(gespeichert())
    expect(l.gemeldet).toHaveBeenCalledOnce()
    expect(l.stand()).toBe(l.stand())
  })
  it('Änderung ohne Wirkung schreibt und meldet nicht', () => {
    const l = oeffne()
    l.update(p => p)
    expect(localStorage).toHaveLength(0)
    expect(l.gemeldet).not.toHaveBeenCalled()
  })
  it('ein unlesbares Ergebnis wird nie gespeichert', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const l = oeffne()
    l.update(fertig('l_a1'))
    l.update(p => ({ ...p, cards: { c: { box: NaN, due: 'x', updatedAt: '' } } }))
    expect(gespeichert().cards).toEqual({})
    expect(l.stand().problem).toBe('ungueltig')
  })
})

describe('Zwei Fenster', () => {
  it('überschreiben sich nicht mit altem Stand', () => {
    const a = oeffne(), b = oeffne()
    a.update(fertig('l_a1'))
    b.update(fertig('l_a2'))
    expect(lektionen(gespeichert())).toEqual(['l_a1', 'l_a2'])
    ereignis()
    expect(lektionen(a.stand().progress)).toEqual(['l_a1', 'l_a2'])
  })
  it('geleerter Speicher vernichtet den Stand im offenen Fenster nicht', () => {
    const l = oeffne()
    l.update(fertig('l_a1'))
    localStorage.clear()
    ereignis(null)
    expect(lektionen(gespeichert())).toEqual(['l_a1'])
    localStorage.clear()
    l.update(fertig('l_a2'))
    expect(lektionen(gespeichert())).toEqual(['l_a1', 'l_a2'])
  })
  it('im Betrieb beschädigter Speicher: sichern, mit dem guten Stand weiter', () => {
    const l = oeffne()
    l.update(fertig('l_a1'))
    localStorage.setItem(PROGRESS_KEY, '{kaputt')
    l.update(fertig('l_a2'))
    expect(lektionen(gespeichert())).toEqual(['l_a1', 'l_a2'])
    expect(unter(DEFEKT).map(k => localStorage.getItem(k))).toEqual(['{kaputt'])
  })
})

describe('Kaputter Stand', () => {
  it.each(['{kaputt', '', '{"v":2}'])('%j wird gesichert und gemeldet, auch nach Neustart', roh => {
    localStorage.setItem(PROGRESS_KEY, roh)
    for (const l of [oeffne(), oeffne()]) {
      expect(l.stand().progress).toEqual(emptyProgress())
      expect(l.stand().sicherungen).toMatchObject([{ art: 'defekt' }])
    }
    expect(unter(DEFEKT).map(k => localStorage.getItem(k))).toEqual([roh])
  })
  it('zwei Schäden zur selben Zeit behalten beide Sicherungen', () => {
    vi.useFakeTimers({ now: T })
    for (const roh of ['{a', '{b']) { localStorage.setItem(PROGRESS_KEY, roh); oeffne() }
    expect(unter(DEFEKT).map(k => localStorage.getItem(k)).sort()).toEqual(['{a', '{b'])
    vi.useRealTimers()
  })
  it('lässt er sich nicht sichern, wird nichts überschrieben, aber weitergearbeitet', () => {
    localStorage.setItem(PROGRESS_KEY, '{kaputt')
    const voll = speicherVoll(k => k.startsWith(DEFEKT))
    const l = oeffne()
    l.update(fertig('l_a1'))
    expect(localStorage.getItem(PROGRESS_KEY)).toBe('{kaputt')
    expect(l.stand()).toMatchObject({ problem: 'defekt_blockiert', sicherungen: [{ key: PROGRESS_KEY, art: 'defekt' }] })
    expect(lektionen(l.stand().progress)).toEqual(['l_a1'])
    voll.mockRestore()
    l.update(fertig('l_a2'))
    expect(lektionen(gespeichert())).toEqual(['l_a1', 'l_a2'])
    expect(l.stand().problem).toBeNull()
  })
  it('Sicherung lässt sich lesen und löschen', () => {
    localStorage.setItem(PROGRESS_KEY, '{kaputt')
    const l = oeffne()
    const [s] = l.stand().sicherungen
    expect(l.liesSicherung(s.key)).toBe('{kaputt')
    l.loescheSicherung(s.key)
    expect(l.stand().sicherungen).toEqual([])
  })
})

describe('Speicher voll', () => {
  it('meldet es, arbeitet weiter und holt alles nach, ohne das andere Fenster zu überschreiben', () => {
    const l = oeffne()
    l.update(fertig('l_a1'))
    const voll = speicherVoll()
    l.update(fertig('l_a2'))
    l.update(p => markExercise(p, 'u_a1', true, T))
    expect(l.stand().problem).toBe('voll')
    expect(lektionen(l.stand().progress)).toEqual(['l_a1', 'l_a2'])
    expect(lektionen(gespeichert())).toEqual(['l_a1'])
    voll.mockRestore()
    localStorage.setItem(PROGRESS_KEY, text('l_a1', 'l_fremd'))
    ereignis()
    expect(lektionen(l.stand().progress)).toEqual(['l_a1', 'l_fremd', 'l_a2'])
    l.erneutSpeichern()
    expect(lektionen(gespeichert())).toEqual(['l_a1', 'l_fremd', 'l_a2'])
    expect(gespeichert().exercises.u_a1.marked).toBe(true)
    expect(l.stand().problem).toBeNull()
  })
  it('gesperrter Speicher wirft nicht', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new DOMException('gesperrt', 'SecurityError') })
    speicherVoll()
    const l = oeffne()
    l.update(fertig('l_a1'))
    expect(lektionen(l.stand().progress)).toEqual(['l_a1'])
    expect(l.stand().problem).toBe('voll')
  })
})

describe('Export und Import', () => {
  it('Export enthält den Stand ohne offene Einheit und ohne Token', () => {
    setToken(TEST_TOKEN)
    const l = oeffne()
    l.update(p => ({ ...completeLesson(p, 'l_a1', T), openUnit: {
      unit_id: 'e1', card_ids: [], lesson_id: 'l_a1', lesson_reason: null, exercise_id: null, signature: ['2026-03-01'] } }))
    expect(l.exportText()).not.toContain(TEST_TOKEN)
    expect(JSON.parse(l.exportText())).toEqual({ ...l.stand().progress, openUnit: null })
  })
  it('sichert vor dem Ersetzen den alten Stand, auch Ungespeichertes', () => {
    const l = oeffne()
    const voll = speicherVoll()
    l.update(fertig('l_alt'))
    voll.mockRestore()
    l.importiere(text('l_neu'))
    expect(lektionen(gespeichert())).toEqual(['l_neu'])
    expect(lektionen(JSON.parse(localStorage.getItem(unter(VOR_IMPORT)[0])!))).toEqual(['l_alt'])
    expect(l.stand()).toMatchObject({ problem: null, sicherungen: [{ art: 'vor_import' }] })
  })
  it.each(['', '{', 'null', '{"v":1}', '[]'])('lehnt %j ab und ändert nichts', roh => {
    const l = oeffne()
    l.update(fertig('l_alt'))
    expect(() => l.importiere(roh)).toThrow(/Datei/)
    expect(lektionen(gespeichert())).toEqual(['l_alt'])
    expect(unter(VOR_IMPORT)).toEqual([])
  })
  it('nennt eine neuere Fassung beim Namen', () => {
    expect(() => oeffne().importiere(JSON.stringify({ ...emptyProgress(), v: 2 }))).toThrow(/neuere/)
  })
  it.each([VOR_IMPORT, PROGRESS_KEY])('scheitert das Schreiben (%s), bleibt alles beim Alten', wo => {
    const l = oeffne()
    l.update(fertig('l_alt'))
    speicherVoll(k => wo === PROGRESS_KEY ? k === wo : k.startsWith(wo))
    expect(() => l.importiere(text('l_neu'))).toThrow(/Speicher/)
    expect(lektionen(gespeichert())).toEqual(['l_alt'])
    expect(lektionen(l.stand().progress)).toEqual(['l_alt'])
    expect(unter(VOR_IMPORT)).toEqual([])
  })
})
