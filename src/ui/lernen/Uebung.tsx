// Inhalt: Übung zum Lesen am iPhone: Aufgabe, Starter-Code, Tipps einzeln, Lösung nach Rückfrage, Vormerken.
// Regeln: Hier wird kein Code ausgeführt und nichts als bestanden gebucht.

import { useState } from 'react'
import { neighbours, nextStep, type Step } from '../../lib/learningPath'
import { markExercise } from '../../lib/progress'
import type { Exercise, Progress } from '../../lib/types'
import type { AppState } from '../../lib/useAppState'
import Code from '../bausteine/Code'
import Karte from '../bausteine/Karte'
import Knopf from '../bausteine/Knopf'
import Rueckfrage from '../bausteine/Rueckfrage'
import Segment from '../bausteine/Segment'
import { Fuss, Lerntext, Weiter } from './teile'
import { schrittStand } from './pfad'

const STUFE: Record<number, string> = { 1: 'Leicht', 2: 'Mittel', 3: 'Schwer' }
const SPRACHE_KEY = 'cpp_code_sprache'

type Sprache = 'cpp' | 'python'

function gemerkteSprache(): Sprache {
  try { return localStorage.getItem(SPRACHE_KEY) === 'python' ? 'python' : 'cpp' } catch { return 'cpp' }
}

interface Props {
  uebung: Exercise; kapitel: string; schritt: Step; pfad: readonly Step[]; p: Progress
  update: AppState['update']; oeffne: (s: Step) => void
}

export default function Uebung({ uebung, kapitel, schritt, pfad, p, update, oeffne }: Props) {
  const [wahl, setWahl] = useState(gemerkteSprache)
  const [tipps, setTipps] = useState(0)
  const [loesung, setLoesung] = useState(false)
  const sprache: Sprache = uebung.runner === 'python' || (uebung.python && wahl === 'python') ? 'python' : 'cpp'
  const variante = sprache === 'python' && uebung.python ? uebung.python : uebung
  const stand = schrittStand(schritt, p)
  const zurueck = neighbours(pfad, schritt)[0]
  const danach = nextStep(pfad, schritt)!

  function waehle(s: Sprache) {
    setWahl(s)
    try { localStorage.setItem(SPRACHE_KEY, s) } catch { /* nur eine Vorliebe */ }
  }

  function merke(an: boolean) {
    const now = new Date()
    update((x) => markExercise(x, uebung.id, an, now))
    if (an) oeffne(danach)
  }

  const anzahl = variante.hints.length

  return (
    <>
      <Karte>
        <p className="ct-m">
          {[STUFE[uebung.difficulty], `Kapitel ${kapitel}`, uebung.learning_goal && `Ziel: ${uebung.learning_goal}`].filter(Boolean).join(' · ')}
        </p>
        <Lerntext text={uebung.description} />
        {uebung.runner === 'cuda_emu' && (
          <p className="ct-notiz">Läuft in CPU-Emulation — Konzepte & Korrektheit ja, echte Parallelität/Performance nein.</p>
        )}
        <p className="ct-notiz">Schreiben und Ausführen geht am Mac.</p>
      </Karte>
      {uebung.python && (
        <Segment label="Sprache" wert={sprache} onWahl={waehle}
          optionen={[{ wert: 'cpp', text: 'C++' }, { wert: 'python', text: 'Python' }]} />
      )}
      <Karte titel="Starter-Code">
        <Code code={variante.starter_code} sprache={sprache} />
      </Karte>
      {anzahl > 0 && (
        <Karte titel="Tipps">
          {variante.hints.slice(0, tipps).map((tipp, i) => (
            <div key={i} className="ct-tipp"><span className="ct-m">Tipp {i + 1}</span><Lerntext text={tipp} /></div>
          ))}
          {tipps < anzahl && (
            <Knopf zweit onClick={() => setTipps(tipps + 1)}>
              {tipps === 0 ? 'Tipp anzeigen' : 'Nächster Tipp'} ({tipps + 1} von {anzahl})
            </Knopf>
          )}
        </Karte>
      )}
      <Karte titel="Lösung">
        {loesung || stand === 'fertig'
          ? <Code code={variante.solution} sprache={sprache} />
          : <Rueckfrage text="Lösung anzeigen" frage="Erst selbst überlegen lohnt sich. Lösung trotzdem zeigen?"
              ja="Lösung zeigen" onJa={() => setLoesung(true)} />}
      </Karte>
      <Fuss zurueck={zurueck} oeffne={oeffne} mehr={
        <>
          {stand === 'fertig' && <p className="ct-marke-stand ct-gut">✓ Bestanden</p>}
          {stand === 'vorgemerkt' && (
            <>
              <p className="ct-marke-stand ct-vorgemerkt">Für den Mac vorgemerkt</p>
              <button type="button" className="ct-lernen-link" onClick={() => merke(false)}>Vormerkung zurücknehmen</button>
            </>
          )}
          <p className="ct-m">Als Nächstes: {danach.title}</p>
          {stand !== 'fertig' && stand !== 'vorgemerkt' && (
            <button type="button" className="ct-lernen-link" onClick={() => oeffne(danach)}>Überspringen</button>
          )}
        </>
      }>
        {stand === 'fertig' || stand === 'vorgemerkt'
          ? <Weiter onClick={() => oeffne(danach)} />
          : <Weiter text="Für den Mac vormerken & weiter" onClick={() => merke(true)} />}
      </Fuss>
    </>
  )
}
