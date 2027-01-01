import { describe, it, expect } from 'vitest'
import { parseHash, buildHash } from './route'

describe('Route', () => {
  it('liest die Bereiche', () => {
    for (const bereich of ['heute', 'lernen', 'interview', 'fortschritt', 'profil'] as const) {
      expect(parseHash(`#/${bereich}`)).toEqual({ bereich })
    }
  })
  it('Unbekanntes und Leeres führt zu Heute', () => {
    for (const h of ['', '#', '#/', '#/gibtsnicht', '#/lernen/a/b', 'lernen']) {
      expect(parseHash(h)).toEqual({ bereich: 'heute' })
    }
  })
  it('liest Lektion, Übung und Kapitelabschluss', () => {
    for (const detail of ['lesson:l_a1', 'exercise:u_a.1', 'summary:k-1']) {
      expect(parseHash(`#/lernen/${detail}`)).toEqual({ bereich: 'lernen', detail })
    }
  })
  it('liest die Adressen im Interview', () => {
    for (const detail of ['frage', 'simulation', 'star', 'fall:f_1', 'zeit:u_1']) {
      expect(parseHash(`#/interview/${detail}`)).toEqual({ bereich: 'interview', detail })
    }
    expect(parseHash('#/interview/fall:')).toEqual({ bereich: 'interview' })
  })
  it('verwirft ungültige Details', () => {
    expect(parseHash('#/lernen/quatsch')).toEqual({ bereich: 'lernen' })
    expect(parseHash('#/lernen/lesson:')).toEqual({ bereich: 'lernen' })
    expect(parseHash('#/heute/lesson:l_a1')).toEqual({ bereich: 'heute' })
  })
  it('buildHash ist die Umkehrung', () => {
    const route = { bereich: 'lernen', detail: 'lesson:l_a1' } as const
    expect(buildHash(route)).toBe('#/lernen/lesson:l_a1')
    expect(parseHash(buildHash(route))).toEqual(route)
    expect(buildHash({ bereich: 'profil' })).toBe('#/profil')
  })
})
