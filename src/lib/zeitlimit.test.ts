import { afterEach, describe, expect, it, vi } from 'vitest'
import { anzeige, liesStart, loescheStart, merkeStart, restSekunden } from './zeitlimit'

const T = Date.parse('2027-01-01T10:00:00Z')
const STUNDE = 3_600_000
const roh = () => localStorage.getItem('cpp_zeitlimit')
afterEach(() => { vi.restoreAllMocks(); localStorage.clear() })

describe('Startzeitpunkt', () => {
  it('bleibt je Übung gespeichert und läuft nach einem Neustart weiter', () => {
    expect(liesStart('u1', T)).toBeNull()
    expect(merkeStart('u1', T)).toBe(true)
    expect(merkeStart('u2', T + 5_000)).toBe(true)
    expect(liesStart('u1', T + 60_000)).toBe(T)
    expect(liesStart('u2', T + 60_000)).toBe(T + 5_000)
  })
  it('verfällt nach zwölf Stunden und verschwindet beim nächsten Schreiben', () => {
    merkeStart('u1', T)
    expect(liesStart('u1', T + 12 * STUNDE - 1)).toBe(T)
    expect(liesStart('u1', T + 12 * STUNDE)).toBeNull()
    merkeStart('u2', T + 12 * STUNDE)
    expect(Object.keys(JSON.parse(roh()!))).toEqual(['u2'])
  })
  it('zurücksetzen löscht nur diese Übung', () => {
    merkeStart('u1', T)
    merkeStart('u2', T)
    loescheStart('u1', T)
    expect(liesStart('u1', T)).toBeNull()
    expect(liesStart('u2', T)).toBe(T)
  })
  it('ein Start in der Zukunft (Uhr verstellt) gilt nicht, eine kleine Korrektur schon', () => {
    merkeStart('u1', T)
    expect(liesStart('u1', T - 2_000)).toBe(T)
    expect(liesStart('u1', T - STUNDE)).toBeNull()
  })
  it('verträgt kaputten Inhalt', () => {
    for (const x of ['{', 'null', '[1]', '"x"', '{"u1":"x"}', '{"u1":null}']) {
      localStorage.setItem('cpp_zeitlimit', x)
      expect(liesStart('u1', T)).toBeNull()
    }
    expect(merkeStart('u1', T)).toBe(true)
    expect(liesStart('u1', T)).toBe(T)
  })
  it('meldet einen vollen Speicher', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('voll', 'QuotaExceededError') })
    expect(merkeStart('u1', T)).toBe(false)
    expect(() => loescheStart('u1', T)).not.toThrow()
  })
})

describe('Restzeit', () => {
  it('zählt ab dem Start und wird nach Ablauf negativ', () => {
    expect(restSekunden(T, 15, T)).toBe(900)
    expect(restSekunden(T, 15, T + 15 * 60_000)).toBe(0)
    expect(restSekunden(T, 15, T + 16 * 60_000)).toBe(-60)
    expect(restSekunden(T, 15, T - 2_000)).toBe(900)
  })
  it('zeigt mm:ss: Rest aufgerundet, Überzug abgerundet', () => {
    expect(anzeige(900)).toEqual({ zeit: '15:00', ueber: false })
    expect(anzeige(899.2)).toEqual({ zeit: '15:00', ueber: false })
    expect(anzeige(0.4)).toEqual({ zeit: '00:01', ueber: false })
    expect(anzeige(0)).toEqual({ zeit: '00:00', ueber: true })
    expect(anzeige(-61.9)).toEqual({ zeit: '01:01', ueber: true })
    expect(anzeige(-7_260)).toEqual({ zeit: '121:00', ueber: true })
  })
})
