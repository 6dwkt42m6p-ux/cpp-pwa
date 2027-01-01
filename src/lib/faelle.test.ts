import { afterEach, describe, expect, it, vi } from 'vitest'
import { ladeEntwurf, speichereEntwurf } from './faelle'

afterEach(() => { vi.restoreAllMocks(); localStorage.clear() })

describe('Entwürfe zu Designfällen', () => {
  it('bleiben je Fall gespeichert; leer entfernt den Eintrag', () => {
    expect(ladeEntwurf('f1')).toBe('')
    expect(speichereEntwurf('f1', 'Mein Entwurf')).toBe(true)
    speichereEntwurf('f2', 'Anderer')
    expect(ladeEntwurf('f1')).toBe('Mein Entwurf')
    speichereEntwurf('f1', '')
    expect(JSON.parse(localStorage.getItem('cpp_faelle')!)).toEqual({ f2: 'Anderer' })
  })
  it('kaputter Inhalt zählt als leer, Lesbares bleibt beim Speichern erhalten', () => {
    for (const x of ['{', 'null', '[1]', '7']) {
      localStorage.setItem('cpp_faelle', x)
      expect(ladeEntwurf('f1')).toBe('')
      expect(speichereEntwurf('f1', 'neu')).toBe(true)
      expect(ladeEntwurf('f1')).toBe('neu')
    }
    localStorage.setItem('cpp_faelle', '{"f1":5,"f2":"bleibt"}')
    expect(ladeEntwurf('f1')).toBe('')
    speichereEntwurf('f1', 'neu')
    expect(ladeEntwurf('f2')).toBe('bleibt')
  })
  it('nimmt keine geerbten Namen für Entwürfe', () => { expect(ladeEntwurf('constructor')).toBe('') })
  it('meldet einen vollen Speicher', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('voll', 'QuotaExceededError') })
    expect(speichereEntwurf('f1', 'x')).toBe(false)
  })
})
