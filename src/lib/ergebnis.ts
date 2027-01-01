// Inhalt: Was nach einem Lauf angezeigt wird.
// Regeln: Texte wie CppLearning/ui_common.show_outcome (Beispiele wie ui_learn._render_example).

import type { RunAntwort, RunSprache } from './lokal'

export interface Ergebnis {
  meldung: { art: 'gut' | 'warnung' | 'info'; text: string } | null
  bloecke: { art: 'ok' | 'err'; titel: string; text: string }[]
}

const GEKUERZT = 'Ausgabe überschritt 64 KB — Programm wurde beendet und die Ausgabe gekürzt. Endlos-Schleife mit Ausgabe?'

export function ergebnis(a: RunAntwort, lang: RunSprache, uebung: boolean): Ergebnis {
  const err = (titel: string, text: string) => ({ art: 'err' as const, titel, text })
  const ok = (titel: string, text: string) => ({ art: 'ok' as const, titel, text })
  if (a.art === 'compile') {
    return { meldung: null, bloecke: [err(lang === 'python' ? 'Syntaxfehler:' : 'Kompilierfehler:', a.stderr)] }
  }
  if (a.art === 'gekuerzt') {
    const bloecke: Ergebnis['bloecke'] = [ok('Output (gekürzt):', a.stdout)]
    if (a.stderr.trim()) bloecke.push(err('stderr:', a.stderr))
    return { meldung: { art: 'warnung', text: GEKUERZT }, bloecke }
  }
  if (a.art === 'laufzeit' || a.art === 'zeit') {
    const text = a.stderr || (a.art === 'zeit' ? 'Zeitgrenze überschritten.' : 'Das Programm wurde mit einem Fehler beendet.')
    return { meldung: null, bloecke: [err('Laufzeitfehler:', text)] }
  }
  if (!uebung) return { meldung: null, bloecke: [ok('Output:', a.stdout || '(kein Output)')] }
  const meldung = a.passed ? { art: 'gut' as const, text: a.feedback }
    : a.expected ? { art: 'warnung' as const, text: `Output nicht wie erwartet: ${a.feedback}` }
      : { art: 'info' as const, text: 'Kompiliert und läuft! Überprüfe Output manuell.' }
  return { meldung, bloecke: a.stdout ? [ok('Output:', a.stdout)] : [] }
}
