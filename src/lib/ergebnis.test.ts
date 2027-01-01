import { describe, it, expect } from 'vitest'
import { ergebnis } from './ergebnis'
import type { RunAntwort } from './lokal'

const antwort = (mehr: Partial<RunAntwort>): RunAntwort =>
  ({ stdout: '', stderr: '', art: 'ok', passed: null, feedback: '', expected: '', ...mehr })

describe('ergebnis (Texte wie ui_common.show_outcome)', () => {
  it('Kompilierfehler, bei Python Syntaxfehler', () => {
    const a = antwort({ art: 'compile', stderr: 'E1', stdout: 'nie' })
    expect(ergebnis(a, 'cpp', true)).toEqual({ meldung: null, bloecke: [{ art: 'err', titel: 'Kompilierfehler:', text: 'E1' }] })
    expect(ergebnis(a, 'python', true).bloecke[0].titel).toBe('Syntaxfehler:')
  })
  it('gekürzte Ausgabe: Warnung, Teilausgabe und stderr', () => {
    const e = ergebnis(antwort({ art: 'gekuerzt', stdout: 'AAA', stderr: 'rest' }), 'cpp', true)
    expect(e.meldung).toEqual({ art: 'warnung',
      text: 'Ausgabe überschritt 64 KB — Programm wurde beendet und die Ausgabe gekürzt. Endlos-Schleife mit Ausgabe?' })
    expect(e.bloecke.map((b) => b.titel)).toEqual(['Output (gekürzt):', 'stderr:'])
  })
  it('Laufzeitfehler und Zeitgrenze', () => {
    expect(ergebnis(antwort({ art: 'laufzeit', stderr: 'Signal' }), 'cpp', true).bloecke)
      .toEqual([{ art: 'err', titel: 'Laufzeitfehler:', text: 'Signal' }])
    expect(ergebnis(antwort({ art: 'zeit' }), 'cpp', false).bloecke[0].text).toBe('Zeitgrenze überschritten.')
  })
  it('Übung: bestanden, abweichend, ohne Sollausgabe', () => {
    const gut = ergebnis(antwort({ stdout: '1', passed: true, feedback: 'Perfekt' }), 'cpp', true)
    expect(gut.bloecke).toEqual([{ art: 'ok', titel: 'Output:', text: '1' }])
    expect(gut.meldung).toEqual({ art: 'gut', text: 'Perfekt' })
    expect(ergebnis(antwort({ passed: false, feedback: 'Zeile 1', expected: '2' }), 'cpp', true).meldung)
      .toEqual({ art: 'warnung', text: 'Output nicht wie erwartet: Zeile 1' })
    expect(ergebnis(antwort({ passed: false }), 'cpp', true).meldung)
      .toEqual({ art: 'info', text: 'Kompiliert und läuft! Überprüfe Output manuell.' })
    expect(ergebnis(antwort({}), 'cpp', true).bloecke).toEqual([])
  })
  it('Beispiel: immer ein Ausgabeblock, keine Bewertung', () => {
    expect(ergebnis(antwort({}), 'cpp', false)).toEqual({ meldung: null, bloecke: [{ art: 'ok', titel: 'Output:', text: '(kein Output)' }] })
  })
})
