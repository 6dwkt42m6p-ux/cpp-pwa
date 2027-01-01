import { describe, it, expect, afterEach, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  THEME_KEY, HINTERGRUND, ladeDarstellung, speichereDarstellung, wirksameDarstellung, wendeDarstellungAn,
} from './ansicht'

const lies = (p: string) => readFileSync(resolve(process.cwd(), p), 'utf8')
const html = lies('index.html')
const skript = /<script>([\s\S]*?)<\/script>/.exec(html)![1]

/** Führt das Startskript aus index.html gegen den jsdom-Speicher aus. */
function starte(systemHell: boolean) {
  document.head.innerHTML = '<meta name="theme-color" content="">'
  new Function('matchMedia', skript)(() => ({ matches: systemHell }))
  return {
    theme: document.documentElement.dataset.ctTheme,
    farbe: document.querySelector('meta[name="theme-color"]')!.getAttribute('content'),
  }
}

afterEach(() => { localStorage.clear(); vi.restoreAllMocks(); delete document.documentElement.dataset.ctTheme })

describe('Darstellung', () => {
  it('Dunkel ist Standard, auch bei Unsinn im Speicher', () => {
    expect(ladeDarstellung()).toBe('dunkel')
    localStorage.setItem(THEME_KEY, 'pink')
    expect(ladeDarstellung()).toBe('dunkel')
  })
  it('speichert unter cpp_', () => {
    speichereDarstellung('auto')
    expect(THEME_KEY.startsWith('cpp_')).toBe(true)
    expect(ladeDarstellung()).toBe('auto')
  })
  it('Automatisch folgt dem System', () => {
    expect(wirksameDarstellung('auto', true)).toBe('light')
    expect(wirksameDarstellung('auto', false)).toBe('dark')
    expect(wirksameDarstellung('dunkel', true)).toBe('dark')
    expect(wirksameDarstellung('hell', false)).toBe('light')
  })
  it('setzt Attribut und Statusfarbe', () => {
    document.head.innerHTML = '<meta name="theme-color" content="">'
    wendeDarstellungAn('light')
    expect(document.documentElement.dataset.ctTheme).toBe('light')
    expect(document.querySelector('meta')!.getAttribute('content')).toBe(HINTERGRUND.light)
  })
})

describe('Startskript in index.html (kein Aufblitzen)', () => {
  it('steht vor dem Einstiegsskript', () => {
    expect(html.indexOf('<script>')).toBeLessThan(html.indexOf('type="module"'))
  })
  it('entscheidet wie lib/ansicht', () => {
    for (const gespeichert of [null, 'dunkel', 'hell', 'auto'] as const) {
      for (const systemHell of [false, true]) {
        localStorage.clear()
        if (gespeichert) localStorage.setItem(THEME_KEY, gespeichert)
        const theme = wirksameDarstellung(ladeDarstellung(), systemHell)
        expect(starte(systemHell)).toEqual({ theme, farbe: HINTERGRUND[theme] })
      }
    }
  })
  it('bleibt dunkel, wenn der Speicher gesperrt ist', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('gesperrt') })
    expect(starte(true).theme).toBe('dark')
  })
  it('Hintergrundfarben stimmen mit dem CSS überein', () => {
    const css = lies('src/ui/shell/ui.css')
    for (const [theme, farbe] of Object.entries(HINTERGRUND)) {
      expect(html).toContain(`html[data-ct-theme='${theme}'] body { background: ${farbe}; }`)
      expect(css).toMatch(new RegExp(`html\\[data-ct-theme='${theme}'\\] \\{[^}]*--ct-bg: ${farbe};`))
    }
  })
})
