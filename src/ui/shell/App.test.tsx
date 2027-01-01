import { describe, it, expect, afterEach, beforeEach } from 'vitest'
import { zeige, raeumeAuf, stubMedia, klick } from '../../test-hilfen'
import App from './App'

const aktiv = (el: Element) => [...el.querySelectorAll('[aria-current="page"]')].map(k => k.getAttribute('aria-label') ?? k.textContent)
const knopf = (el: Element, name: string) =>
  [...el.querySelectorAll('button')].find(b => (b.getAttribute('aria-label') ?? b.textContent) === name)!

beforeEach(() => stubMedia(() => false))
afterEach(raeumeAuf)

describe('Rahmen schmal', () => {
  it('Leiste unten mit vier Bereichen, Profil als runder Knopf', async () => {
    const el = await zeige(<App />)
    expect([...el.querySelectorAll('.ct-leiste button')].map(b => b.textContent))
      .toEqual(['Heute', 'Lernen', 'Interview', 'Fortschritt'])
    expect(el.querySelector('.ct-menue')).toBeNull()
    expect(knopf(el, 'Profil').className).toBe('ct-rund')
  })
  it('markiert genau den aktiven Menüpunkt und ändert Adresse und Titel', async () => {
    const el = await zeige(<App />)
    expect(aktiv(el)).toEqual(['Heute'])
    await klick(knopf(el, 'Lernen'))
    expect(aktiv(el)).toEqual(['Lernen'])
    expect(window.location.hash).toBe('#/lernen')
    expect(el.querySelector('h1')!.textContent).toBe('Lernen')
    await klick(knopf(el, 'Profil'))
    expect(aktiv(el)).toEqual(['Profil'])
  })
  it('startet auf der Adresse', async () => {
    window.history.replaceState(null, '', '/#/fortschritt')
    const el = await zeige(<App />)
    expect(aktiv(el)).toEqual(['Fortschritt'])
  })
  it('bietet ohne Inhaltspaket in jedem Bereich außer Profil die Einrichtung an', async () => {
    for (const bereich of ['heute', 'lernen', 'interview', 'fortschritt']) {
      window.history.replaceState(null, '', `/#/${bereich}`)
      const el = await zeige(<App />)
      expect(el.querySelector('main')!.textContent).toContain('App einrichten')
      raeumeAuf()
    }
  })
})

describe('Rahmen breit', () => {
  it('Menü links statt Leiste', async () => {
    stubMedia(q => q.includes('900px'))
    const el = await zeige(<App />)
    expect(el.querySelector('.ct-leiste')).toBeNull()
    expect(el.querySelectorAll('.ct-menue button:not(.ct-modus)')).toHaveLength(4)
    expect(knopf(el, 'Profil')).toBeTruthy()
  })
})

describe('Darstellung in der Oberfläche', () => {
  it('Umschalter wechselt und speichert', async () => {
    const el = await zeige(<App />)
    expect(document.documentElement.dataset.ctTheme).toBe('dark')
    await klick(knopf(el, 'Heller Modus'))
    expect(document.documentElement.dataset.ctTheme).toBe('light')
    expect(localStorage.getItem('cpp_darstellung')).toBe('hell')
  })
  it('Profil wählt Automatisch', async () => {
    window.history.replaceState(null, '', '/#/profil')
    const el = await zeige(<App />)
    await klick(knopf(el, 'Automatisch'))
    expect(localStorage.getItem('cpp_darstellung')).toBe('auto')
  })
})
