import { act } from 'react'
import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest'
import { zeige, raeumeAuf, stubMedia, klick } from '../../test-hilfen'
import { paket, stubAblage, stubGithub, antwort, TEST_TOKEN } from '../../lib/testdaten'
import { setToken } from '../../lib/contentStore'
import { PROGRESS_KEY } from '../../lib/progressStore'
import type { Progress } from '../../lib/types'
import App from '../shell/App'

const knopf = (el: Element, name: string) => [...el.querySelectorAll('button')].find(b => b.textContent === name)!
const haupt = (el: Element) => el.querySelector('main')!.textContent!
const titel = (el: Element) => [...el.querySelectorAll('main h2')].map(h => h.textContent)
const gespeichert = (): Progress | null => JSON.parse(localStorage.getItem(PROGRESS_KEY) ?? 'null')
const setze = (feld: HTMLInputElement | HTMLSelectElement, wert: string) => act(async () => {
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(feld), 'value')!.set!.call(feld, wert)
  feld.dispatchEvent(new Event('input', { bubbles: true }))
  feld.dispatchEvent(new Event('change', { bubbles: true }))
})

function mitPaket() {
  const b = paket()
  b.curriculum.push({ id: 'k_b', chapter: 2, title: 'Kapitel B', topic: 'cpp', level: 1, lessons: [
    { id: 'l_b1', title: 'Lektion B1', topic: 'cpp', level: 1, explanation: 'Text', key_points: [] },
  ] })
  b.profiles.push({ ...b.profiles[0], id: 'p_b', label: 'Profil B', description: 'Zweites' })
  b.placement.push({ ...b.placement[0], id: 'q_a2', question: 'Zweite Frage?' })
  stubGithub(async () => antwort(b))
  setToken(TEST_TOKEN)
}

beforeEach(() => {
  stubMedia(() => false)
  stubAblage()
  window.history.replaceState(null, '', '/#/profil')
})
afterEach(() => { raeumeAuf(); vi.restoreAllMocks() })

describe('Profil ohne Paket', () => {
  it('lässt Schwerpunkt und Einstufung aus', async () => {
    const el = await zeige(<App />)
    expect(titel(el)).toEqual(['Darstellung', 'Inhalte', 'Abgleich', 'Lernstand'])
  })
})

describe('Profil mit Paket', () => {
  beforeEach(mitPaket)

  it('speichert Schwerpunkt und Tellerrand-Anteil', async () => {
    const el = await zeige(<App />)
    expect(titel(el)).toEqual(['Schwerpunkt', 'Einstufung', 'Darstellung', 'Fragen an Claude', 'Inhalte', 'Abgleich', 'Lernstand'])
    await setze(el.querySelector('select')!, 'p_b')
    expect(gespeichert()!.settings.profile_id).toBe('p_b')
    expect(haupt(el)).toContain('Zweites')
    await setze(el.querySelector<HTMLInputElement>('input[type="range"]')!, '35')
    expect(gespeichert()!.settings.tellerrand_pct).toBe(35)
    expect(haupt(el)).toContain('35 %')
  })

  it('Einstufungstest: ganz leer wird nicht gespeichert', async () => {
    const el = await zeige(<App />)
    await klick(knopf(el, 'Einstufungstest starten (2 Fragen)'))
    await klick(knopf(el, 'Auswerten'))
    expect(haupt(el)).toContain('Keine Frage beantwortet, nichts gespeichert.')
    expect(gespeichert()?.placement ?? null).toBeNull()
  })

  it('unbeantwortet zählt als falsch, neuer Durchlauf ersetzt, „Weiter mit“ führt in den Pfad', async () => {
    const el = await zeige(<App />)
    await klick(knopf(el, 'Einstufungstest starten (2 Fragen)'))
    await klick(el.querySelectorAll('input[type="radio"]')[0])
    await klick(knopf(el, 'Auswerten'))
    // 1 von 2 richtig liegt unter zwei Dritteln
    expect(gespeichert()!.placement!.levels.cpp).toBe(0)
    expect(haupt(el)).toContain('Eine Frage war unbeantwortet')
    expect(titel(el)).toContain('Dein Startpunkt')

    await klick(knopf(el, 'Einstufungstest wiederholen (2 Fragen)'))
    const wahl = el.querySelectorAll('input[type="radio"]')
    await klick(wahl[0])
    await klick(wahl[2])
    await klick(knopf(el, 'Auswerten'))
    expect(gespeichert()!.placement!.levels.cpp).toBe(1)
    expect(haupt(el)).toContain('C++: sitzt, 1 Lektion wird übersprungen')
    expect(haupt(el)).toContain('Grundlagen: von Anfang an')
    await klick(knopf(el, 'Weiter mit „Kapitel A“'))
    expect(window.location.hash).toBe('#/lernen/lesson:l_a1')
  })

  it('Abbrechen ändert nichts', async () => {
    const el = await zeige(<App />)
    await klick(knopf(el, 'Einstufungstest starten (2 Fragen)'))
    await klick(knopf(el, 'Abbrechen'))
    expect(titel(el)).toContain('Schwerpunkt')
    expect(gespeichert()?.placement ?? null).toBeNull()
  })
})
