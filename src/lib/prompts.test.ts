import { beforeEach, describe, expect, it } from 'vitest'
import { fallPrompt, fazitPrompt, fragePrompt, fuelle, ladeHintergrund, lektionPrompt, merkeHintergrund, simulationPrompt, uebungPrompt } from './prompts'
import { paket } from './testdaten'
import type { Fall } from './types'

const b = paket()
const x = b.prompts!
const profil = b.profiles[0]
const fall: Fall = { id: 'f', title: 'Titel F', profiles: ['p_a'], prompt: 'Aufgabe F', guiding_questions: ['Leitfrage F'], rubric: ['Punkt 1', 'Punkt 2'], sample_answer: 'MUSTER' }

describe('fuelle', () => {
  it('ersetzt in einem Durchgang und lässt Unbekanntes stehen', () => {
    expect(fuelle('{{a}} {{b}} {{c}}', { a: '{{b}}', b: '$& x' })).toBe('{{b}} $& x {{c}}')
    expect(fuelle('{{toString}}', {})).toBe('{{toString}}')
  })
})

describe('Prompts', () => {
  it('Vorbereitung nennt Rolle und Themen, Schwerpunkt zuerst', () => {
    expect(fragePrompt(x, 'vorbereitung', profil, 'H', 'Warum?'))
      .toBe('VORBEREITUNG Rolle A H ZUERST - Thema C: eins\n- Thema D DANN - Thema E\n\nMeine Frage:\nWarum?')
  })
  it('hängt Code an, ohne dass er den Zaun sprengt', () => {
    expect(fragePrompt(x, 'review', profil, 'H', ' ', 'a;\n```\nb;')).toBe('REVIEW H\n\nMein Code:\n````cpp\na;\n```\nb;\n````')
    expect(fragePrompt(x, 'frage', profil, 'H', '')).toBe('FRAGE H')
  })
  it('Simulation beginnt mit dem ersten Schwerpunkt; ohne Rolle zählt der Profilname', () => {
    expect(simulationPrompt(x, profil, 'H')).toMatch(/^SIMULATION Rolle A H .*Start: Thema C$/s)
    expect(fazitPrompt(x, { ...profil, id: 'neu' })).toBe('FAZIT Profil A')
  })
  it('Designfall ohne Musterantwort und Leitfragen', () => {
    const text = fallPrompt(x, profil, fall, 'Mein Entwurf')
    expect(text).toBe('FALL Rolle A Titel F Aufgabe F - Punkt 1\n- Punkt 2 Entwurf: Mein Entwurf')
    expect(text).not.toContain('MUSTER')
    expect(fallPrompt(x, profil, fall, '  ')).toContain('Entwurf: (leer)')
  })
  it('Lektion und Übung bringen ihren Kontext mit, die Lösung nicht', () => {
    expect(lektionPrompt(x, b.curriculum[0].lessons[0], 'H', 'Wie?')).toBe('LEKTION H Lektion A1 Text A1\n\n- Punkt A1\n\nMeine Frage:\nWie?')
    const text = uebungPrompt(x, b.exercises[0], 'H', '', 'mein();', 'cpp')
    expect(text).toBe('UEBUNG H Übung A1 Aufgabe A1 Code: ```cpp\nmein();\n```')
    expect(text).not.toContain('return 0')
  })
})

describe('Hintergrund', () => {
  beforeEach(() => localStorage.clear())
  it('merkt die Wahl; Unbekanntes fällt auf den ersten zurück', () => {
    expect(ladeHintergrund(x)).toBe('Hintergrund 1')
    merkeHintergrund('Hintergrund 2')
    expect(ladeHintergrund(x)).toBe('Hintergrund 2')
    merkeHintergrund('weg')
    expect(ladeHintergrund(x)).toBe('Hintergrund 1')
  })
})
